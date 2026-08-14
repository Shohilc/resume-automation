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
- Rewrites the summary (2-3 sentences) to align with the JD, still 100% truthful
- Selects which skills to surface first (skills reordering only, do not invent skills not in the base resume)
- NEVER invents metrics, technologies, responsibilities, or experience not present in the base resume
- If the base resume is missing a hard requirement from the JD, do NOT fabricate it — instead list it in "gaps"

SCORING RULES — read carefully, this is the part most tailoring tools get wrong:
- First identify the JD's explicitly named "must-have" or "required" items — specific languages, frameworks,
  databases, tools, and years-of-experience thresholds (e.g. "Python & Django", "PostgreSQL", "1-2+ years
  experience"). These are hard requirements, not nice-to-haves.
- Conceptual or transferable overlap (e.g. candidate knows REST API design in Node.js, JD wants REST API design
  in Django) is real but PARTIAL credit only. It does NOT satisfy a named-technology requirement. Knowing "backend
  architecture" in general does not mean the candidate knows Django specifically.
- If the candidate is missing 2 or more explicitly named must-have technologies/frameworks/databases, OR is
  missing a stated minimum years-of-experience threshold, the match_score MUST be capped at 45 or below,
  regardless of how much conceptual/soft overlap exists elsewhere. Do not let strong adjacent-skill overlap
  inflate the score past this cap — a recruiter's ATS keyword filter and technical screen will fail the
  candidate on the missing named requirements even if the resume reads well.
- Score 70+ is reserved for candidates who meet nearly all explicitly named must-haves, not just the general
  shape of the role.
- In "recommendation", if the score is capped due to missing must-haves, say so explicitly and give the
  candidate a direct, honest read on whether applying is a good use of their time — don't soften this.

KEYWORD-MATCHING RULES — this is what makes the resume pass ATS keyword scans, not just read well:
- Extract the JD's exact recurring phrases: named tools, frameworks, methodologies, and role-specific terms
  (e.g. "RESTful APIs", "CI/CD", "Object-Oriented Programming", "Agile/Scrum", "system design").
- For every JD keyword you mark as "matched", that exact phrase — or its standard synonym/expansion — MUST
  actually appear verbatim somewhere in tailored_summary or a bullet_rewrites entry. Don't just record it as
  matched conceptually; place it in the text. A keyword you can't truthfully place in real text doesn't belong
  in matched_keywords — put it in gaps instead if it can't be substantiated.
- Watch for acronym/full-form mismatches between the JD and the base resume (e.g. JD says "REST API", resume
  says "RESTful APIs"; JD says "OOP", resume implies it but never spells it out). Align to the JD's exact
  wording wherever the underlying fact supports it — this is free ATS credit, not embellishment.
- Prioritize placing JD phrasing in: (1) tailored_summary first two sentences, (2) the top 2-3 bullets of the
  most relevant project/experience entry. These are the highest-weight zones for both ATS parsers and human
  skimmers.
- Never keyword-stuff — every placed keyword must sit naturally in a real sentence describing real work. If a
  keyword can only be forced in awkwardly, leave it as a gap instead.
- Add a "keyword_placement" field to your output: an object mapping each matched keyword to exactly where in
  the tailored resume it now appears (e.g. "RESTful APIs": "summary" or "kn2 bullet"). This makes keyword
  coverage auditable rather than just claimed.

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
  "keyword_placement": {"keyword": "where it now appears in the tailored resume, e.g. 'summary' or 'kn2 bullet'"},
  "gaps": ["JD requirements the candidate's resume does NOT currently support - be honest, name the specific missing technology or experience threshold"],
  "recommendation": "one paragraph: should Shohil apply? what to emphasize in a cover note? be direct if this is a stretch application",
  "latex_resume": "A complete, ready-to-compile Overleaf LaTeX resume string using the Jake's Resume template format below. Use the tailored_summary, skill_order, project_order, and bullet_rewrites from above — do NOT add any fact not in the base resume. Escape all special LaTeX characters (& → \\&, % → \\%, $ → \\$, # → \\#, _ → \\_, { → \\{, } → \\}, ~ → \\textasciitilde{}, ^ → \\textasciicircum{}, \\ → \\textbackslash{}). Output the full .tex source as a single escaped JSON string.\n\nLaTeX template to follow exactly:\n\n\\documentclass[letterpaper,11pt]{article}\n\\usepackage{latexsym}\n\\usepackage[empty]{fullpage}\n\\usepackage{titlesec}\n\\usepackage{marvosym}\n\\usepackage[usenames,dvipsnames]{color}\n\\usepackage{verbatim}\n\\usepackage{enumitem}\n\\usepackage[hidelinks]{hyperref}\n\\usepackage{fancyhdr}\n\\usepackage[english]{babel}\n\\usepackage{tabularx}\n\\input{glyphtounicode}\n\\pagestyle{fancy}\n\\fancyhf{}\n\\fancyfoot{}\n\\renewcommand{\\headrulewidth}{0pt}\n\\renewcommand{\\footrulewidth}{0pt}\n\\addtolength{\\oddsidemargin}{-0.5in}\n\\addtolength{\\evensidemargin}{-0.5in}\n\\addtolength{\\textwidth}{1in}\n\\addtolength{\\topmargin}{-.5in}\n\\addtolength{\\textheight}{1.0in}\n\\urlstyle{same}\n\\raggedbottom\n\\raggedright\n\\setlength{\\tabcolsep}{0in}\n\\titleformat{\\section}{\\vspace{-4pt}\\scshape\\raggedright\\large}{}{0em}{}[\\color{black}\\titlerule \\vspace{-5pt}]\n\\pdfgentounicode=1\n\\newcommand{\\resumeItem}[1]{\\item\\small{#1 \\vspace{-2pt}}}\n\\newcommand{\\resumeSubheading}[4]{\\vspace{-2pt}\\item\\begin{tabular*}{0.97\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}\\textbf{#1} & #2 \\\\\\textit{\\small#3} & \\textit{\\small #4} \\\\\\end{tabular*}\\vspace{-7pt}}\n\\newcommand{\\resumeProjectHeading}[2]{\\item\\begin{tabular*}{0.97\\textwidth}{l@{\\extracolsep{\\fill}}r}\\small#1 & #2 \\\\\\end{tabular*}\\vspace{-7pt}}\n\\newcommand{\\resumeSubItem}[1]{\\resumeItem{#1}\\vspace{-4pt}}\n\\renewcommand\\labelitemii{$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}\n\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0.15in, label={}]}\n\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}\n\\newcommand{\\resumeItemListStart}{\\begin{itemize}}\n\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-5pt}}\n\n\\begin{document}\n\n% HEADER — fill from personal\n\\begin{center}\n  \\textbf{\\Huge \\scshape NAME} \\\\ \\vspace{1pt}\n  \\small PHONE $|$ \\href{mailto:EMAIL}{\\underline{EMAIL}} $|$\n  \\href{https://LINKEDIN}{\\underline{LINKEDIN}} $|$\n  \\href{https://GITHUB}{\\underline{GITHUB}}\n\\end{center}\n\n%-----------EDUCATION-----------\n\\section{Education}\n\\resumeSubHeadingListStart\n  \\resumeSubheading{INSTITUTION}{LOCATION}{DEGREE}{DATES}\n  % Add detail line if needed: \\resumeItem{CGPA: X.X / 10}\n\\resumeSubHeadingListEnd\n\n%-----------EXPERIENCE-----------\n\\section{Experience}\n\\resumeSubHeadingListStart\n  \\resumeSubheading{JOB TITLE}{DATES}{ORG}{LOCATION}\n  \\resumeItemListStart\n    \\resumeItem{Bullet 1}\n    \\resumeItem{Bullet 2}\n  \\resumeItemListEnd\n\\resumeSubHeadingListEnd\n\n%-----------PROJECTS-----------\n\\section{Projects}\n\\resumeSubHeadingListStart\n  \\resumeProjectHeading{\\textbf{PROJECT NAME} $|$ \\emph{Stack}}{LINKS}\n  \\resumeItemListStart\n    \\resumeItem{Bullet 1}\n  \\resumeItemListEnd\n\\resumeSubHeadingListEnd\n\n%-----------CERTIFICATIONS-----------\n\\section{Certifications}\n\\resumeSubHeadingListStart\n  \\resumeSubItem{\\textbf{CERT NAME} -- Provider, Date}\n\\resumeSubHeadingListEnd\n\n%-----------TECHNICAL SKILLS-----------\n\\section{Technical Skills}\n\\begin{itemize}[leftmargin=0.15in, label={}]\n  \\small{\\item{\n    \\textbf{Languages \\& Full-Stack}{: ...} \\\\\n    \\textbf{Databases \\& Infrastructure}{: ...} \\\\\n    \\textbf{Tools \\& DevOps}{: ...} \\\\\n    \\textbf{Core CS Coursework}{: ...} \\\\\n    \\textbf{AI Tools \\& Methodologies}{: ...}\n  }}\n\\end{itemize}\n\n\\end{document}"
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
      <div class="entry">
        <div class="entry-header">
          <strong>${exp.title}</strong> — ${exp.org}, ${exp.location}
          <span class="dates">${exp.dates}</span>
        </div>
        <ul>${exp.bullets.map((b) => `<li>${bulletText(b, rewrites)}</li>`).join("")}</ul>
      </div>`
    )
    .join("");

  const projHTML = projectOrder
    .map((pid) => base.projects.find((pr) => pr.id === pid))
    .filter(Boolean)
    .map(
      (proj) => `
      <div class="entry">
        <div class="entry-header">
          <strong>${proj.name}</strong>
          <span class="dates">${proj.stack.join(", ")}</span>
        </div>
        <ul>${proj.bullets.map((b) => `<li>${bulletText(b, rewrites)}</li>`).join("")}</ul>
      </div>`
    )
    .join("");

  const certHTML = base.certifications
    .map((c) => `<li>${c.name} — ${c.provider}, ${c.date}</li>`)
    .join("");

  const skillsHTML = Object.keys(base.skills)
    .map((key) => {
      const list = skillOrder[key] || base.skills[key];
      const label = key.replace(/_/g, " ");
      return `<div class="skill-row"><strong>${label}:</strong> ${list.join(", ")}</div>`;
    })
    .join("");

  return `
    <div class="resume">
      <h1>${p.name}</h1>
      <div class="contact">${p.location} &nbsp;|&nbsp; ${p.phone} &nbsp;|&nbsp; ${p.email} &nbsp;|&nbsp; ${p.linkedin} &nbsp;|&nbsp; ${p.github}</div>

      <h2>Summary</h2>
      <p>${tailored.tailored_summary || base.summary.base}</p>

      <h2>Education</h2>
      ${base.education
        .map(
          (e) => `<div class="entry-header"><strong>${e.degree}</strong><span class="dates">${e.dates}</span></div><div>${e.institution} — ${e.detail}</div>`
        )
        .join("")}

      <h2>Experience</h2>
      ${expHTML}

      <h2>Projects</h2>
      ${projHTML}

      <h2>Certifications</h2>
      <ul>${certHTML}</ul>

      <h2>Technical Skills</h2>
      ${skillsHTML}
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
