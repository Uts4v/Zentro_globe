import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const backendDir = path.join(rootDir, "backend");
const schemaFile = path.join(backendDir, "openapi.yaml");
const isWin = process.platform === "win32";
const venvPythonWin = path.join(backendDir, ".venv", "Scripts", "python.exe");
const venvPythonUnix = path.join(backendDir, ".venv", "bin", "python");

let pythonBin = "python";
if (isWin && fs.existsSync(venvPythonWin)) {
  pythonBin = venvPythonWin;
} else if (!isWin && fs.existsSync(venvPythonUnix)) {
  pythonBin = venvPythonUnix;
}

const checkOnly = process.argv.includes("--check");
const tempDir = checkOnly ? fs.mkdtempSync(path.join(os.tmpdir(), "zentro-openapi-")) : null;
const targetFile = checkOnly ? path.join(tempDir, "openapi.yaml") : schemaFile;
const args = ["manage.py", "spectacular", "--file", targetFile, "--validate"];

try {
  const result = spawnSync(pythonBin, args, { cwd: backendDir, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);

  if (!checkOnly) {
    console.log(`[api-docs] wrote ${path.relative(rootDir, schemaFile)}`);
    process.exit(0);
  }

  if (!fs.existsSync(schemaFile)) {
    console.error("[api-docs] backend/openapi.yaml is missing. Run: npm run docs:api");
    process.exit(1);
  }

  const committed = fs.readFileSync(schemaFile);
  const generated = fs.readFileSync(targetFile);
  if (!committed.equals(generated)) {
    console.error("[api-docs] backend/openapi.yaml is stale. Run: npm run docs:api");
    process.exit(1);
  }

  console.log("[api-docs] backend/openapi.yaml is up to date");
} finally {
  if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
}
