import express from "express";
import { spawn } from "child_process";

const app = express();
const PORT = process.env.PORT || 3000;

// ===== LISTA TVOJIH STREAMOVA =====

const stations = {
  live: "https://radio.dukahosting.com/8006/stream",
  caffe: "https://centova.dukahosting.com/proxy/021kafe//stream",
  rock: "https://centova.dukahosting.com/proxy/rock//stream",
  disco: "https://centova.dukahosting.com/proxy/021disco//stream",
  bar: "https://visual.shoutca.st:8122/stream"
};

// ====================================

app.get("/radio/:name", (req, res) => {
  const name = req.params.name.toLowerCase();
  const url = stations[name];

  if (!url) {
    return res.status(404).send("Unknown station");
  }

  const gain = req.query.gain || "0.2"; // default = -14dB

  console.log(`Proxying ${name} with gain ${gain}`);

  const ffmpeg = spawn("ffmpeg", [
    "-i", url,
    "-filter:a", `volume=${gain}`,
    "-acodec", "aac",
    "-b:a", "96k",
    "-f", "adts",
    "pipe:1"
  ]);

  res.setHeader("Content-Type", "audio/aac");

  ffmpeg.stdout.pipe(res);

  ffmpeg.stderr.on("data", d => console.log("FFmpeg:", d.toString()));
  ffmpeg.on("close", () => res.end());
});

app.listen(PORT, () => {
  console.log("Proxy server running on port", PORT);
});
