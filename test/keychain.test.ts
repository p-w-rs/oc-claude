import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { childEnvironment, keychainItem, moveLoginOutOfKeychain, runtimePath, SECURITY_STAND_IN } from "../src/runtime.js";

const scratch = () => mkdtempSync(join(tmpdir(), "open-claude-keychain-"));

test("the bundled runtime gets a security stand-in first on its PATH; every keychain call fails", () => {
  const directory = scratch();
  try {
    const env = childEnvironment(join(directory, "config"));
    const bin = join(directory, "bin");
    assert.equal(env.PATH!.split(":")[0], bin);
    assert.equal(readFileSync(join(bin, "security"), "utf8"), SECURITY_STAND_IN);
    assert.equal(statSync(join(bin, "security")).mode & 0o777, 0o755);
    const run = (args: string[], input?: string) => spawnSync(join(bin, "security"), args, { input, encoding: "utf8" }).status;
    assert.equal(run(["find-generic-password", "-a", "me", "-w", "-s", "x"]), 44, "lookups: not found");
    assert.equal(run(["delete-generic-password", "-a", "me", "-s", "x"]), 44, "deletes: nothing to delete");
    assert.equal(run(["-i"], "add-generic-password -U -a me -s x -X 7b7d\n"), 1, "writes fail, so Claude Code uses its file");
    assert.equal(run(["add-generic-password", "-U", "-a", "me", "-s", "x", "-X", "7b7d"]), 1);
    assert.equal(run(["show-keychain-info"]), 1);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("the real bundled Claude Code reads its sign-in from .credentials.json and creates no keychain item", { skip: (() => { try { runtimePath(); return false; } catch { return "bundled runtime not installed"; } })() }, () => {
  const directory = scratch();
  try {
    const config = join(directory, "config");
    const env = childEnvironment(config);
    const status = () => JSON.parse(spawnSync(runtimePath(), ["auth", "status", "--json"], { cwd: config, env, encoding: "utf8", timeout: 30_000 }).stdout) as { loggedIn: boolean };
    assert.equal(status().loggedIn, false);
    writeFileSync(join(config, ".credentials.json"), JSON.stringify({ claudeAiOauth: { accessToken: "sk-ant-oat01-offline-fake", refreshToken: "sk-ant-ort01-offline-fake", expiresAt: Date.now() + 3_600_000, scopes: ["user:inference"], subscriptionType: "pro" } }), { mode: 0o600 });
    assert.equal(status().loggedIn, true);
    if (process.platform === "darwin") {
      const item = keychainItem(config);
      assert.notEqual(spawnSync("/usr/bin/security", ["find-generic-password", "-a", item.account, "-s", item.service], { stdio: "ignore" }).status, 0, "nothing went into the keychain");
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("a sign-in an older version left in the keychain moves into .credentials.json once, then the item is deleted", () => {
  const directory = scratch();
  try {
    const log = join(directory, "calls.log");
    const fake = join(directory, "security");
    const secret = JSON.stringify({ claudeAiOauth: { accessToken: "sk-ant-oat01-moved", refreshToken: "sk-ant-ort01-moved" } });
    const config = join(directory, "config");
    const { service, account } = keychainItem(config);
    // A stand-in for /usr/bin/security that holds one item.
    writeFileSync(fake, `#!/bin/sh
echo "$*" >> '${log}'
case "$*" in
  "find-generic-password -a ${account} -s ${service} -w") printf '%s\\n' '${secret}' ;;
  "delete-generic-password -a ${account} -s ${service}") exit 0 ;;
  *) exit 44 ;;
esac
`);
    chmodSync(fake, 0o755);
    assert.equal(moveLoginOutOfKeychain(config, fake, "linux"), "none", "only on macOS");
    assert.equal(moveLoginOutOfKeychain(config, fake, "darwin"), "moved");
    const file = join(config, ".credentials.json");
    assert.equal(readFileSync(file, "utf8"), secret);
    assert.equal(statSync(file).mode & 0o777, 0o600);
    assert.deepEqual(readFileSync(log, "utf8").trim().split("\n"), [`find-generic-password -a ${account} -s ${service} -w`, `delete-generic-password -a ${account} -s ${service}`]);
    assert.equal(moveLoginOutOfKeychain(config, fake, "darwin"), "none", "once per folder");
    // A folder that already has its file is left alone; an unreadable value is never written or deleted.
    const other = join(directory, "other");
    writeFileSync(join(directory, "garbage"), "");
    writeFileSync(fake, `#!/bin/sh\necho "$*" >> '${log}'\ncase "$1" in find-generic-password) echo not-json ;; *) exit 0 ;; esac\n`);
    rmSync(log);
    assert.equal(moveLoginOutOfKeychain(other, fake, "darwin"), "failed");
    assert.equal(existsSync(join(other, ".credentials.json")), false);
    assert.deepEqual(readFileSync(log, "utf8").trim().split("\n").map(line => line.split(" ")[0]), ["find-generic-password"], "nothing deleted");
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
