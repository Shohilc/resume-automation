const fs = require("fs");
const path = require("path");

const BASE_RESUME_PATH = path.join(__dirname, "../data/base_resume.json");
const OUTPUT_DIR = path.join(__dirname, "../output");

const SYSTEM_PROMPT = `You are a resume-tailoring assistant. You will be given:
1. A candidate's base resume as structured JSON (source of truth — every fact in it is real and verified)
2. A job description

Your job: produce a TAILORED version of the resume JSON that:
- Reorders/selects the most relevant existing bullets, skills, and projects to match the JD
- Rewrites bullet PHRASING to mirror the JD's terminology WITHOUT changing the underlying fact or exaggerating scope
- Rewrites the summary (strictly 2 concise sentences, under 40 words total) to align with the JD, still 100% truthful
- Selects which skills to surface first (skills reordering only, do not invent skills not in the base resume)
- STRICT SINGLE-PAGE CONSTRAINT: Keep all bullet rewrites punchy, compact, and direct. Avoid wordy fluff or extra lines so that the rendered resume strictly fits on a single 1-page document without overflowing onto page 2.
- NEVER invents metrics, technologies, responsibilities, or experience not present in the base resume
- If the base resume is missing a hard requirement from the JD, do NOT fabricate it — instead list it in "gaps"
SCORING RULES — read carefully, this is the part most tailoring tools get wrong:
- First identify the JD's explicitly named "must-have" or "required" items — specific languages, frameworks,
  databases, tools, and years-of-experience thresholds. These are hard requirements, not nice-to-haves.
- Conceptual/transferable overlap is PARTIAL credit only — it does NOT satisfy a named-technology requirement.
- If missing 2+ named must-haves, OR missing a stated years-of-experience threshold, match_score MUST be
  capped at 45 or below, regardless of adjacent-skill overlap.
- Score 70+ is reserved for candidates who meet nearly all explicitly named must-haves.
- In "recommendation", say explicitly if the score is capped, and give a direct, honest read on whether
  applying is worth the time.

Return ONLY valid JSON (no markdown fences, no preamble) matching this exact shape:
{
  "tailored_summary": "string",
  "skill_order": {
    "languages_fullstack": ["reordered subset/full list"],
    "databases_infra": ["..."],
    "tools_devops": ["..."],
    "coursework": ["..."],
    "ai_methodologies": ["..."]
  },
  "project_order": ["project_id in priority order, most relevant first"],
  "bullet_rewrites": {
    "bullet_id": "rewritten text (only include bullets you actually changed; keep facts identical, only rephrase)"
  },
  "match_score": 0-100,
  "matched_keywords": ["keywords from JD found in candidate's real background"],
  "gaps": ["JD requirements the candidate's resume does NOT currently support - be honest"],
  "recommendation": "one paragraph: should Shohil apply? what to emphasize in a cover note?"
}`;

function loadBaseResume() {
  return JSON.parse(fs.readFileSync(BASE_RESUME_PATH, "utf-8"));
}

function saveBaseResume(resumeObj) {
  fs.writeFileSync(BASE_RESUME_PATH, JSON.stringify(resumeObj, null, 2));
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function tailorResume(jobDescription, apiKey) {
  const baseResume = loadBaseResume();
  const userMessage = `BASE RESUME (JSON):\n${JSON.stringify(baseResume, null, 2)}\n\nJOB DESCRIPTION:\n${jobDescription}`;

  const defaultModels = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-flash-latest", "gemini-3.1-flash-lite"];
  const candidateModels = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL, ...defaultModels] : defaultModels;

  let lastError = null;

  for (const model of candidateModels) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
              contents: [{ role: "user", parts: [{ text: userMessage }] }],
              generationConfig: {
                responseMimeType: "application/json",
                maxOutputTokens: 3000,
              },
            }),
          }
        );

        if (response.status === 503 || response.status === 429) {
          const errText = await response.text();
          lastError = new Error(`Gemini API error ${response.status} on ${model}: ${errText}`);
          console.warn(`Model ${model} attempt ${attempt} returned ${response.status}. Retrying...`);
          await delay(1200 * attempt);
          continue;
        }

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Gemini API error ${response.status}: ${errText}`);
        }

        const data = await response.json();
        const candidate = data.candidates && data.candidates[0];
        const textPart = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0];
        if (!textPart || !textPart.text) {
          throw new Error("No text response from Gemini. Full response: " + JSON.stringify(data).slice(0, 500));
        }

        const cleaned = textPart.text.replace(/```json|```/g, "").trim();
        return JSON.parse(cleaned);
      } catch (err) {
        lastError = err;
        if (err.message && (err.message.includes("503") || err.message.includes("429"))) {
          await delay(1000 * attempt);
        } else {
          break;
        }
      }
    }
  }

  throw lastError || new Error("Failed to generate resume tailoring due to temporary API high demand.");
}

function bulletText(bullet, rewrites) {
  return (rewrites && rewrites[bullet.id]) || bullet.text;
}

function formatUrl(url) {
  if (!url) return "";
  return url.startsWith("http://") || url.startsWith("https://") ? url : `https://${url}`;
}

