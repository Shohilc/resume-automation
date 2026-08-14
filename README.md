# 📄 Resume Tailoring Automation System

> **Human-in-the-Loop Resume Tailoring & ATS Optimization Tool powered by AI (Gemini API)**

An intelligent, ATS-compliant resume tailoring tool with a built-in Web Interface and CLI scripts. It analyzes job descriptions against your verified base resume data, reorders skills and projects, rewrites bullet points to match job terminology without fabricating facts, scores matches, and highlights skill gaps.

---

## 📌 Features

- 🎯 **ATS-Safe Resume Tailoring**: Reorders and rephrases your real experience to match target Job Descriptions (JDs) without lying or fabricating credentials.
- 📊 **Match Analysis & Gap Detection**: Computes a match score (0-100), lists matched keywords, and identifies missing "must-have" skills honestly.
- 🖥️ **Interactive Web UI**: Paste job descriptions, preview formatted resumes live, check ATS compliance badges, and export print-ready PDFs.
- ⚡ **Automated Single-Page Constraint**: Ensures tailored resumes fit strictly on a single 1-page document without overflow.
- 📁 **JSON Resume Storage**: Maintains a single source-of-truth (`data/base_resume.json`) for your career history.
- 🛠️ **CLI Utility Scripts**: Terminal alternative for scripting and batch resume tailoring.

---

## 📋 Table of Contents

