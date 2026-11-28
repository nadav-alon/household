import { test } from "node:test";
import assert from "node:assert/strict";
import { emulatorPorts } from "./emulator-config.ts";
import { emulatorConfig, launchLocal, parseScenario } from "./launch.ts";

test("the emulator config loads the given rules into Firestore and runs Auth beside it", () => {
  const config = emulatorConfig(emulatorPorts({}), "/x/firestore.rules");
  assert.equal(config.firestore.rules, "/x/firestore.rules");
  assert.ok(config.emulators.auth.port);
  assert.ok(config.emulators.firestore.port);
});

test("no scenario argument selects empty; a name selects that scenario", () => {
  assert.equal(parseScenario([]), "empty");
  assert.equal(parseScenario(["owner-with-items"]), "owner-with-items");
});

test("an unknown scenario fails listing the known ones, before any emulator starts", async () => {
  await assert.rejects(launchLocal(["nope"]), /known scenarios: empty, owner-with-items, invited-member/);
});

test("with no environment Auth and Firestore keep their ports and the hub is left to firebase-tools", () => {
  const { emulators } = emulatorConfig(emulatorPorts({}));
  assert.equal(emulators.auth.port, 9099);
  assert.equal(emulators.firestore.port, 8090);
  assert.equal("hub" in emulators, false);
});

test("the port variables move Auth, Firestore and the hub", () => {
  const ports = emulatorPorts({
    DATA_PLATFORM_AUTH_PORT: "9299",
    DATA_PLATFORM_FIRESTORE_PORT: "8290",
    DATA_PLATFORM_HUB_PORT: "4600",
  });
  const { emulators } = emulatorConfig(ports);
  assert.equal(emulators.auth.port, 9299);
  assert.equal(emulators.firestore.port, 8290);
  assert.equal(emulators.hub?.port, 4600);
});

test("a malformed port variable throws naming it", () => {
  assert.throws(() => emulatorPorts({ DATA_PLATFORM_AUTH_PORT: "abc" }), /DATA_PLATFORM_AUTH_PORT/);
  assert.throws(() => emulatorPorts({ DATA_PLATFORM_HUB_PORT: "70000" }), /DATA_PLATFORM_HUB_PORT/);
});