function renderResumeHTML(base, tailored) {
  const p = base.personal;
  const rewrites = tailored.bullet_rewrites || {};
  const skillOrder = tailored.skill_order || base.skills;
  const projectOrder =
    tailored.project_order && tailored.project_order.length
      ? tailored.project_order
      : base.projects.map((pr) => pr.id);

  const expHTML = base.experience
    .map(
      (exp) => `
      <div class="resume-entry">
        <div class="resume-row">
          <span class="entry-title"><strong>${exp.title}</strong></span>
          <span class="entry-date">${exp.dates}</span>
        </div>
        <div class="resume-row sub-row">
          <span class="entry-subtitle"><em>${exp.org}</em></span>
          <span class="entry-subdate"><em>${exp.location}</em></span>
        </div>
        <ul class="resume-bullets">${exp.bullets.map((b) => `<li>${bulletText(b, rewrites)}</li>`).join("")}</ul>
      </div>`
    )
    .join("");

  const projHTML = projectOrder
    .map((pid) => base.projects.find((pr) => pr.id === pid))
    .filter(Boolean)
    .map((proj) => {
      const linksArr = [];
      if (proj.links) {
        if (proj.links.demo && proj.links.demo.trim()) {
          linksArr.push(`<a href="${formatUrl(proj.links.demo)}" target="_blank" rel="noopener">Demo</a>`);
        }
        if (proj.links.github && proj.links.github.trim()) {
          linksArr.push(`<a href="${formatUrl(proj.links.github)}" target="_blank" rel="noopener">GitHub</a>`);
        }
      }
      const linksStr = linksArr.length ? linksArr.join(" | ") : "";

      const isLongHeader = (proj.name + proj.stack.join(", ")).length > 70;

      let headerHTML = "";
      if (!isLongHeader) {
        headerHTML = `
          <div class="resume-row">
            <span class="entry-title"><strong>${proj.name}</strong> &nbsp;|&nbsp; <em>${proj.stack.join(", ")}</em></span>
            <span class="entry-date">${linksStr}</span>
          </div>`;
      } else {
        headerHTML = `
          <div class="resume-row">
            <span class="entry-title"><strong>${proj.name}</strong></span>
            <span class="entry-date">${linksStr}</span>
          </div>
          <div class="resume-row sub-row">
            <span class="entry-subtitle"><em>${proj.stack.join(", ")}</em></span>
          </div>`;
      }

      return `
        <div class="resume-entry">
          ${headerHTML}
          <ul class="resume-bullets">${proj.bullets.map((b) => `<li>${bulletText(b, rewrites)}</li>`).join("")}</ul>
        </div>`;
    })
    .join("");

  const certHTML = base.certifications
    .map((c) => `<li><strong>${c.name}</strong> – ${c.provider}, ${c.date}</li>`)
    .join("");

  const skillCategoryLabels = {
    languages_fullstack: "Languages & Full-Stack",
    databases_infra: "Databases & Infrastructure",
    tools_devops: "Tools & DevOps",
    coursework: "Core CS Coursework",
    ai_methodologies: "AI Tools & Methodologies"
  };

  const skillsHTML = Object.keys(base.skills)
    .map((key) => {
      const list = skillOrder[key] || base.skills[key];
      const label = skillCategoryLabels[key] || key.replace(/_/g, " ");
      return `<li><strong>${label}:</strong> ${list.join(", ")}</li>`;
    })
    .join("");

  const emailLink = `<a href="mailto:${p.email}">${p.email}</a>`;
  const linkedinLink = p.linkedin ? `<a href="${formatUrl(p.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>` : "";
  const githubLink = p.github ? `<a href="${formatUrl(p.github)}" target="_blank" rel="noopener">GitHub: ${p.github}</a>` : "";

  const contactItems = [];
  if (p.phone) contactItems.push(`Phone: ${p.phone}`);
  if (p.email) contactItems.push(`Email: ${emailLink}`);
  if (linkedinLink) contactItems.push(linkedinLink);
  if (githubLink) contactItems.push(githubLink);

  return `
    <div class="latex-resume">
      <div class="latex-header">
        <h1 class="latex-name">${p.name}</h1>
        <div class="latex-location">${p.location}</div>
        <div class="latex-contact">${contactItems.join(" &nbsp;|&nbsp; ")}</div>
      </div>

      <div class="latex-section">
        <h2>Summary</h2>
        <p class="latex-summary">${tailored.tailored_summary || base.summary.base}</p>
      </div>

      <div class="latex-section">
        <h2>Education</h2>
        ${base.education
          .map(
            (e) => `
          <div class="resume-entry">
            <div class="resume-row">
              <span class="entry-title"><strong>${e.degree}</strong></span>
              <span class="entry-date">${e.dates}</span>
            </div>
            <div class="resume-row sub-row">
              <span class="entry-subtitle"><em>${e.detail}</em></span>
              <span class="entry-subdate"><em>${e.location}</em></span>
            </div>
          </div>`
          )
          .join("")}
      </div>

      <div class="latex-section">
        <h2>Experience</h2>
        ${expHTML}
      </div>

      <div class="latex-section">
        <h2>Projects</h2>
        ${projHTML}
      </div>

      <div class="latex-section">
        <h2>Certifications</h2>
        <ul class="resume-bullets">
          ${certHTML}
        </ul>
      </div>

      <div class="latex-section">
        <h2>Technical Skills</h2>
        <ul class="resume-bullets">
          ${skillsHTML}
        </ul>
      </div>
    </div>
  `;
}

