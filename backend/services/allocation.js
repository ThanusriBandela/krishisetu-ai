// Pure allocation rules (no file I/O) so they can be tested without a server.
// Keeps the machine fleet and the request list consistent: a machine is "Allocated"
// to exactly one approved request at a time, and is released when that request
// is rejected, reassigned or completed.

const now = () => new Date().toISOString();

function release(machines, requestId) {
  return machines.map((m) => {
    if (m.allocatedTo?.requestId !== requestId) return m;
    const { allocatedTo, ...rest } = m;
    return { ...rest, status: "Available" };
  });
}

function checkMachineFor(request, machine) {
  if (!machine) return { status: 404, error: "Machine not found" };
  if (!machine.suitableCrops.includes(request.crop))
    return { status: 400, error: `${machine.name} (${machine.id}) is not suitable for ${request.crop}` };
  if (machine.operations && request.operation && !machine.operations.includes(request.operation))
    return { status: 400, error: `${machine.name} (${machine.id}) is not used for ${request.operation}` };
  return null;
}

export function applyDecision({ requests, machines, id, decision, machineId, reason, officer }) {
  const idx = requests.findIndex((r) => r.id === id);
  if (idx === -1) return { status: 404, error: "Request not found" };
  const req = { ...requests[idx] };
  let fleet = machines;

  if (decision === "approve") {
    if (req.status !== "Pending Approval") return { status: 409, error: `Request is already ${req.status}` };
    const mid = machineId || req.recommendedMachineId;
    const machine = fleet.find((m) => m.id === mid);
    const bad = checkMachineFor(req, machine);
    if (bad) return bad;
    if (machine.status !== "Available")
      return { status: 409, error: `${machine.name} (${machine.id}) is ${machine.status.toLowerCase()} — reassign to another machine` };
    fleet = fleet.map((m) =>
      m.id === mid
        ? {
            ...m,
            status: "Allocated",
            allocatedTo: {
              requestId: req.id, farmerName: req.farmerName, village: req.village, crop: req.crop,
              acres: req.landAcres, from: req.requiredDate, approvedAt: now(), approvedBy: officer || "officer",
            },
          }
        : m
    );
    req.status = "Approved";
    req.recommendedMachineId = mid;
  } else if (decision === "reject") {
    if (!["Pending Approval", "Approved"].includes(req.status)) return { status: 409, error: `Request is already ${req.status}` };
    fleet = release(fleet, req.id);
    req.status = "Rejected";
    req.rejectionReason = reason || "Not specified";
  } else if (decision === "reassign") {
    if (!["Pending Approval", "Approved"].includes(req.status)) return { status: 409, error: `Request is already ${req.status}` };
    const machine = fleet.find((m) => m.id === machineId);
    const bad = checkMachineFor(req, machine);
    if (bad) return bad;
    if (machine.status !== "Available") return { status: 409, error: `${machine.name} (${machine.id}) is not available` };
    fleet = release(fleet, req.id);
    req.recommendedMachineId = machineId;
    req.status = "Pending Approval";
  } else {
    return { status: 400, error: "decision must be approve, reject or reassign" };
  }

  req.decidedAt = now();
  req.decidedBy = officer || "officer";
  const nextRequests = requests.map((r, i) => (i === idx ? req : r));
  return { status: 200, request: req, requests: nextRequests, machines: fleet };
}

// Job finished / machine returned: it becomes available again and the request is Completed.
export function releaseMachine({ requests, machines, machineId }) {
  const machine = machines.find((m) => m.id === machineId);
  if (!machine) return { status: 404, error: "Machine not found" };
  if (machine.status !== "Allocated") return { status: 409, error: "Machine is not currently allocated" };
  const rid = machine.allocatedTo?.requestId;
  return {
    status: 200,
    machines: release(machines, rid),
    requests: requests.map((r) => (r.id === rid && r.status === "Approved" ? { ...r, status: "Completed", completedAt: now() } : r)),
  };
}

export function fleetSummary(machines, requests) {
  const count = (list) => ({
    total: list.length,
    allocated: list.filter((m) => m.status === "Allocated").length,
    available: list.filter((m) => m.status === "Available").length, // "remaining"
    maintenance: list.filter((m) => m.status === "Maintenance").length,
  });
  const group = (key) =>
    [...new Set(machines.map((m) => m[key]))].sort().map((k) => ({ [key]: k, ...count(machines.filter((m) => m[key] === k)) }));
  return {
    totals: count(machines),
    byType: group("type"),
    byDistrict: group("district"),
    machines,
    allocations: machines
      .filter((m) => m.status === "Allocated" && m.allocatedTo)
      .map((m) => ({ machineId: m.id, machineName: m.name, location: m.location, district: m.district, ...m.allocatedTo })),
    pendingRequests: requests.filter((r) => r.status === "Pending Approval").length,
  };
}
