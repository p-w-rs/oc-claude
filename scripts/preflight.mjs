import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** The OpenCode release this version was built and tested against; older releases are not supported. */
const MINIMUM = [2, 6, 7];
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

export function checkHost({ platform = process.platform, arch = process.arch, run = spawnSync, candidates } = {}) {
  if (!["darwin", "linux"].includes(platform) || !["arm64", "x64"].includes(arch)) {
    throw new Error(`Unsupported platform ${platform}-${arch}. OpenClaude requires macOS or Linux on arm64/x64; Windows is not supported.`);
  }
  if (!candidates) {
    candidates = ["opencode"];
    if (platform === "darwin") {
      // The current Desktop app's folder, then the one earlier Desktop versions used.
      for (const app of ["ai.opencode.desktop", "rune-opencode.stable"]) {
        const desktop = join(homedir(), "Library/Application Support", app, "cli");
        try { candidates.unshift(...readdirSync(desktop).sort().reverse().map(name => join(desktop, name, "opencode-cli"))); }
        catch (error) { if (error.code !== "ENOENT") throw error; }
      }
    }
  }
  let found;
  for (const command of candidates) {
    const result = run(command, ["--version"], { encoding: "utf8", timeout: 15_000 });
    if (result.error || result.status !== 0) continue;
    const version = String(result.stdout).trim();
    found = version;
    const match = /^(?:opencode\s+)?v?(\d+)\.(\d+)\.(\d+)(?:\s|$|[-+])/.exec(version);
    if (match && Number(match[1]) === MINIMUM[0] && compare([Number(match[1]), Number(match[2]), Number(match[3])], MINIMUM) >= 0) return { version, command, platform: `${platform}-${arch}` };
  }
  if (found !== undefined) throw new Error(`OpenClaude requires the current OpenCode V2 (${MINIMUM.join(".")} or newer; found ${found.slice(0, 100)}). No configuration was changed.`);
  throw new Error("OpenCode V2 is not available on PATH or in the Desktop CLI directory. Install it from https://opencode.ai/docs/ and retry. No configuration was changed.");
}
