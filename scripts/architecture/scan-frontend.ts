#!/usr/bin/env node
/**
 * scan-frontend.ts — Zentro frontend scanner (PROPOSAL, read-only, zero-install).
 *
 * Emits frontend nodes+edges for docs/architecture/graph/zentro-graph.json.
 * Source scan: no packages or network. --dry-run is the default;
 * --write persists a fact snapshot under scripts/architecture/facts/.
 *
 * Design intent (matches docs/architecture/viewer/interactive.md):
 *   - route files under src/router/routes -> node `route:<file>`
 *   - feature dirs under src/features     -> node `feature:<name>`
 *   - imports of feature modules          -> edge `uses` feature<-route
 *   - shared and feature components       -> node `component:<file>`
 *   - feature api modules                 -> node `api:<file>`
 *
 * Run:  node scripts/architecture/scan-frontend.ts [--dry-run|--write]
 * Output contract: see scripts/architecture/README.md.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

const ROOT = join(import.meta.dirname ?? ".", "..", "..");
const SRC = join(ROOT, "src");
const DRY = !process.argv.includes("--write");

function walk(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.(tsx?|ts)$/.test(e)) acc.push(p);
  }
  return acc;
}

const importedFrom = /from\s+["']([^"']+)["']/g;
const routePrefix = "src/router/routes/";
const files = walk(SRC).filter((file) => !file.endsWith("routeTree.gen.ts"));
const projectPath = (file: string) => relative(ROOT, file).split(sep).join("/");

const nodes: { id: string; type: string; label: string; filePath: string }[] = [];
const edges: { source: string; target: string; type: "uses"; evidences: string[] }[] = [];
const byId = new Set<string>();

const addNode = (id: string, type: string, label: string, filePath: string) => {
  if (byId.has(id)) return;
  byId.add(id);
  nodes.push({ id, type, label, filePath });
};

for (const f of files) {
  const rel = projectPath(f);
  if (rel.startsWith(routePrefix)) addNode(`route:${rel}`, "route", rel.slice(routePrefix.length), rel);
  const feature = rel.match(/^src\/features\/([^/]+)\//)?.[1];
  if (feature) {
    addNode(`feature:${feature}`, "feature", feature, `src/features/${feature}`);
    addNode(`module:${rel}`, "module", rel.replace("src/", ""), rel);
  }
  if (rel.includes("/components/"))
    addNode(`component:${rel}`, "component", rel.replace("src/", ""), rel);
  if (/^src\/features\/[^/]+\/api\//.test(rel))
    addNode(`api:${rel}`, "api", rel.replace("src/", ""), rel);
}

for (const f of files) {
  const rel = projectPath(f);
  const source = [`route:${rel}`, `api:${rel}`, `module:${rel}`, `component:${rel}`].find((id) =>
    byId.has(id),
  );
  if (!source) continue;
  const targets = new Set<string>();
  for (const [, specifier] of readFileSync(f, "utf8").matchAll(importedFrom)) {
    const spec = specifier.split("?")[0];
    if (!spec.startsWith("@/") && !spec.startsWith(".")) continue;
    const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : join(dirname(f), spec);
    const dest = [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")].find(
      (file) => existsSync(file) && statSync(file).isFile(),
    );
    if (!dest) continue;
    const targetFile = projectPath(dest);
    const feature = targetFile.match(/^src\/features\/([^/]+)\//)?.[1];
    if (feature) targets.add(`feature:${feature}`);
    for (const kind of ["component", "api"]) {
      if (byId.has(`${kind}:${targetFile}`)) targets.add(`${kind}:${targetFile}`);
    }
  }
  for (const target of targets) {
    if (target !== source) edges.push({ source, target, type: "uses", evidences: [rel] });
  }
}

const out = { schema: "zentro-graph/1.0", kind: "frontend", nodes, edges };
if (DRY) {
  console.log(JSON.stringify(out, null, 2));
  console.error(`[dry-run] nodes=${nodes.length} edges=${edges.length} (use --write to persist)`);
} else {
  const dir = join(ROOT, "scripts", "architecture", "facts");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "frontend-facts.json"), JSON.stringify(out, null, 2));
  console.error(`[write] frontend-facts.json (nodes=${nodes.length} edges=${edges.length})`);
}
