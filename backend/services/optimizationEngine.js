// Deterministic scoring/optimization engine.
// Intentionally NOT an LLM call — allocation must be explainable and repeatable.

const WEIGHTS = {
  distance: 0.35,
  cost: 0.20,
  availability: 0.20,
  capacity: 0.15,
  urgency: 0.10,
};

const URGENCY_ORDER = { Low: 0, Medium: 1, High: 2 };

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function daysBetween(a, b) {
  const ms = new Date(a).getTime() - new Date(b).getTime();
  return ms / (1000 * 60 * 60 * 24);
}

/**
 * Filters out machines that are structurally unsuitable, then scores the rest.
 */
export function recommendMachines(request, machines) {
  const filtered = machines.filter((m) => {
    if (!m.suitableCrops.includes(request.crop)) return false;
    if (m.operations && request.operation && !m.operations.includes(request.operation)) return false;
    if (m.status !== "Available") return false;
    if (new Date(m.availableFrom) > new Date(request.requiredDate)) return false;
    const daysToCoverLand = request.landAcres / m.capacityPerDay;
    // Reject only if the machine clearly can't realistically finish in time
    if (daysToCoverLand > 4) return false;
    return true;
  });

  if (filtered.length === 0) {
    return { recommended: null, candidates: [], excluded: explainExclusions(request, machines) };
  }

  const withDistance = filtered.map((m) => ({
    ...m,
    distanceKm: Math.round(haversineKm(request.lat, request.lng, m.lat, m.lng) * 10) / 10,
  }));

  const maxDistance = Math.max(...withDistance.map((m) => m.distanceKm), 1);
  const maxCost = Math.max(...withDistance.map((m) => m.distanceKm * m.costPerKm), 1);
  const maxCapacity = Math.max(...withDistance.map((m) => m.capacityPerDay), 1);

  const scored = withDistance.map((m) => {
    const estCost = Math.round(m.distanceKm * m.costPerKm);
    const distanceScore = 1 - m.distanceKm / maxDistance;
    const costScore = 1 - estCost / maxCost;
    // Days of buffer between the machine becoming free and the date the farmer needs it:
    // more buffer = safer. (Previously this was inverted and penalised early availability.)
    const bufferDays = Math.max(0, daysBetween(request.requiredDate, m.availableFrom));
    const availabilityScore = m.availableFrom <= request.requiredDate ? Math.min(bufferDays / 10, 1) : 0;
    const capacityScore = Math.min(m.capacityPerDay / maxCapacity, 1);
    const urgencyScore = (URGENCY_ORDER[request.urgency] ?? 1) / 2;

    const score =
      distanceScore * WEIGHTS.distance +
      costScore * WEIGHTS.cost +
      availabilityScore * WEIGHTS.availability +
      capacityScore * WEIGHTS.capacity +
      urgencyScore * WEIGHTS.urgency;

    const reasons = [];
    if (m.distanceKm === Math.min(...withDistance.map((x) => x.distanceKm))) reasons.push("Closest suitable machine");
    reasons.push(`Suitable for ${request.crop}`);
    if (m.capacityPerDay >= request.landAcres) reasons.push(`Capacity matches ${request.landAcres}-acre requirement`);
    if (costScore > 0.5) reasons.push("Lower estimated transportation cost");
    reasons.push("Available before required date");

    return {
      ...m,
      estimatedCost: estCost,
      score: Math.round(score * 100),
      reasons,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  return {
    recommended: scored[0],
    candidates: scored,
    excluded: explainExclusions(request, machines),
  };
}

function explainExclusions(request, machines) {
  return machines
    .filter(
      (m) =>
        !m.suitableCrops.includes(request.crop) ||
        (m.operations && request.operation && !m.operations.includes(request.operation)) ||
        m.status !== "Available"
    )
    .map((m) => ({
      id: m.id,
      name: m.name,
      reason: !m.suitableCrops.includes(request.crop)
        ? `Not suitable for ${request.crop}`
        : m.operations && request.operation && !m.operations.includes(request.operation)
        ? `Not used for ${request.operation}`
        : `Status: ${m.status}`,
    }));
}

/**
 * Groups pending requests for the same crop/operation into geographic clusters
 * (simple radius-based clustering) so a single machine route can serve several villages.
 */
export function clusterRequests(requests, radiusKm = 12) {
  const byCropOp = {};
  requests.forEach((r) => {
    const key = `${r.crop}::${r.operation}`;
    byCropOp[key] = byCropOp[key] || [];
    byCropOp[key].push(r);
  });

  const clusters = [];
  Object.entries(byCropOp).forEach(([key, group]) => {
    const visited = new Set();
    group.forEach((r) => {
      if (visited.has(r.id)) return;
      const members = group.filter((other) => {
        if (visited.has(other.id)) return false;
        const d = haversineKm(r.lat, r.lng, other.lat, other.lng);
        return d <= radiusKm;
      });
      members.forEach((m) => visited.add(m.id));
      if (members.length >= 2) {
        clusters.push({
          key,
          crop: r.crop,
          operation: r.operation,
          radiusKm,
          farmerCount: members.length,
          villages: [...new Set(members.map((m) => m.village))],
          requestIds: members.map((m) => m.id),
        });
      }
    });
  });
  return clusters;
}
