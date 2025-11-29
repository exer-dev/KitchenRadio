import express from "express";
import { spawn } from "child_process";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// default station map
const stations = {
  live: "https://radio.dukahosting.com/8006/stream",
  caffe: "https://centova.dukahosting.com/proxy/021kafe//stream",
  rock: "https://centova.dukahosting.com/proxy/rock//stream",
  disco: "https://centova.dukahosting.com/proxy/021disco//stream",
  bar: "https://visual.shoutca.st:8122/stream"
};

// in-memory default gains per station (can be changed via API)
const defaultGains = {
  live: "0.15",
  caffe: "0.15",
  rock: "0.15",
  disco: "0.15",
  bar: "0.15"
};

app.get("/radio/:name", (req, res) => {
  const name = req.params.name.toLowerCase();
  const url = stations[name];
  if (!url) return res.status(404).send("Unknown station");

  const gain = req.query.gain || defaultGains[name] || "0.15";
  console.log(`Proxying ${name} with gain ${gain}`);

  const ffmpeg = spawn("ffmpeg", [
    "-i", url,
    "-nostdin",
    "-loglevel", "error",
    "-hide_banner",
    "-vn",
    "-af", `volume=${gain}`,
    "-acodec", "aac",
    "-b:a", "96k",
    "-f", "adts",
    "pipe:1"
  ]);

  res.setHeader("Content-Type", "audio/aac");
  ffmpeg.stdout.pipe(res);

  ffmpeg.on("close", code => {
    try { res.end(); } catch(e) {}
  });
  ffmpeg.stderr.on("data", d => console.error("ffmpeg:", d.toString()));
});

// API: get default gain for a station
app.get("/api/gain/:name", (req, res) => {
  const name = req.params.name.toLowerCase();
  if (!(name in defaultGains)) return res.status(404).json({ error: "Unknown station" });
  res.json({ gain: parseFloat(defaultGains[name]) });
});

// API: set default gain for a station (json body: { gain: 0.15 })
app.post("/api/gain/:name", (req, res) => {
  const name = req.params.name.toLowerCase();
  if (!(name in defaultGains)) return res.status(404).json({ error: "Unknown station" });
  const g = parseFloat(req.body.gain);
  if (isNaN(g) || g <= 0 || g > 5) return res.status(400).json({ error: "Invalid gain (0 < gain <= 5)" });
  defaultGains[name] = String(g);
  console.log(`Set default gain for ${name} -> ${g}`);
  res.json({ gain: g });
});

app.get("/api/stations", (req, res) => {
  res.json(Object.keys(stations));
});

app.listen(PORT, () => console.log("Server running on port", PORT));