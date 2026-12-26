# Changes

## 1.0.7 — old releases are removed

- Installing removes old release snapshots and keeps the active one, the previous one (for rollback) and the newest three. Each has its own Claude Code (300–400 MB), and until now none was ever removed.
- The plugin's runtime code is unchanged.

## 1.0.6 — OpenCode 2.6.7, Claude Opus 5.6 and Sonnet 5.6

- Requires the current OpenCode V2 (2.6.7 or newer); on older releases installation stops before changing any configuration. The check also finds the CLI in the current Desktop app's folder.
- Bundled Claude Code 2.1.358 (`claude-agent-sdk` 0.3.358). Built against `@opencode/plugin` 2.6.7; the plugin's runtime code is unchanged.
- Claude Opus 5.6 and Sonnet 5.6 come from OpenCode's own model catalog, with its effort levels (low to max). The live tests now use Sonnet 5.6; `--model=<id>` picks another model.
- `hono` 4.13.28 in the lock file (GHSA-fchq-xxfc-3c5m, low; it affects AWS Lambda adapters, which this plugin does not use).
- Live suite on macOS arm64: 9 passed, 0 failed with Sonnet 5.6 and with Opus 5.6. The permission case's prompt was reworded, because the 5.6 models took "ask permission" as asking in the chat.

## 1.0.5 — OpenCode 2.5.1

- Requires the current OpenCode V2 (2.5.1 or newer). Built against `@opencode/plugin` 2.5.1; the plugin's runtime code is unchanged.

## 1.0.4 — OpenCode 2.4.5

- Requires the current OpenCode V2 (2.4.5 or newer); on older releases installation stops before changing any configuration.
- Built against `@opencode/plugin` 2.4.5; the plugin's runtime code is unchanged. CI tests against OpenCode 2.4.5.
- The Claude agent SDK's MCP client now uses `cross-spawn` 7.1.2 (was 7.0.6) through an npm override, because three advisories published on 1–4 December 2026 (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f) made the production audit fail. They affect only Windows, which this plugin does not support; on macOS and Linux the changed code does not run.
- Release gates re-run on macOS arm64 with OpenCode 2.4.5: offline release check (56 tests, real host round trip, three stream faults, production archive, install and rollback, clean source bootstrap, 0 production advisories) and live suite (9 passed, 0 failed).

## 1.0.3 — OpenCode 2.4.3

- Requires the current OpenCode V2 (2.4.3 or newer); on older releases installation stops before changing any configuration.
- Built against `@opencode/plugin` 2.4.3; the plugin's runtime code is unchanged. CI tests against OpenCode 2.4.3.
- Release gates re-run on macOS arm64 with OpenCode 2.4.3: offline release check (56 tests, real host round trip, three stream faults, production archive, install and rollback, clean source bootstrap, 0 production advisories) and live suite (9 passed, 0 failed).

## 1.0.2 — sign-in in a file, never the macOS keychain

- The bundled Claude Code keeps its sign-in in `.credentials.json` (mode 0600) in open-claude's own data folder (`${XDG_DATA_HOME:-~/.local/share}/open-claude/claude`), the same on macOS and Linux. On macOS a small stand-in for the `security` tool comes first on the bundled runtime's PATH (only there), so every keychain call fails and Claude Code uses its own file.
- A sign-in an older version left in the keychain is moved into the file once and then deleted from the keychain. Other Claude Code items are not touched; no new sign-in is needed.
- 56 tests and all offline release checks.

## 1.0.1 — current OpenCode only

- Requires the current OpenCode V2 (2.4.2 or newer); on older releases installation stops before changing any configuration. Older OpenCode releases are no longer supported.
- Removed the root `server.ts` entry for early V2 hosts; OpenCode loads the plugin through `package.json` exports.
- Built against `@opencode/plugin` 2.4.2; the plugin's runtime code is unchanged.
- The live suite no longer tolerates the permission-feedback issue of older OpenCode releases: on 2.4.2 the model receives the rejection feedback, and every case must pass.
- Release gates re-run on macOS arm64 with OpenCode 2.4.2: offline release check and live suite (9 passed, 0 failed). CI runs the offline gate on Linux x64 and macOS 15 with OpenCode 2.4.2.

## 1.0.0 — release

- Same code as 0.2.0-rc.2 plus the provider display name and a safer uninstall for one-line plugin arrays.
- Release gates re-run on macOS arm64 with OpenCode 2.2.6: offline release check, live suite (8 passed, 1 known host issue) and credential refresh.
- Listed in the [oc-plugins](https://github.com/p-w-rs/oc-plugins) installer.

## 0.2.0-rc.2 — public installation and release tooling

- Public quickstart with Git-free download installation, update/uninstall instructions, and troubleshooting.
- Fail early on unsupported platforms, missing OpenCode, and incompatible host versions before editing configuration.
- Safe, idempotent uninstall preserving credentials, snapshots, and unrelated settings.
- Source download packaging with SHA-256 checksum and a clean-download Pixi bootstrap acceptance test.
- SHA-pinned, read-only GitHub Actions release checks on Linux/macOS with a pinned OpenCode V2 host; no subscription secrets in CI.
- Public bug-report template and maintainer release procedure.
- Await login cancellation before returning from its command.
- Fix Linux dash background-job stdin forwarding, discovered by the new CI gate; the Linux x64 offline release gate now passes.

Other-platform and naturally occurring long-duration token-expiry coverage remain disclosed limitations, not blockers for this public candidate. Existing license metadata is unchanged.

## 0.2.0-rc.1 — private release candidate

- Separate startup, upstream-idle, total, and request-body deadlines.
- Explicit native errors for truncated, stalled, or disconnected SSE streams.
- One bounded 401 credential-refresh opportunity through the official runtime; no hidden generation retries.
- Supervised runtime processes with host-crash cleanup and bounded shutdown.
- Improved sign-in cancellation, expiry, code validation, and asynchronous status checks.
- Bounded transport options and best-effort native connection status updates.
- Incremental dependency preparation; routine tasks do not run `npm ci`.
- Content-addressed production snapshots, integrity checks, configuration-preserving updates, and rollback.
- Expanded offline tests and live host checks for native tools, MCP, Code Mode, model variants, vision, forks, and compaction.
- Explicit reporting of OpenCode's shell permission-feedback limitation.

Validated platform: macOS arm64. This is not a claim of universal support or completed long-duration OAuth-renewal certification.

## 0.1.0 — working prototype

- Native V2 Anthropic protocol provider using a bundled Claude Code transport.
- Replacement instructions with minimal runtime attribution.
- Browser sign-in and verified live native-tool round trips.