1. [Prerequisites](#-prerequisites)
2. [Installation & Setup](#-installation--setup)
3. [Step 1: Get a Gemini API Key](#step-1-get-a-gemini-api-key)
4. [Step 2: Convert Your Resume to JSON](#step-2-convert-your-resume-to-json)
5. [Running Locally](#-running-locally)
   - [Option A: Web UI (Recommended)](#option-a-web-ui-recommended)
   - [Option B: CLI Scripts](#option-b-cli-scripts)
6. [Folder Structure](#-folder-structure)
7. [Ethical Boundaries & Guardrails](#-ethical-boundaries--guardrails)

---

## 🔧 Prerequisites

- **Node.js**: Version 18.0 or higher (uses native `fetch`).
- **Gemini API Key**: Free tier from Google AI Studio.

---

## 🚀 Installation & Setup

### 1. Clone the Repository
```bash
git clone https://github.com/Shohilc/resume-automation.git
cd resume-automation
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Step 1: Get a Gemini API Key
1. Go to [Google AI Studio](https://aistudio.google.com/apikey).
2. Sign in with your Google account and click **Create API key**.
3. Copy your API key (starts with `AIza...`).

#### Set Environment Variable:

- **Linux / macOS**:
  ```bash
  export GEMINI_API_KEY="your_api_key_here"
  ```

- **Windows (PowerShell)**:
  ```powershell
  $env:GEMINI_API_KEY="your_api_key_here"
  ```

- **Windows (Command Prompt)**:
  ```cmd
  set GEMINI_API_KEY="your_api_key_here"
  ```

- **`.env` File (Optional)**:
  Create a `.env` file in the project root:
  ```env
  GEMINI_API_KEY="your_api_key_here"
  ```

---

## 📝 Step 2: Convert Your Resume to JSON

Your base resume lives in `data/base_resume.json`. This acts as your source of truth.

### Converting Your Resume with AI (Quickest Method)

Copy your existing resume text and paste it into **ChatGPT**, **Gemini**, or **Claude** along with the prompt below:

> **Prompt to copy into AI:**  
> *"Convert my resume text into the exact JSON format below. Do not invent metrics or experience not in my text. Assign unique string IDs to each bullet point."*

```json
{
  "personal": {
    "name": "Your Full Name",
    "location": "City, State, Country",
    "phone": "+1-234-567-8900",
    "email": "your.email@example.com",
    "linkedin": "linkedin.com/in/yourprofile",
    "github": "github.com/yourusername"
  },
  "summary": {
    "base": "Your base 2-sentence summary...",
    "tags": ["full-stack", "react", "node"]
  },
  "education": [
    {
      "degree": "Bachelor of Engineering in Computer Science",
      "institution": "University Name",
      "dates": "Dec 2022 – May 2026",
      "detail": "CGPA: 8.5 / 10",
      "location": "City, Country"
    }
  ],
  "experience": [
    {
      "id": "exp1",
      "title": "Software Engineer Intern",
      "org": "Company Name",
      "location": "City, Country",
      "dates": "Jan 2025 – Present",
      "bullets": [
        {
          "id": "exp1_b1",
          "text": "Accomplished X by building Y using Z technology.",
          "tags": ["react", "node", "api"]
        }
      ]
    }
  ],
  "projects": [
    {
      "id": "proj1",
      "name": "Project Name",
      "stack": ["React", "Node.js", "MongoDB"],
      "links": { "demo": "https://demo.com", "github": "https://github.com/repo" },
      "bullets": [
        {
          "id": "proj1_b1",
          "text": "Built SaaS application aggregating data from 5 APIs.",
          "tags": ["saas", "mongodb"]
        }
      ]
    }
  ],
  "certifications": [
    {
      "name": "Generative AI Certification",
      "provider": "Platform / Academy",
      "date": "Jul 2025"
    }
  ],
  "skills": {
    "languages_fullstack": ["JavaScript", "Python", "Node.js", "React.js"],
    "databases_infra": ["MongoDB", "MySQL", "PostgreSQL", "AWS"],
    "tools_devops": ["Git", "Docker", "Postman"],
    "coursework": ["Data Structures", "Algorithms", "DBMS"],
    "ai_methodologies": ["Agile/Scrum", "Prompt Engineering"]
  }
}
```

Save the output to `data/base_resume.json`.

---

## 💻 Running Locally

### Option A: Web UI (Recommended)

Start the Web UI local server:
```bash
npm start
```
Or:
```bash
node server.js
```

1. Open **[http://localhost:4321](http://localhost:4321)** in your browser.
2. Enter a **Company / Job Name** and paste the full **Job Description (JD)**.
3. Click **Tailor Resume**.
4. View the tailored resume preview, inspect match score and gaps in the **Match Analysis** tab, and click **Export PDF** to download a print-ready resume.

---

### Option B: CLI Scripts

Alternatively, run the tailoring workflow via terminal scripts:

1. Save the job description into a text file, e.g. `jd_company.txt`.
2. **Tailor Resume**:
   ```bash
   node scripts/tailor.js jd_company.txt company_name
   ```
   *(Generates tailoring JSON in `output/company_name.json`)*

3. **Render Text Version**:
   ```bash
   node scripts/render.js company_name
   ```
   *(Generates text resume in `output/company_name_resume.txt`)*

4. **Lint for ATS Compliance**:
   ```bash
   node scripts/ats-lint.js output/company_name_resume.txt
   ```

---

## 📂 Folder Structure

```
resume-automation/
├── server.js                    ← Web UI backend server (npm start)
├── public/                      ← Web UI frontend assets (HTML, CSS, JS)
│   ├── index.html
│   ├── style.css
│   └── app.js
├── lib/
│   └── resumeEngine.js          ← Core tailoring, rendering & ATS linting logic
├── data/
│   └── base_resume.json         ← Source-of-truth base resume data
├── scripts/                     ← CLI alternative commands
│   ├── tailor.js
│   ├── render.js
│   └── ats-lint.js
└── output/                      ← Per-job generated output directory (.gitignore protected)
```

---

## 🛡️ Ethical Boundaries & Guardrails

- **Zero Fabrication**: The prompt constraints enforce that no unverified skills, metrics, or roles are invented.
- **Honest Gap Reporting**: Missing mandatory skills are clearly flagged in the gap analysis.
- **Human-in-the-Loop**: Designed for manual review and single-click export, respecting job platform Terms of Service.
