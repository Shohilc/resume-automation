const jobNameInput = document.getElementById("jobName");
const jdInput = document.getElementById("jd");
const tailorBtn = document.getElementById("tailorBtn");
const tailorBtnText = document.getElementById("tailorBtnText");
const statusMsg = document.getElementById("statusMsg");
const jobList = document.getElementById("jobList");
const emptyState = document.getElementById("emptyState");
const previewTab = document.getElementById("previewTab");
const analysisTab = document.getElementById("analysisTab");
const resumePreview = document.getElementById("resumePreview");
const lintBadge = document.getElementById("lintBadge");
const exportPdfBtn = document.getElementById("exportPdfBtn");
const scoreNumber = document.getElementById("scoreNumber");
const matchedKeywords = document.getElementById("matchedKeywords");
const gapsList = document.getElementById("gapsList");
const recommendationText = document.getElementById("recommendationText");
const lintReport = document.getElementById("lintReport");
const tabs = document.querySelectorAll(".tab");

const themeToggleBtn = document.getElementById("themeToggleBtn");
const themeIcon = document.getElementById("themeIcon");
const themeLabel = document.getElementById("themeLabel");

let currentJobName = null;

// THEME TOGGLE LOGIC
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
  if (themeIcon && themeLabel) {
    if (theme === "light") {
      themeIcon.textContent = "☀️";
      themeLabel.textContent = "Light";
    } else {
      themeIcon.textContent = "🌙";
      themeLabel.textContent = "Dark";
    }
  }
}

const savedTheme = localStorage.getItem("theme") || "dark";
applyTheme(savedTheme);

if (themeToggleBtn) {
  themeToggleBtn.addEventListener("click", () => {
    const currentTheme = document.documentElement.getAttribute("data-theme") || "dark";
    const nextTheme = currentTheme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
  });
}

function setStatus(msg, type) {
  statusMsg.textContent = msg;
  statusMsg.className = "status-msg" + (type ? " " + type : "");
}

function switchTab(name) {
  tabs.forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  previewTab.style.display = name === "preview" ? "block" : "none";
  analysisTab.style.display = name === "analysis" ? "block" : "none";
}

tabs.forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));

function renderResult(data, jobName) {
  emptyState.style.display = "none";
  currentJobName = jobName;

  resumePreview.innerHTML = data.html;
  exportPdfBtn.disabled = false;

  scoreNumber.textContent = data.tailored.match_score ?? "–";

  matchedKeywords.innerHTML = "";
  (data.tailored.matched_keywords || []).forEach((kw) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = kw;
    matchedKeywords.appendChild(chip);
  });

  gapsList.innerHTML = "";
  (data.tailored.gaps || []).forEach((g) => {
    const li = document.createElement("li");
    li.textContent = g;
    gapsList.appendChild(li);
  });
  if (!data.tailored.gaps || data.tailored.gaps.length === 0) {
    gapsList.innerHTML = '<li style="color: var(--text-primary)">No major gaps identified.</li>';
  }

  recommendationText.textContent = data.tailored.recommendation || "";

  if (data.lint.length === 0) {
    lintBadge.textContent = "✓ ATS lint pass";
    lintBadge.className = "badge pass";
    lintReport.innerHTML = '<div class="lint-pass">✓ No glyph/encoding issues found.</div>';
  } else {
    lintBadge.textContent = `✗ ${data.lint.length} lint issue(s)`;
    lintBadge.className = "badge fail";
    lintReport.innerHTML = data.lint
      .map(
        (issue) =>
          `<div class="lint-issue">Line ${issue.line} [${issue.type}]: ${issue.content}${issue.note ? "<br>⚠ " + issue.note : ""}</div>`
      )
      .join("");
  }

  switchTab("preview");
}

async function loadJobList() {
  const res = await fetch("/api/jobs");
  const jobs = await res.json();

  jobList.innerHTML = "";
  if (jobs.length === 0) {
    jobList.innerHTML = '<div class="job-empty">No jobs tailored yet.</div>';
    return;
  }

  jobs.forEach((name) => {
    const item = document.createElement("div");
    item.className = "job-item" + (name === currentJobName ? " active" : "");
    item.textContent = name;
    item.addEventListener("click", () => loadJob(name));
    jobList.appendChild(item);
  });
}

async function loadJob(name) {
  setStatus("Loading...");
  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(name)}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    renderResult(data, name);
    jobNameInput.value = name;
    setStatus("");
    loadJobList();
  } catch (err) {
    setStatus(err.message, "error");
  }
}

tailorBtn.addEventListener("click", async () => {
  const name = jobNameInput.value.trim();
  const jd = jdInput.value.trim();

  if (!name) return setStatus("Enter a job name first.", "error");
  if (!jd) return setStatus("Paste a job description first.", "error");

  tailorBtn.disabled = true;
  tailorBtnText.textContent = "Tailoring...";
  setStatus("Tailoring your resume with Gemini AI...");

  try {
    const res = await fetch("/api/tailor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobDescription: jd, name }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    renderResult(data, name);
    setStatus("Done.", "success");
    loadJobList();
  } catch (err) {
    setStatus(err.message, "error");
  } finally {
    tailorBtn.disabled = false;
    tailorBtnText.textContent = "Tailor resume";
  }
});

exportPdfBtn.addEventListener("click", () => {
  if (!currentJobName) return;
  const el = resumePreview;
  const opt = {
    margin: 0,
    filename: `${currentJobName}_resume.pdf`,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: "pt", format: "letter", orientation: "portrait" },
  };
  html2pdf().set(opt).from(el).save();
});

loadJobList();
