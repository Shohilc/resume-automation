#!/usr/bin/env node
/**
 * render.js
 * Usage: node render.js <output-name>
 *
 * Merges base_resume.json + output/<output-name>.json (tailoring result)
 * into a final plain-text resume, ready for ATS-lint + PDF conversion.
 */

const fs = require("fs");
const path = require("path");
const engine = require("../lib/resumeEngine");

const OUTPUT_DIR = path.join(__dirname, "../output");

function main() {
  const outputName = process.argv[2];
  if (!outputName) {
    console.error("Usage: node render.js <output-name>");
    process.exit(1);
  }

  const base = engine.loadBaseResume();
  const tailored = engine.loadJobOutput(outputName);
  const text = engine.renderResumeText(base, tailored);

  const outPath = path.join(OUTPUT_DIR, `${outputName}_resume.txt`);
  fs.writeFileSync(outPath, text);

  console.log(text);
  console.log(`\n\nSaved to: ${outPath}`);
  console.log(`Next: run 'node ats-lint.js ${outPath}' before using this anywhere.`);
}

main();
