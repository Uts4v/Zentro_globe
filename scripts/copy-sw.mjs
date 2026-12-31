// scripts/copy-sw.mjs
// Copies the generated PWA service worker artifacts into .output/public/
// if the PWA plugin emitted them elsewhere (older builds wrote to dist/).
import { copyFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const src = "dist";
const dest = ".output/public";

if (!existsSync(dest)) {
  console.warn("copy-sw: .output/public not found — skipping SW copy");
  process.exit(0);
}

const alreadyEmitted = existsSync(join(dest, "service-worker.js"));
if (!existsSync(src)) {
  console.log(
    alreadyEmitted
      ? "copy-sw: service-worker.js already emitted to .output/public"
      : "copy-sw: dist/ not found — skipping SW copy",
  );
  process.exit(0);
}

const copied = [];
for (const file of readdirSync(src)) {
  if (
    /^(service-worker\.js|registerSW\.js|sw\.js(\.gz)?|manifest\.webmanifest|workbox-.*\.js(\.gz)?)$/.test(
      file,
    )
  ) {
    if (file === "service-worker.js" && alreadyEmitted) continue;
    copyFileSync(join(src, file), join(dest, file));
    copied.push(file);
  }
}

console.log("copy-sw:", copied.join(", ") || "nothing to copy");
