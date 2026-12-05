import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore: installation bootstrap runs without TypeScript compilation.
import { checkHost } from "../scripts/preflight.mjs";

test("installation preflight accepts the current OpenCode V2 and rejects older, V1 and missing hosts", () => {
  const check = (version: string) => checkHost({ platform: "darwin", arch: "arm64", run: () => ({ status: 0, stdout: version }) });
  for (const version of ["2.4.5", "opencode v2.4.5", "v2.4.6", "2.5.0", "2.4.6-beta.1"]) assert.equal(check(version).version, version);
  for (const version of ["1.9.0", "2.0.18", "2.2.6", "2.4.2", "2.4.3", "2.4.4", "3.0.0", "unexpected output"]) assert.throws(() => check(version), /requires the current OpenCode V2 \(2\.4\.5 or newer/);
  assert.throws(() => checkHost({ platform: "win32", arch: "x64" }), /Unsupported platform/);
  assert.throws(() => checkHost({ platform: "linux", arch: "arm", run: () => ({}) }), /Unsupported platform/);
  assert.throws(() => checkHost({ run: () => ({ status: null, error: new Error("ENOENT") }) }), /not available on PATH/);
});

test("Desktop-only installs do not require a separate CLI on PATH", () => {
  const calls: string[] = [];
  const result = checkHost({ platform: "darwin", arch: "arm64", candidates: ["missing", "old", "/desktop/opencode-cli"], run: (command: string) => {
    calls.push(command);
    if (command === "missing") return { status: null, error: new Error("ENOENT") };
    return { status: 0, stdout: command === "old" ? "opencode v2.4.4" : "opencode v2.4.5" };
  } });
  assert.equal(result.command, "/desktop/opencode-cli");
  assert.deepEqual(calls, ["missing", "old", "/desktop/opencode-cli"]);
});
