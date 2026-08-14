const express = require("express");
const path = require("path");
const fs = require("fs");
const engine = require("./lib/resumeEngine");

// Automatically load environment variables from .env file if present
const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf8");
  envContent.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx > 0) {
        const key = trimmed.substring(0, eqIdx).trim();
        const val = trimmed.substring(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  });
}

const app = express();
const PORT = process.env.PORT || 4321;

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/resume", (req, res) => {
  try {
    res.json(engine.loadBaseResume());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/resume", (req, res) => {
  try {
    engine.saveBaseResume(req.body);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/jobs", (req, res) => {
  try {
    res.json(engine.listJobs());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/jobs/:name", (req, res) => {
  try {
    const tailored = engine.loadJobOutput(req.params.name);
    const base = engine.loadBaseResume();
    const html = engine.renderResumeHTML(base, tailored);
    const text = engine.renderResumeText(base, tailored);
    const lint = engine.lintResumeText(text);
    res.json({ tailored, html, text, lint });
  } catch (err) {
    res.status(404).json({ error: "Job not found: " + err.message });
  }
});

app.post("/api/tailor", async (req, res) => {
  const { jobDescription, name } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(400).json({ error: "GEMINI_API_KEY not set on the server environment." });
  }
  if (!jobDescription || !name) {
    return res.status(400).json({ error: "jobDescription and name are required." });
  }

  try {
    const tailored = await engine.tailorResume(jobDescription, apiKey);
    engine.saveJobOutput(name, tailored);

    const base = engine.loadBaseResume();
    const html = engine.renderResumeHTML(base, tailored);
    const text = engine.renderResumeText(base, tailored);
    const lint = engine.lintResumeText(text);

    res.json({ tailored, html, text, lint });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`\nResume automation UI running at http://localhost:${PORT}\n`);
  if (!process.env.GEMINI_API_KEY) {
    console.log("⚠ GEMINI_API_KEY is not set. Set it before tailoring will work:");
    console.log('  PowerShell: $env:GEMINI_API_KEY="AIza..."');
    console.log("  Get a free key (no card needed) at https://aistudio.google.com/apikey");
    console.log("  Then restart this server.\n");
  }
});
