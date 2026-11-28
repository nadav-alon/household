/**
 * A `demo-` project ID makes the Firebase tooling refuse any call to a real project, so the
 * local kit can never read or write a live Household whatever credentials are on the machine.
 */
export declare const LOCAL_PROJECT_ID = "demo-data-platform-local";
export declare const EMULATOR_HOST = "127.0.0.1";
declare const emulatorPortBrand: unique symbol;
/** A TCP port from 1 to 65535 an emulator listens on. */
export type EmulatorPort = number & {
    readonly [emulatorPortBrand]: true;
};
/** The guard: an integer from 1 to 65535. */
export declare function isEmulatorPort(value: number): value is EmulatorPort;
/** The constructor: narrows, or throws naming the offending value. */
export declare function emulatorPort(value: number): EmulatorPort;
/** Match `firebase.json`; the rules suite can run on other ports through the emulator env hosts. */
export declare const FIRESTORE_EMULATOR_PORT: EmulatorPort;
export declare const AUTH_EMULATOR_PORT: EmulatorPort;
/** The environment variables the local kit reads its ports from. */
export declare const AUTH_PORT_VARIABLE: "DATA_PLATFORM_AUTH_PORT";
export declare const FIRESTORE_PORT_VARIABLE: "DATA_PLATFORM_FIRESTORE_PORT";
export declare const HUB_PORT_VARIABLE: "DATA_PLATFORM_HUB_PORT";
/** An environment, such as `process.env` or `import.meta.env`. */
export type Environment = Readonly<Record<string, string | undefined>>;
/** The ports the local kit uses; `hub` is set only when {@link HUB_PORT_VARIABLE} is, else firebase-tools picks it. */
export type EmulatorPorts = {
    auth: EmulatorPort;
    firestore: EmulatorPort;
    hub?: EmulatorPort;
};
/**
 * The Auth, Firestore and hub ports the local kit uses: each from its environment variable
 * ({@link AUTH_PORT_VARIABLE}, {@link FIRESTORE_PORT_VARIABLE}, {@link HUB_PORT_VARIABLE}),
 * else its default. The hub has none: unset, it is left out so firebase-tools picks a free one.
 * A set but malformed variable throws naming it.
 */
export declare function emulatorPorts(env: Environment): EmulatorPorts;
export {};
