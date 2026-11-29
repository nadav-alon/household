import { test } from "node:test";
import assert from "node:assert/strict";
import { FirebaseError } from "firebase/app";
import { signedInClient } from "./mcp-client.ts";

const expired = () => new FirebaseError("auth/user-token-expired", "Firebase: Error (auth/user-token-expired).");

test("signedInClient signs in again when the emulator reports the account gone", async () => {
  let attempts = 0;
  const { close } = await signedInClient("owner@example.com", async () => {
    if (++attempts === 1) throw expired();
  });
  await close();
  assert.equal(attempts, 2);
});

test("signedInClient gives up when every sign-in reports the account gone", async () => {
  let attempts = 0;
  await assert.rejects(
    signedInClient("owner@example.com", async () => {
      attempts++;
      throw expired();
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
