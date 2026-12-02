import { Router } from "express";
import { requireAuth } from "../services/auth.js";
import { parseRequestText, todayIso } from "../services/nlpParser.js";
import { CROPS, OPERATIONS } from "../services/constants.js";

const router = Router();

// Optional LLM extraction. Set ANTHROPIC_API_KEY to enable; otherwise the rule-based parser is used.
// NOTE: when enabled, the farmer's spoken sentence is sent to Anthropic's API.
async function extractWithClaude(text, language, today) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
        max_tokens: 200,
        system:
          "You extract a farm-machinery request from a farmer's sentence (any Indian language). " +
          `Today is ${today}. Reply with ONLY a JSON object: {"crop": one of ${JSON.stringify(CROPS)} or null, ` +
          `"operation": one of ${JSON.stringify(OPERATIONS)} or null, "landAcres": number in acres or null, ` +
          `"requiredDate": "YYYY-MM-DD" (the next such date on or after today) or null}. Use null when not stated. No other text.`,
        messages: [{ role: "user", content: `Language: ${language || "unknown"}\nSentence: ${text}` }],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const raw = data.content?.map((c) => c.text || "").join("") || "";
    const obj = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    return {
      crop: CROPS.includes(obj.crop) ? obj.crop : null,
      operation: OPERATIONS.includes(obj.operation) ? obj.operation : null,
      landAcres: typeof obj.landAcres === "number" && obj.landAcres > 0 && obj.landAcres <= 1000 ? obj.landAcres : null,
      requiredDate: /^\d{4}-\d{2}-\d{2}$/.test(obj.requiredDate || "") && obj.requiredDate >= today ? obj.requiredDate : null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// POST /api/nlp/parse  { text, language }
router.post("/parse", requireAuth(), async (req, res) => {
  const text = String(req.body?.text || "").slice(0, 500);
  if (!text.trim()) return res.status(400).json({ error: "No text to understand" });
  const today = todayIso();
  const rules = parseRequestText(text, today);
  const ai = await extractWithClaude(text, req.body?.language, today);
  if (!ai) return res.json(rules);
  const merged = {
    crop: ai.crop || rules.crop,
    operation: ai.operation || rules.operation,
    landAcres: ai.landAcres || rules.landAcres,
    requiredDate: ai.requiredDate || rules.requiredDate,
    dateGuess: !ai.requiredDate && rules.dateGuess,
    engine: "claude",
  };
  merged.missing = ["crop", "landAcres", "requiredDate"].filter((k) => !merged[k]).map((k) => ({ landAcres: "acres", requiredDate: "date" }[k] || k));
  res.json(merged);
});

export default router;
