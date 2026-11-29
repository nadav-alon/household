import { test } from "node:test";
import assert from "node:assert/strict";
import { FirebaseError } from "firebase/app";
import { signedInClient } from "./mcp-client.ts";

const accountGone = () => new FirebaseError("auth/user-token-expired", "Firebase: Error (auth/user-token-expired).");

test("signedInClient signs in again when the emulator reports the account gone", async () => {
  let attempts = 0;
  const { close } = await signedInClient("owner@example.com", async () => {
    if (++attempts === 1) throw accountGone();
    return { user: { uid: "local-owner" } };
  });
  await close();
  assert.equal(attempts, 2);
});

test("signedInClient gives up when every sign-in reports the account gone", async () => {
  let attempts = 0;
  await assert.rejects(
    signedInClient("owner@example.com", async () => {
      attempts++;
      throw accountGone();
    }),
    { code: "auth/user-token-expired" },
  );
  assert.equal(attempts, 3);
});

test("signedInClient throws any other sign-in failure at once", async () => {
  let attempts = 0;
  await assert.rejects(
    signedInClient("owner@example.com", async () => {
      attempts++;
      throw new FirebaseError("auth/network-request-failed", "down");
    }),
    { code: "auth/network-request-failed" },
  );
  assert.equal(attempts, 1);
});

test("signedInClient throws when the repeated sign-in lands on a uid no scenario seeds", async () => {
  let attempts = 0;
  await assert.rejects(
    signedInClient("owner@example.com", async () => {
      if (++attempts === 1) throw accountGone();
      return { user: { uid: "freshly-minted" } };
    }),
    /no scenario seeds/,
  );
  assert.equal(attempts, 2);
});
