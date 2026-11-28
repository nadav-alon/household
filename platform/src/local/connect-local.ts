import type { FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { EMULATOR_HOST, LOCAL_PROJECT_ID, emulatorPorts, type Environment } from "./emulator-config.ts";
import { emulatorHost, splitEmulatorHost } from "./emulator-host.ts";

/**
 * Points a Firebase web app's Auth and Firestore at the local emulators the `data-platform-local`
 * bin starts. Call it once, right after `initializeApp` and before the app's first Auth or
 * Firestore call: Firebase refuses to re-point an instance that has already been used. Throws
 * unless the app was initialized with {@link LOCAL_PROJECT_ID}: the emulators namespace data per
 * project and the bin seeds only that one. `authHost` and `firestoreHost` (`host:port` each; a malformed one throws)
 * override the default ports for emulators running on others, such as the
 * `FIREBASE_AUTH_EMULATOR_HOST` and `FIRESTORE_EMULATOR_HOST` that `firebase emulators:exec` sets.
 * Without them the ports come from `env` (the bin's `DATA_PLATFORM_AUTH_PORT` and
 * `DATA_PLATFORM_FIRESTORE_PORT`), which defaults to `process.env` where there is one; a bundler
 * app with no `process` passes its own, such as `import.meta.env`. Unset, the default ports apply.
 */
export function connectLocal(
  app: FirebaseApp,
  {
    env = globalThis.process?.env ?? {},
    authHost,
    firestoreHost,
  }: {
    env?: Environment;
    authHost?: string;
    firestoreHost?: string;
  } = {},
): void {
  if (app.options.projectId !== LOCAL_PROJECT_ID) {
    throw new Error(
      `connectLocal needs an app initialized with projectId ${JSON.stringify(LOCAL_PROJECT_ID)}, got ${JSON.stringify(app.options.projectId)}`,
    );
  }
  const ports = authHost === undefined || firestoreHost === undefined ? emulatorPorts(env) : undefined;
  const auth = emulatorHost(authHost ?? `${EMULATOR_HOST}:${ports?.auth}`);
  const firestore = splitEmulatorHost(emulatorHost(firestoreHost ?? `${EMULATOR_HOST}:${ports?.firestore}`));
  connectAuthEmulator(getAuth(app), `http://${auth}`, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(getFirestore(app), firestore.host, firestore.port);
}
