// Decides which workspaces' CI jobs a change has to run. Reads changed paths, one per line, on
// stdin (or `--all`, with no paths, for everything) and prints `<job>=true|false` lines for $GITHUB_OUTPUT.
import { fileURLToPath } from "node:url";

export const JOBS = ["platform", "ui", "catalogue", "recipes", "nutrition", "pages"] as const;
export type Job = (typeof JOBS)[number];

const FOLDERS: Record<Exclude<Job, "pages">, string> = {
  platform: "platform/",
  ui: "ui/",
  catalogue: "apps/catalogue/",
  recipes: "apps/recipes/",
  nutrition: "apps/nutrition/",
};

const APPS: Job[] = ["catalogue", "recipes", "nutrition"];

// A path outside every workspace folder (lockfile, root scripts, workflows) runs everything, the
// `pages` job (the assembly of scripts/pages.ts) included, which no workspace change runs. The
// apps build on platform and ui as source, so a change to either also runs every app.
export function jobsFor(paths: string[]): Set<Job> {
  const jobs = new Set<Job>();
  for (const path of paths) {
    const job = (Object.keys(FOLDERS) as (keyof typeof FOLDERS)[]).find((j) => path.startsWith(FOLDERS[j]));
    if (!job) return new Set(JOBS);
    jobs.add(job);
    if (job === "platform" || job === "ui") for (const app of APPS) jobs.add(app);
  }
  return jobs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let jobs: Set<Job>;
  if (process.argv.includes("--all")) jobs = new Set(JOBS);
  else {
    let input = "";
    for await (const chunk of process.stdin) input += chunk;
    jobs = jobsFor(input.split("\n").filter(Boolean));
  }
  for (const job of JOBS) console.log(`${job}=${jobs.has(job)}`);
}
