import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { deleteApp, FirebaseError, initializeApp, type FirebaseApp, type FirebaseOptions } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { createHouseholdServer } from "../../src/mcp/server.ts";
import { seedAuthUsers } from "../../src/local/auth-users.ts";
import { withEmulatorWriter } from "../../src/local/admin-writer.ts";
import { SCENARIOS, seedScenario, type ScenarioName } from "../../src/local/scenarios.ts";

const projectId = process.env.GCLOUD_PROJECT;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;

/** Wipes the test project's Auth accounts and Firestore documents, then seeds `name`'s users and fixtures. */
export async function seedLocalHousehold(name: ScenarioName): Promise<void> {
  if (!projectId || !authHost || !firestoreHost) {
    throw new Error("run this suite through `npm run test:rules`");
  }
  await fetch(`http://${authHost}/emulator/v1/projects/${projectId}/accounts`, {
    method: "DELETE",
  });
  await fetch(
    `http://${firestoreHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  await seedAuthUsers(SCENARIOS[name].users, { projectId, host: authHost });
  await withEmulatorWriter((writer) => seedScenario(writer, name), {
    projectId,
    host: firestoreHost,
  });
}

/** What the Auth emulator accepts as a Google id token for `email`. */
export function fakeGoogleIdToken(email: string): string {
  return JSON.stringify({
    sub: `google-${email}`,
    email,
    email_verified: true,
  });
}

/** A Firebase app for `webConfig` under a fresh name, wired to the Auth and Firestore emulators. */
export function emulatorApp(webConfig: FirebaseOptions): FirebaseApp {
  const app = initializeApp(webConfig, `mcp-test-${Date.now()}-${Math.random()}`);
  const [host, port] = (firestoreHost ?? "").split(":");
  connectAuthEmulator(getAuth(app), `http://${authHost}`, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(getFirestore(app), host ?? "", Number(port));
  return app;
}

/** How many times `signedInClient` signs in before giving up on the emulator reporting the account gone. */
const SIGN_IN_ATTEMPTS = 3;

/** The uids the scenarios seed for `email`: the Member docs that belong to it. */
function seededUids(email: string): string[] {
  return Object.values(SCENARIOS).flatMap(({ users }) =>
    users.filter((user) => user.email === email).map((user) => user.uid),
  );
}

/**
 * A Firestore client of the test project, signed in with a fake Google id token for `email`.
 * The Auth emulator is suspected of now and then answering the lookup right after a sign-in
 * with USER_NOT_FOUND, which the Auth SDK surfaces as `auth/user-token-expired`; the sign-in is
 * then repeated on a fresh app. A repeated sign-in that lands on a uid no scenario seeds for
 * `email` is thrown, since no `members/{uid}` doc belongs to it. Any other failure is thrown as is.
 *
 * TODO[#525]: find the cause of the missing account; this retry only masks it.
 */
export async function signedInClient(
  email: string,
  signIn: (app: FirebaseApp, idToken: string) => Promise<{ user: { uid: string } }> = (
    app,
    idToken,
  ) => signInWithCredential(getAuth(app), GoogleAuthProvider.credential(idToken)),
): Promise<{ db: Firestore; close: () => Promise<void> }> {
  for (let attempt = 1; ; attempt++) {
    const app = emulatorApp({ projectId, apiKey: "fake" });
    try {
      const { user } = await signIn(app, fakeGoogleIdToken(email));
      if (attempt > 1 && !seededUids(email).includes(user.uid)) {
        throw new Error(
          `signing in as ${email} again minted uid ${user.uid}, which no scenario seeds: the seeded account was lost`,
        );
      }
    } catch (error) {
      await deleteApp(app);
      const accountGone = error instanceof FirebaseError && error.code === "auth/user-token-expired";
      if (!accountGone || attempt >= SIGN_IN_ATTEMPTS) throw error;
      console.warn(`signedInClient: ${email} sign-in attempt ${attempt} hit auth/user-token-expired; retrying`);
      continue;
    }
    return { db: getFirestore(app), close: () => deleteApp(app) };
  }
}

/** An MCP client connected over a linked in-memory pair to a household server over `db`; `close` tears both down. */
export async function connectedMcpClient(
  db: Firestore,
): Promise<{ client: Client; close: () => Promise<void> }> {
  const server = createHouseholdServer(db);
  const client = new Client({ name: "test", version: "0" });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  return {
    client,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}

/** Calls `tool` through an MCP client on a server over `db`; returns the raw result. */
export async function callMcpTool(db: Firestore, tool: string, args?: Record<string, unknown>) {
  const { client, close } = await connectedMcpClient(db);
  try {
    return await client.callTool({ name: tool, arguments: args });
  } finally {
    await close();
  }
}
