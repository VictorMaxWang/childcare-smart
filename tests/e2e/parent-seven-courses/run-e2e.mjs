import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");

const args = process.argv.slice(2);

function printHelp() {
  console.log(`Usage: node tests/e2e/parent-seven-courses/run-e2e.mjs [options]

Options:
  --mode=contract|live|browser|db|all|auto   Test layer to run (default: auto)
  --base-url=<url>                           Target BASE_URL for live/browser suites
  --read-only                                Enable safe read-only mode (E2E_READ_ONLY=1)
  --allow-one-recommendation                 Allow 1 live AI recommendation smoke (E2E_ALLOW_ONE_RECOMMENDATION=1)
  --help                                     Show this help message
`);
}

if (args.includes("--help") || args.includes("-h")) {
  printHelp();
  process.exit(0);
}

const KNOWN_BOOLEAN_FLAGS = new Set([
  "--help",
  "-h",
  "--read-only",
  "--allow-one-recommendation",
]);
const KNOWN_VALUE_PREFIXES = ["--mode=", "--base-url="];

for (const arg of args) {
  if (KNOWN_BOOLEAN_FLAGS.has(arg)) continue;
  if (KNOWN_VALUE_PREFIXES.some((prefix) => arg.startsWith(prefix))) {
    if (arg === "--mode=" || arg === "--base-url=") {
      console.error(`CLI flag "${arg}" must include a non-empty value.`);
      process.exit(2);
    }
    continue;
  }
  console.error(
    `Unknown or malformed CLI flag: "${arg}". Run with --help to see supported options.`
  );
  process.exit(2);
}

function getArgValue(prefix) {
  const found = args.find((a) => a.startsWith(`${prefix}=`));
  return found ? found.slice(prefix.length + 1).trim() : null;
}

const mode = (getArgValue("--mode") ?? "auto").toLowerCase();
const validModes = new Set(["contract", "live", "browser", "db", "all", "auto"]);
if (!validModes.has(mode)) {
  console.error(`Invalid --mode="${mode}". Expected one of: ${[...validModes].join(", ")}`);
  process.exit(2);
}

const cliBaseUrl = getArgValue("--base-url");
const env = { ...process.env };
if (cliBaseUrl) {
  env.BASE_URL = cliBaseUrl.replace(/\/+$/u, "");
}
if (args.includes("--read-only")) {
  env.E2E_READ_ONLY = "1";
}
if (args.includes("--allow-one-recommendation")) {
  env.E2E_ALLOW_ONE_RECOMMENDATION = "1";
}

const baseUrl = env.BASE_URL?.trim() || "";
const dbUrl = env.TEST_MYSQL_URL?.trim() || env.DATABASE_URL?.trim() || "";

function runCommand(label, command, commandArgs) {
  return new Promise((resolve) => {
    console.log(`\n=== [${label}] ${command} ${commandArgs.join(" ")} ===`);
    const child = spawn(command, commandArgs, {
      cwd: REPO_ROOT,
      env,
      stdio: "inherit",
      shell: process.platform === "win32" && command.endsWith(".cmd"),
    });
    child.on("close", (code) => {
      resolve({ label, code: code ?? 1 });
    });
    child.on("error", (err) => {
      console.error(`[${label}] Failed to spawn: ${err.message}`);
      resolve({ label, code: 1 });
    });
  });
}

const results = [];

const runContract = mode === "contract" || mode === "all" || mode === "auto";
const runDb = mode === "db" || (mode === "all" && Boolean(dbUrl)) || (mode === "auto" && Boolean(dbUrl));
const runLive = mode === "live" || mode === "all" || (mode === "auto" && Boolean(baseUrl));
const runBrowser = mode === "browser" || mode === "all" || (mode === "auto" && Boolean(baseUrl));

if (mode === "live" && !baseUrl) {
  console.error("Error: --mode=live requires --base-url=<url> or BASE_URL env var.");
  process.exit(2);
}
if (mode === "browser" && !baseUrl) {
  console.error("Error: --mode=browser requires --base-url=<url> or BASE_URL env var.");
  process.exit(2);
}
if (mode === "db" && !dbUrl) {
  console.error("Error: --mode=db requires TEST_MYSQL_URL or DATABASE_URL env var.");
  process.exit(2);
}

if (runContract) {
  results.push(
    await runCommand("contract", process.execPath, [
      "--import",
      "./scripts/register-test-path-loader.mjs",
      "--test",
      "tests/e2e/parent-seven-courses/tier1-feature-coverage.test.mjs",
      "tests/e2e/parent-seven-courses/tier2-boundary-and-corners.test.mjs",
      "tests/e2e/parent-seven-courses/tier3-cross-feature-combinations.test.mjs",
    ])
  );
} else if (runDb) {
  results.push(
    await runCommand("db", process.execPath, [
      "--import",
      "./scripts/register-test-path-loader.mjs",
      "--test",
      "--test-name-pattern=T3-SQL-R3",
      "tests/e2e/parent-seven-courses/tier3-cross-feature-combinations.test.mjs",
    ])
  );
}

if (runLive) {
  results.push(
    await runCommand("live", process.execPath, [
      "--test",
      "tests/e2e/parent-seven-courses/tier4-api-journeys.test.mjs",
    ])
  );
}

if (runBrowser) {
  const pwBin = path.join(
    REPO_ROOT,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "playwright.cmd" : "playwright"
  );
  results.push(
    await runCommand("browser", pwBin, [
      "test",
      "--config=tests/e2e/parent-seven-courses/playwright.e2e.config.ts",
    ])
  );
}

console.log("\n=== E2E Suite Summary ===");
for (const r of results) {
  console.log(`- ${r.label}: exit ${r.code}`);
}
const failed = results.filter((r) => r.code !== 0);
process.exit(failed.length ? 1 : 0);
