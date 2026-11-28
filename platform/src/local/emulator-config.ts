/**
 * A `demo-` project ID makes the Firebase tooling refuse any call to a real project, so the
 * local kit can never read or write a live Household whatever credentials are on the machine.
 */
export const LOCAL_PROJECT_ID = "demo-data-platform-local";

export const EMULATOR_HOST = "127.0.0.1";

/** Matches `firebase.json`; the rules suite can run on other ports through the emulator env hosts. */
export const FIRESTORE_EMULATOR_PORT = 8090;
export const AUTH_EMULATOR_PORT = 9099;

/** The Emulator Hub's default port, as `firebase emulators:start` uses it. */
export const HUB_EMULATOR_PORT = 4400;

declare const emulatorPortBrand: unique symbol;

/** A TCP port from 1 to 65535 an emulator listens on. */
export type EmulatorPort = number & { readonly [emulatorPortBrand]: true };

/** The guard: an integer from 1 to 65535. */
export function isEmulatorPort(value: number): value is EmulatorPort {
  return Number.isInteger(value) && value >= 1 && value <= 65535;
}

/** The constructor: narrows, or throws naming the offending value. */
export function emulatorPort(value: number): EmulatorPort {
  if (!isEmulatorPort(value)) throw new Error(`Not an EmulatorPort: ${JSON.stringify(value)}`);
  return value;
}

export const AUTH_PORT_VARIABLE = "DATA_PLATFORM_AUTH_PORT";
export const FIRESTORE_PORT_VARIABLE = "DATA_PLATFORM_FIRESTORE_PORT";
export const HUB_PORT_VARIABLE = "DATA_PLATFORM_HUB_PORT";

export type EmulatorPorts = {
  auth: EmulatorPort;
  firestore: EmulatorPort;
  hub: EmulatorPort;
};

function portFrom(env: Readonly<Record<string, string | undefined>>, name: string, fallback: number): EmulatorPort {
  const raw = env[name];
  if (raw === undefined || raw === "") return emulatorPort(fallback);
  const port = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!isEmulatorPort(port)) throw new Error(`${name} must be a port from 1 to 65535, got ${JSON.stringify(raw)}`);
  return port;
}

/**
 * The Auth, Firestore and hub ports the local kit uses: each from its environment variable
 * ({@link AUTH_PORT_VARIABLE}, {@link FIRESTORE_PORT_VARIABLE}, {@link HUB_PORT_VARIABLE}),
 * else today's default. A set but malformed variable throws naming it.
 */
export function emulatorPorts(env: Readonly<Record<string, string | undefined>>): EmulatorPorts {
  return {
    auth: portFrom(env, AUTH_PORT_VARIABLE, AUTH_EMULATOR_PORT),
    firestore: portFrom(env, FIRESTORE_PORT_VARIABLE, FIRESTORE_EMULATOR_PORT),
    hub: portFrom(env, HUB_PORT_VARIABLE, HUB_EMULATOR_PORT),
  };
}
