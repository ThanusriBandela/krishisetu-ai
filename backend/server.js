import express from "express";
import cors from "cors";
import morgan from "morgan";

import machinesRouter from "./routes/machines.js";
import requestsRouter from "./routes/requests.js";
import ticketsRouter from "./routes/tickets.js";
import analyticsRouter from "./routes/analytics.js";
import authRouter from "./routes/auth.js";
import nlpRouter from "./routes/nlp.js";
import videosRouter, { VIDEO_DIR } from "./routes/videos.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

app.get("/api/health", (req, res) => res.json({ ok: true, service: "krishisetu-backend" }));

app.use("/api/auth", authRouter);
app.use("/api/nlp", nlpRouter);
app.use("/api/machines", machinesRouter);
app.use("/api/requests", requestsRouter);
app.use("/api/tickets", ticketsRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/videos", videosRouter);
// Uploaded videos (static serving supports Range requests, so seeking works)
app.use("/api/media/videos", express.static(VIDEO_DIR));

app.listen(PORT, () => {
  console.log(`KrishiSetu backend running on http://localhost:${PORT}`);
});
