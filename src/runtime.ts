import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { dirname, join } from "node:path";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { spawnSupervised, stopChild } from "./process.js";

export function runtimePath(): string {
  const suffix = process.platform === "win32" ? "claude.exe" : "claude";
  const platform = `${process.platform}-${process.arch}`;
  try {
    return createRequire(import.meta.url).resolve(`@anthropic-ai/claude-agent-sdk-${platform}/${suffix}`);
  } catch {
    throw new Error(`Bundled Claude Code missing for ${platform}. Run pixi run deps (optional dependencies must be enabled).`);
  }
}

export function configDirectory(): string {
  return join(process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "open-claude", "claude");
}

/**
 * Stands in for macOS's `security` tool on the bundled runtime's PATH (and nowhere else). Claude Code keeps its
 * sign-in in the macOS keychain when it can, and otherwise in `.credentials.json` (mode 0600) in its config folder;
 * with every keychain call failing, it uses that file, the same on macOS and Linux. "Not found" (44) for lookups and
 * deletes, a plain failure for writes, so Claude Code falls back to the file instead of retrying.
 */
export const SECURITY_STAND_IN = `#!/bin/sh
# open-claude: stands in for macOS's security tool for the bundled Claude Code only, so it keeps its sign-in in
# .credentials.json (mode 0600) in open-claude's own data folder instead of the macOS keychain, as on Linux.
case "$1" in
  -i) cat >/dev/null; exit 1 ;;
  find-generic-password|find-internet-password|delete-generic-password|delete-internet-password) exit 44 ;;
  *) exit 1 ;;
esac
`;

/** Writes the stand-in next to the config folder (`<data>/open-claude/bin`) and returns its folder. */
export function standInDirectory(configDir: string): string {
  const directory = join(dirname(configDir), "bin");
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = join(directory, "security");
  let current: string | undefined;
  try { current = readFileSync(file, "utf8"); } catch {}
  if (current !== SECURITY_STAND_IN) {
    const temporary = `${file}.${process.pid}.tmp`;
    writeFileSync(temporary, SECURITY_STAND_IN, { mode: 0o755 });
    renameSync(temporary, file);
  }
  return directory;
}

/** The keychain item Claude Code uses for a config folder: its own naming rule (service hash, account = user). */
export function keychainItem(configDir: string, user = process.env.USER || userInfo().username): { service: string; account: string } {
  const hash = createHash("sha256").update(configDir.normalize("NFC")).digest("hex").slice(0, 8);
  return { service: `Claude Code-credentials-${hash}`, account: /^[a-zA-Z0-9._-]+$/.test(user) ? user : "claude-code-user" };
}

const keychainChecked = new Set<string>();

/**
 * Moves a sign-in that an older open-claude left in the macOS keychain into `.credentials.json` (0600), then deletes
 * that keychain item. Once per folder and process; the value is never printed. Only the item named for this folder is
 * touched; anything else in the keychain is left alone.
 */
export function moveLoginOutOfKeychain(configDir: string, security = "/usr/bin/security", platform: NodeJS.Platform = process.platform): "moved" | "none" | "failed" {
  if (platform !== "darwin" || keychainChecked.has(configDir)) return "none";
  keychainChecked.add(configDir);
  const file = join(configDir, ".credentials.json");
  if (existsSync(file) || !existsSync(security)) return "none";
  const { service, account } = keychainItem(configDir);
  const found = spawnSync(security, ["find-generic-password", "-a", account, "-s", service, "-w"], { encoding: "utf8", timeout: 10_000, stdio: ["ignore", "pipe", "ignore"] });
  if (found.status !== 0 || !found.stdout) return "none";
  let text = found.stdout.trim();
  // security prints a value it considers binary as hex.
  if (!text.startsWith("{") && /^(?:[0-9a-f]{2})+$/i.test(text)) text = Buffer.from(text, "hex").toString("utf8");
  try { JSON.parse(text); } catch { return "failed"; }
  const temporary = `${file}.${process.pid}.tmp`;
  try {
    mkdirSync(configDir, { recursive: true, mode: 0o700 });
    writeFileSync(temporary, text, { mode: 0o600, flag: "wx" });
    renameSync(temporary, file);
  } catch {
    rmSync(temporary, { force: true });
    return "failed";
  }
  spawnSync(security, ["delete-generic-password", "-a", account, "-s", service], { stdio: "ignore", timeout: 10_000 });
  return "moved";
}

