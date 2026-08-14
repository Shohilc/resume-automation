# Resume Tailoring Automation — Phase 1 + Web UI

Human-in-the-loop resume tailoring. This does NOT auto-submit anywhere yet —
it produces a tailored, ATS-safe resume per job in seconds, which you then
review and apply with manually (or we wire up semi-automated apply in Phase 2).

Two ways to use it: the **web UI** (recommended — paste JD, see live preview,
export PDF with one click) or the **CLI scripts** (same engine, terminal-only).

## Setup

1. Requires Node.js 18+ (has native `fetch`).
2. Get a **free** Gemini API key — no credit card required:
   - Go to https://aistudio.google.com/apikey
   - Sign in with your Google account, click "Create API key"
   - Copy the key (starts with `AIza...`)
   - Free tier: ~10 requests/minute, 250 requests/day on Gemini 3.6 Flash —
     more than enough for tailoring a resume per job application.
3. Set it as an environment variable:
   ```
   export GEMINI_API_KEY=AIza...
   ```
   (On Windows PowerShell: `$env:GEMINI_API_KEY="AIza..."`)
4. Install dependencies:
   ```
   npm install
   ```

## Resume Configuration (Converting Your Resume to JSON)

Before tailoring resumes, you must populate your base resume in `data/base_resume.json`. This file acts as your source of truth.

### How to Convert Your Resume into JSON Format

1. Open `data/base_resume.json`.
2. Enter your personal details, summary, education, work experience, projects, certifications, and technical skills using the JSON schema shown below.
3. Each experience and project bullet must have a unique `id` (e.g. `"exp1_b1"`, `"proj1_b1"`).

> **Tip: Convert your resume with AI**  
> Copy and paste your existing plain text resume into ChatGPT, Gemini, or Claude along with the following prompt to generate your `base_resume.json` automatically:
>
> *"Please convert my resume text into the exact JSON format below. Do not invent any metrics or experience not in my text. Assign unique string IDs to each bullet point."*

```json
{
  "personal": {
    "name": "Your Full Name",
    "location": "City, Country",
    "phone": "+1-234-567-8900",
    "email": "your.email@example.com",
    "linkedin": "linkedin.com/in/yourprofile",
    "github": "github.com/yourusername"
  },
  "summary": {
    "base": "Your professional summary (2 sentences).",
    "tags": ["full-stack", "react", "node"]
  },
  "education": [
    {
      "degree": "Degree Name",
      "institution": "University / College",
      "dates": "Start – End Date",
      "detail": "CGPA or Honors",
      "location": "City, Country"
    }
  ],
  "experience": [
    {
      "id": "exp1",
      "title": "Job Title",
      "org": "Company / Organization",
      "location": "City, Country",
      "dates": "Start – End Date",
      "bullets": [
        {
          "id": "exp1_b1",
          "text": "Detailed impact bullet point...",
          "tags": ["react", "api"]
        }
      ]
    }
  ],
  "projects": [
    {
      "id": "proj1",
      "name": "Project Title",
      "stack": ["React", "Node.js", "MongoDB"],
      "links": { "demo": "https://demo.com", "github": "https://github.com/repo" },
      "bullets": [
        {
          "id": "proj1_b1",
          "text": "Key feature or technical accomplishment...",
          "tags": ["mongodb", "express"]
        }
      ]
    }
  ],
  "certifications": [
    {
      "name": "Certification Name",
      "provider": "Provider / Platform",
      "date": "Month Year"
    }
  ],
  "skills": {
    "languages_fullstack": ["JavaScript", "Python", "HTML/CSS"],
    "databases_infra": ["MongoDB", "PostgreSQL", "AWS"],
    "tools_devops": ["Git", "Docker", "Postman"],
    "coursework": ["Data Structures", "Algorithms"],
    "ai_methodologies": ["Agile", "LLM Integration"]
  }
}
```

## Using the Web UI

```
npm start
```
Then open **http://localhost:4321** in your browser.

- Paste a job name + full job description on the left, click **Tailor resume**
- Preview tab shows the formatted resume live
- Match analysis tab shows score, matched keywords, honest gaps, and a
  recommendation on whether to apply
- Green/red badge at top shows ATS lint status at a glance
- **Export PDF** button downloads a print-ready PDF of the tailored resume
- Past jobs are listed in the sidebar — click any to reload that version

The server keeps running in your terminal; close it with `Ctrl+C` when done.

## Folder structure

```
resume-automation/
├── server.js                    ← web UI backend (npm start)
├── public/                      ← web UI frontend (HTML/CSS/JS)
├── lib/
│   └── resumeEngine.js          ← shared tailoring/render/lint logic
├── data/
│   └── base_resume.json         ← your source-of-truth resume (edit as you gain experience)
├── scripts/                     ← CLI alternative to the web UI
│   ├── tailor.js
│   ├── render.js
│   └── ats-lint.js
└── output/                      ← generated per-job outputs land here
```

## CLI workflow (alternative to the web UI, per job)

1. Save the job description into a text file, e.g. `jd_accenture.txt`
2. Run the tailoring engine:
   ```
   node scripts/tailor.js jd_accenture.txt accenture
   ```
   This prints a match score, matched keywords, gaps, and a recommendation.
   Full output saved to `output/accenture.json`.

3. Render the tailored resume as text:
   ```
   node scripts/render.js accenture
   ```
   Saved to `output/accenture_resume.txt`.

4. Lint it before touching any application:
   ```
   node scripts/ats-lint.js output/accenture_resume.txt
   ```

5. Review the text output yourself — check nothing is misrepresented — then
   convert to your PDF template (reuse your LaTeX template, or ask Claude to
   generate a formatted PDF/DOCX from the text).

6. Apply manually on Naukri/Indeed with the tailored resume + the
   recommendation notes as your cover-note starting point.

## What this deliberately does NOT do

- Does not auto-submit applications on Naukri (violates their ToS, and your
  past 400+ zero-shortlist run shows why unreviewed bulk submission is risky).
- Does not fabricate skills or experience — the tailoring prompt is
  constrained to reordering/rephrasing only, and reports gaps honestly.

## Next phases (once this is working well for you)

- **Phase 2**: PDF/DOCX auto-render from tailored JSON (skip manual copy-paste)
- **Phase 3**: Job discovery via Indeed/other APIs feeding JDs in automatically
- **Phase 4**: Review dashboard (web UI) showing a queue of tailored jobs
- **Phase 5**: Semi-automated apply — pre-filled browser session you approve per job
