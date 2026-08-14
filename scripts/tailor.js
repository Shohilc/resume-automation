#!/usr/bin/env node
/**
 * tailor.js
 * Usage: node tailor.js <path-to-jd.txt> [output-name]
 *
 * Reads your base resume JSON + a job description text file,
 * calls Gemini (free tier) to produce a tailored resume JSON + match report,
 * WITHOUT inventing any experience that isn't in the base resume.
 *
 * Requires: GEMINI_API_KEY env var set.
 * Get a free key (no credit card) at https://aistudio.google.com/apikey
 */

const fs = require("fs");
const engine = require("../lib/resumeEngine");

async function main() {
  const jdPath = process.argv[2];
  const outputName = process.argv[3] || "job_" + Date.now();

  if (!jdPath) {
    console.error("Usage: node tailor.js <path-to-jd.txt> [output-name]");
    process.exit(1);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("Set GEMINI_API_KEY first (free, no credit card): https://aistudio.google.com/apikey");
    process.exit(1);
  }

  const jobDescription = fs.readFileSync(jdPath, "utf-8");

  console.log("Tailoring resume against JD...");
  const result = await engine.tailorResume(jobDescription, apiKey);
  engine.saveJobOutput(outputName, result);

  console.log(`\nMatch score: ${result.match_score}/100`);
  console.log(`Matched keywords: ${result.matched_keywords.join(", ")}`);
  if (result.gaps.length) {
    console.log(`\nGaps (be honest with yourself here):`);
    result.gaps.forEach((g) => console.log(`  - ${g}`));
  }
  console.log(`\nRecommendation:\n${result.recommendation}`);
  console.log(`\nFull tailoring output saved to: output/${outputName}.json`);
  console.log(`Next: run 'node render.js ${outputName}' to generate the tailored resume text.`);
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