// Deliberately do not inherit API keys, SDK flags, NODE_OPTIONS, or Claude's
// project settings. Login and inference use the SAME isolated credential store:
// a file in that folder, never the macOS keychain.
export function childEnvironment(configDir = configDirectory()): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const name of ["PATH", "HOME", "USER", "LOGNAME", "TMPDIR", "TMP", "TEMP", "LANG", "TERM", "TZ",
    "HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "https_proxy", "http_proxy", "no_proxy", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE"]) {
    if (process.env[name] !== undefined) env[name] = process.env[name];
  }
  mkdirSync(configDir, { recursive: true, mode: 0o700 });
  moveLoginOutOfKeychain(configDir);
  env.PATH = [standInDirectory(configDir), env.PATH].filter(Boolean).join(":");
  return {
    ...env,
    CLAUDE_CONFIG_DIR: configDir,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    DISABLE_AUTOUPDATER: "1",
    CLAUDE_CODE_SAFE_MODE: "1",
  };
}

export function runtimeArguments(model: string): string[] {
  return [
    "--print", "--output-format", "json", "--model", model,
    "--safe-mode", "--tools", "", "--permission-mode", "dontAsk",
    "--disable-slash-commands", "--no-session-persistence", "--no-chrome",
    "--setting-sources", "", "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}',
    "--system-prompt", "Transport only. Reply OK.",
  ];
}

export function startRuntime(baseURL: string, model: string, cwd: string, configDir?: string): ChildProcess {
  return spawnSupervised(runtimePath(), runtimeArguments(model), {
    cwd,
    env: { ...childEnvironment(configDir), ANTHROPIC_BASE_URL: baseURL },
    stdio: ["pipe", "pipe", "pipe"],
  });
}

export function authStatus(): { loggedIn: boolean; authMethod?: string } {
  const result = spawnSync(runtimePath(), ["auth", "status", "--json"], {
    cwd: configDirectory(), env: childEnvironment(), encoding: "utf8", timeout: 15_000,
  });
  if (result.error) throw result.error;
  try {
    const parsed = JSON.parse(result.stdout);
    return { loggedIn: parsed.loggedIn === true, authMethod: parsed.authMethod };
  } catch {
    return { loggedIn: false };
  }
}

export async function authStatusAsync(): Promise<{ loggedIn: boolean; authMethod?: string }> {
  const env = childEnvironment();
  const child = spawn(runtimePath(), ["auth", "status", "--json"], {
    cwd: configDirectory(), env, stdio: ["ignore", "pipe", "pipe"],
  });
  return new Promise((resolve, reject) => {
    let output = "";
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) { void stopChild(child); reject(error); return; }
      try {
        const value = JSON.parse(output);
        if (typeof value.loggedIn !== "boolean") throw new Error();
        resolve({ loggedIn: value.loggedIn, ...(typeof value.authMethod === "string" ? { authMethod: value.authMethod } : {}) });
      } catch { reject(new Error("Bundled Claude Code did not return a valid sign-in status. Run pixi run doctor.")); }
    };
    const timer = setTimeout(() => finish(new Error("Bundled Claude Code sign-in check timed out")), 15_000);
    timer.unref();
    child.stdout.on("data", chunk => {
      if (output.length + chunk.length > 64 * 1024) finish(new Error("Bundled Claude Code returned an oversized sign-in status"));
      else output += chunk.toString();
    });
    child.stderr.resume();
    child.once("error", () => finish(new Error("Cannot start bundled Claude Code sign-in check")));
    child.once("close", () => finish());
  });
}