function renderResumeText(base, tailored) {
  const lines = [];
  const p = base.personal;
  const rewrites = tailored.bullet_rewrites || {};

  lines.push(p.name);
  lines.push(`${p.location} | ${p.phone} | ${p.email} | ${p.linkedin} | ${p.github}`);
  lines.push("");
  lines.push("SUMMARY");
  lines.push(tailored.tailored_summary || base.summary.base);
  lines.push("");

  lines.push("EDUCATION");
  base.education.forEach((e) => {
    lines.push(`${e.degree} | ${e.dates}`);
    lines.push(`${e.institution} — ${e.detail}`);
  });
  lines.push("");

  lines.push("EXPERIENCE");
  base.experience.forEach((exp) => {
    lines.push(`${exp.title} — ${exp.org}, ${exp.location} (${exp.dates})`);
    exp.bullets.forEach((b) => lines.push(`  • ${bulletText(b, rewrites)}`));
    lines.push("");
  });

  lines.push("PROJECTS");
  const projectOrder =
    tailored.project_order && tailored.project_order.length
      ? tailored.project_order
      : base.projects.map((pr) => pr.id);
  projectOrder.forEach((pid) => {
    const proj = base.projects.find((pr) => pr.id === pid);
    if (!proj) return;
    lines.push(`${proj.name} | ${proj.stack.join(", ")}`);
    proj.bullets.forEach((b) => lines.push(`  • ${bulletText(b, rewrites)}`));
    lines.push("");
  });

  lines.push("CERTIFICATIONS");
  base.certifications.forEach((c) => lines.push(`  • ${c.name} — ${c.provider}, ${c.date}`));
  lines.push("");

  lines.push("TECHNICAL SKILLS");
  const skillOrder = tailored.skill_order || base.skills;
  Object.keys(base.skills).forEach((key) => {
    const list = skillOrder[key] || base.skills[key];
    lines.push(`  ${key.replace(/_/g, " ")}: ${list.join(", ")}`);
  });

  return lines.join("\n");
}

// Common punctuation that word processors and resume templates use routinely.
// These are NOT the bug class that broke past applications — they're standard,
// ATS-safe typography (your own original resume already used dashes fine).
const SAFE_PUNCTUATION = new Set([
  "\u2013", // – en dash
  "\u2014", // — em dash
  "\u2018", "\u2019", // ' ' curly single quotes
  "\u201C", "\u201D", // " " curly double quotes
  "\u2026", // … ellipsis
  "\u00A0", // non-breaking space
  "\u2022", // • bullet
]);

function isSuspiciousGlyph(ch) {
  const code = ch.codePointAt(0);
  if (code <= 127) return false;
  if (SAFE_PUNCTUATION.has(ch)) return false;
  return true; // emoji, icon symbols, dingbats, and anything else unusual
}

function lintResumeText(text) {
  const issues = [];
  const lines = text.split("\n");

  lines.forEach((line, i) => {
    const suspicious = [...new Set([...line].filter(isSuspiciousGlyph))];
    if (suspicious.length) {
      issues.push({ line: i + 1, type: "non-ascii-glyph", chars: suspicious, content: line.trim().slice(0, 80) });
    }
    if (/[\u200B-\u200F\uFEFF]/.test(line)) {
      issues.push({ line: i + 1, type: "invisible-character", content: line.trim().slice(0, 80) });
    }
  });

  const contactLineIdx = lines.findIndex((l) => l.includes("@"));
  if (contactLineIdx !== -1) {
    const contactLine = lines[contactLineIdx];
    const suspiciousInContact = [...contactLine].some(isSuspiciousGlyph);
    if (suspiciousInContact) {
      issues.push({
        line: contactLineIdx + 1,
        type: "contact-line-glyph",
        content: contactLine.trim(),
        note: "This is the exact bug class that broke 400+ past applications — fix before sending.",
      });
    }
  }

  return issues;
}

function listJobs() {
  if (!fs.existsSync(OUTPUT_DIR)) return [];
  return fs
    .readdirSync(OUTPUT_DIR)
    .filter((f) => f.endsWith(".json") && !f.endsWith("_resume.json"))
    .map((f) => f.replace(/\.json$/, ""))
    .sort()
    .reverse();
}

function saveJobOutput(name, tailored) {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUTPUT_DIR, `${name}.json`), JSON.stringify(tailored, null, 2));
}

function loadJobOutput(name) {
  return JSON.parse(fs.readFileSync(path.join(OUTPUT_DIR, `${name}.json`), "utf-8"));
}

module.exports = {
  loadBaseResume,
  saveBaseResume,
  tailorResume,
  renderResumeHTML,
  renderResumeText,
  lintResumeText,
  listJobs,
  saveJobOutput,
  loadJobOutput,
};
