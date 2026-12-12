// `npm run ux -- --app <catalogue|recipes|nutrition> [--scenario <name>]`: runs that app's own `ux`
// script, passing every other argument through. The ux and design reviews start apps this way.
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

/** Each app's `--app` name and its workspace package. */
export const APPS = { catalogue: "home-catalogue", recipes: "recipes", nutrition: "nutrition" } as const;
export type AppName = keyof typeof APPS;

/** The app `--app` names and the arguments left for that app's own `ux`. */
export function parseUxArgs(args: readonly string[]): { app: AppName; rest: string[] } {
  const flag = args.indexOf("--app");
  const name = flag === -1 ? undefined : args[flag + 1];
  if (name === undefined || !(name in APPS)) {
    throw new Error(`Usage: npm run ux -- --app <${Object.keys(APPS).join("|")}> [--scenario <name>]`);
  }
  return { app: name as AppName, rest: args.filter((_, i) => i !== flag && i !== flag + 1) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { app, rest } = parseUxArgs(process.argv.slice(2));
  const child = spawn("npm", ["run", "ux", "-w", APPS[app], "--", ...rest], { stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill(signal));
  child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
}
