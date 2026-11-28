/**
 * A `demo-` project ID makes the Firebase tooling refuse any call to a real project, so the
 * local kit can never read or write a live Household whatever credentials are on the machine.
 */
export const LOCAL_PROJECT_ID = "demo-data-platform-local";

export const EMULATOR_HOST = "127.0.0.1";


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

/** Match `firebase.json`; the rules suite can run on other ports through the emulator env hosts. */
export const FIRESTORE_EMULATOR_PORT = emulatorPort(8090);
export const AUTH_EMULATOR_PORT = emulatorPort(9099);

/** The environment variables the local kit reads its ports from. */
export const AUTH_PORT_VARIABLE = "DATA_PLATFORM_AUTH_PORT" as const;
export const FIRESTORE_PORT_VARIABLE = "DATA_PLATFORM_FIRESTORE_PORT" as const;
export const HUB_PORT_VARIABLE = "DATA_PLATFORM_HUB_PORT" as const;

type PortVariable =
  | typeof AUTH_PORT_VARIABLE
  | typeof FIRESTORE_PORT_VARIABLE
  | typeof HUB_PORT_VARIABLE;

/** An environment, such as `process.env` or `import.meta.env`. */
export type Environment = Readonly<Record<string, string | undefined>>;

/** The ports the local kit uses; `hub` is set only when {@link HUB_PORT_VARIABLE} is, else firebase-tools picks it. */
export type EmulatorPorts = {
  auth: EmulatorPort;
  firestore: EmulatorPort;
  hub?: EmulatorPort;
};

function portFrom(env: Environment, name: PortVariable): EmulatorPort | undefined {
  const raw = env[name];
  if (raw === undefined || raw === "") return undefined;
  const port = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!isEmulatorPort(port)) {
    throw new Error(`${name} must be a port from 1 to 65535, got ${JSON.stringify(raw)}`);
  }
  return port;
}

/**
 * The Auth, Firestore and hub ports the local kit uses: each from its environment variable
 * ({@link AUTH_PORT_VARIABLE}, {@link FIRESTORE_PORT_VARIABLE}, {@link HUB_PORT_VARIABLE}),
 * else its default. The hub has none: unset, it is left out so firebase-tools picks a free one.
 * A set but malformed variable throws naming it.
 */
export function emulatorPorts(env: Environment): EmulatorPorts {
  const hub = portFrom(env, HUB_PORT_VARIABLE);
  return {
    auth: portFrom(env, AUTH_PORT_VARIABLE) ?? AUTH_EMULATOR_PORT,
    firestore: portFrom(env, FIRESTORE_PORT_VARIABLE) ?? FIRESTORE_EMULATOR_PORT,
    ...(hub === undefined ? {} : { hub }),
  };
}
