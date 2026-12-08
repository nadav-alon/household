import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { connect } from "node:net";
import { withEmulatorWriter } from "./admin-writer.js";
import { seedAuthUsers } from "./auth-users.js";
import { EMULATOR_HOST, LOCAL_PROJECT_ID, emulatorPorts } from "./emulator-config.js";
import { knownScenarios, scenarioName, seedScenario } from "./scenarios.js";
/**
 * firebase-tools' own entry point, resolved from the app's install: the bin may run outside an
 * npm script, where `firebase` is not on the PATH.
 */
const FIREBASE_CLI = createRequire(import.meta.url).resolve("firebase-tools/lib/bin/firebase.js");
/** The platform's own `firestore.rules`, two levels above `src/local/` and `dist/local/` alike. */
const RULES_PATH = fileURLToPath(new URL("../../firestore.rules", import.meta.url));
/** The `firebase.json` the launcher hands the emulator suite: Auth and Firestore (and the hub when its port is set), with the platform's rules. */
export function emulatorConfig(ports, rulesPath = RULES_PATH) {
    return {
        firestore: { rules: rulesPath },
        emulators: {
            auth: { host: EMULATOR_HOST, port: ports.auth },
            firestore: { host: EMULATOR_HOST, port: ports.firestore },
            ...(ports.hub === undefined ? {} : { hub: { host: EMULATOR_HOST, port: ports.hub } }),
            ui: { enabled: false },
        },
    };
}
/** The scenario named by the bin's arguments: `empty` when there are none. */
export function parseScenario(args) {
    const [name = "empty", ...extra] = args;
    if (extra.length > 0) {
        throw new Error(`Usage: data-platform-local [scenario]; known scenarios: ${knownScenarios()}`);
    }
    return scenarioName(name);
}
function waitForPort(port, timeoutMs = 60_000) {
    const deadline = Date.now() + timeoutMs;
    return new Promise((resolve, reject) => {
        const attempt = () => {
            const socket = connect(port, EMULATOR_HOST);
            socket.once("connect", () => {
                socket.destroy();
                resolve();
            });
            socket.once("error", () => {
                socket.destroy();
                if (Date.now() > deadline)
                    reject(new Error(`Emulator on port ${port} never came up`));
                else
                    setTimeout(attempt, 250);
            });
        };
        attempt();
    });
}
/**
 * Starts the Auth and Firestore emulators (ports from `env`, see {@link emulatorPorts}) with the
 * platform's rules, seeds the named scenario,
 * and keeps running until the emulators exit or the process is interrupted. The scenario is
 * checked before anything starts, so an unknown name never boots an emulator.
 */
export async function launchLocal(args, env = process.env) {
    const name = parseScenario(args);
    const ports = emulatorPorts(env);
    const configDir = mkdtempSync(join(tmpdir(), "data-platform-local-"));
    const configPath = join(configDir, "firebase.json");
    writeFileSync(configPath, JSON.stringify(emulatorConfig(ports)));
    const emulators = spawn(process.execPath, [
        FIREBASE_CLI, "emulators:start", "--only", "auth,firestore", "--project", LOCAL_PROJECT_ID, "--config", configPath
    ], { stdio: "inherit" });
    const exited = new Promise((resolve) => {
        emulators.once("error", (error) => {
            console.error(error.message);
            resolve(1);
        });
        emulators.once("exit", (code) => resolve(code ?? 1));
    });
    for (const signal of ["SIGINT", "SIGTERM"]) {
        process.once(signal, () => emulators.kill(signal));
    }
    try {
        await Promise.race([
            Promise.all([waitForPort(ports.firestore), waitForPort(ports.auth)]),
            exited.then((code) => {
                throw new Error(`firebase emulators exited with code ${code} before they were ready`);
            }),
        ]);
        const { users } = await withEmulatorWriter((writer) => seedScenario(writer, name), { host: `${EMULATOR_HOST}:${ports.firestore}` });
        await seedAuthUsers(users, { host: `${EMULATOR_HOST}:${ports.auth}` });
        console.log(`\nSeeded scenario "${name}" into ${LOCAL_PROJECT_ID}.`);
        for (const { email, role } of users) {
            console.log(`Sign in with Google as ${email} to be the ${role}.`);
        }
        process.exitCode = await exited;
    }
    catch (error) {
        emulators.kill("SIGTERM");
        await exited;
        throw error;
    }
    finally {
        rmSync(configDir, { recursive: true, force: true });
    }
}
