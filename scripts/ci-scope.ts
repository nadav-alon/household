// Decides which workspaces' CI jobs a change has to run. Reads changed paths, one per line, on
// stdin and prints `<job>=true|false` lines for $GITHUB_OUTPUT.
import { fileURLToPath } from "node:url";

export const JOBS = ["platform", "ui", "catalogue", "recipes", "nutrition"] as const;
export type Job = (typeof JOBS)[number];

const FOLDERS: Record<Job, string> = {
  platform: "platform/",
  ui: "ui/",
  catalogue: "apps/catalogue/",
  recipes: "apps/recipes/",
  nutrition: "apps/nutrition/",
};

const APPS: Job[] = ["catalogue", "recipes", "nutrition"];

// A path outside every workspace folder (lockfile, root scripts, workflows) runs everything. The
// apps build on platform and ui as source, so a change to either also runs every app.
export function jobsFor(paths: string[]): Set<Job> {
  const jobs = new Set<Job>();
  for (const path of paths) {
    const job = JOBS.find((j) => path.startsWith(FOLDERS[j]));
    if (!job) return new Set(JOBS);
    jobs.add(job);
    if (job === "platform" || job === "ui") for (const app of APPS) jobs.add(app);
  }
  return jobs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  const paths = input.split("\n").filter(Boolean);
  const jobs = jobsFor(paths);
  for (const job of JOBS) console.log(`${job}=${jobs.has(job)}`);
}
