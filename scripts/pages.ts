// Assembles the one GitHub Pages artifact, dist/: the root page at /household/ and each app
// under its own path. A repo has a single Pages deployment, so the apps ship together.
import { cpSync, existsSync, rmSync } from "node:fs";

const APPS: Record<string, string> = {
  catalogue: "apps/catalogue/dist",
  recipes: "apps/recipes/dist",
  nutrition: "apps/nutrition/dist",
};

rmSync("dist", { recursive: true, force: true });
cpSync("site", "dist", { recursive: true });
for (const [path, built] of Object.entries(APPS)) {
  if (!existsSync(`${built}/index.html`)) throw new Error(`${built} has no index.html: build the app first`);
  cpSync(built, `dist/${path}`, { recursive: true });
}
