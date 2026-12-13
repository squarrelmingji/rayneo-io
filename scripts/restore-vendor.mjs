// Restore RayNeo vendor files that are not in git (no license to republish):
// the 7 rayneo-* agent skills and the preview scaffold. Our own files are never overwritten.
// Run from repo root: node scripts/restore-vendor.mjs   (needs global `rapp` = @rayneo/rapp-packs 1.0.0)
import { execSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const run = (cmd) => execSync(cmd, { stdio: "inherit", shell: true });
run("npx -y @rayneo/rapp-skills@1.0.0 install .");

const tmp = mkdtempSync(join(tmpdir(), "rapp-preview-"));
try {
  run(`rapp agent scaffold-preview "${tmp}"`);
  cpSync(join(tmp, "preview"), "preview", { recursive: true, force: false, errorOnExist: false });
  for (const demo of ["glasses-demo.ts", "phone-demo.ts"]) rmSync(join("preview/feature/src/scenes", demo), { force: true });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
console.log("vendor files restored; next: cd preview && npm install; cd ../glance_timer && npm install");
