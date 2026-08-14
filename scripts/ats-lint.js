#!/usr/bin/env node
/**
 * ats-lint.js
 * Usage: node ats-lint.js <path-to-resume.txt>
 *
 * Catches the class of bug that caused zero shortlists across 400+ applications:
 * icon/emoji glyphs, invisible characters, anything an ATS parser might choke on.
 * Common typography (en/em dashes, curly quotes, bullets) is allowed through.
 */

const fs = require("fs");
const engine = require("../lib/resumeEngine");

function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("Usage: node ats-lint.js <path-to-resume.txt>");
    process.exit(1);
  }

  const text = fs.readFileSync(filePath, "utf-8");
  const issues = engine.lintResumeText(text);

  if (issues.length === 0) {
    console.log("✓ ATS lint passed — no glyph/encoding issues found.");
    process.exit(0);
  }

  console.log(`✗ ${issues.length} issue(s) found:\n`);
  issues.forEach((issue) => {
    console.log(`Line ${issue.line} [${issue.type}]`);
    console.log(`  ${issue.content}`);
    if (issue.chars) console.log(`  Flagged chars: ${issue.chars.join(" ")}`);
    if (issue.note) console.log(`  ⚠ ${issue.note}`);
    console.log("");
  });
  process.exit(1);
}

main();
