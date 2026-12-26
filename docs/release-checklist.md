# Release checklist (1.0.6)

The target is a reliable public candidate with honest support boundaries, not a claim of universal compatibility. Do not mark a gate passed solely because a model says it worked. Missing hardware and long-duration coverage are disclosed limitations, not blockers for this candidate.

- [x] Dependency preparation is incremental and does not reinstall on routine commands.
- [x] Installations are immutable snapshots; updating does not rewrite the prior artifact.
- [x] Requests have separate startup, upstream-idle, and total deadlines.
- [x] Truncated SSE streams fail explicitly; valid response bytes remain unchanged.
- [x] Runtime failures are classified without logging prompts, stderr, or credentials.
- [x] Upstream 401 reaches the official runtime for one bounded refresh opportunity; inference failures are not secretly retried.
- [x] Cancellation/unload waits for bounded owned-process cleanup, including stubborn runtimes.
- [x] An abrupt host crash terminates the owned runtime in the tested POSIX supervisor path.
- [x] OAuth URL framing, cancellation, timeout, auto-completion, and invalid codes have regression tests.
- [x] Concurrent synthetic requests remain isolated, with capacity/backpressure tests.
- [x] Real host tests cover MCP/Code Mode, variants, images, compaction, and forks.
- [x] Production archive installation and rollback are tested.
- [x] Production dependency audit has no unresolved advisories; development advisories are triaged.
- [x] A reproducible offline release check and explicit live checks are documented.
- [x] Platform/version support and remaining external-host limitations are documented accurately.

## Evidence and scope

- `pixi run release-check`: type checking, offline unit/integration tests, native host round trip, truncated/stalled/disconnected stream failures, production-only archive, independent snapshot/update/rollback, clean source-download bootstrap through Pixi, and production audit.
- `test/concurrency.test.ts`: 24 isolated requests, capacity accounting during body upload, bounded upstream production with a paused consumer, and upstream cancellation on disconnect.
- `pixi run test-live`: independently observed tools/files/tests, recall/forks, compaction, permission rejection with feedback, both MCP paths, effort switching, and vision. Every case must pass.
- `pixi run smoke-refresh` (last run for 1.0.6): one injected 401, two attempts, changed credential, then successful real inference. No credential files inspected or copied.
- Five-minute soak (1.0.0): six successful real requests, including requests following the explicit refresh test.
- `pixi run doctor`: runtime matches SDK pin and isolated store is signed in.

Verified local environment: macOS arm64, OpenCode 2.6.7 (host and plugin types), Node 24, SDK 0.3.358 / Claude Code 2.1.358. Test reports are local under `test-results/` and are not package contents.

CI: the full offline gate runs on Linux x64 (ubuntu-24.04) and macOS 15 with OpenCode 2.6.7; the passing run for each release is linked from its GitHub release. Linux live-account OAuth/inference remains unverified.

**Release decision (1.0.6, 2026-12-25):** requires the current OpenCode (2.6.7 or newer); built against `@opencode/plugin` 2.6.7 with Claude Code 2.1.358, runtime code unchanged from 1.0.5. The first live run failed one case with both models: its prompt said "Ask permission and wait", and the 5.6 models asked in the chat instead of calling the tool. The prompt now says to call the tool; the checks on the result are the same. Released after `pixi run release-check` (0 production advisories), `pixi run test-live` with Sonnet 5.6 and Opus 5.6 (9 passed, 0 failed each) and `pixi run smoke-refresh` on macOS arm64, and, before tagging, the CI offline gate on Linux x64 and macOS 15. The soak was not repeated.

**Release decision (1.0.4, 2026-12-05):** requires the current OpenCode (2.4.5 or newer); built against `@opencode/plugin` 2.4.5, runtime code unchanged from 1.0.3; the agent SDK's MCP client uses `cross-spawn` 7.1.2 through an npm override (three Windows-only advisories of 1–4 December 2026 made the production audit fail). Released after `pixi run release-check` (all offline gates, clean bootstrap, 0 production advisories) and `pixi run test-live` (9 passed, 0 failed) on macOS arm64 with OpenCode 2.4.5, and, before tagging, the CI offline gate on Linux x64 and macOS 15 with OpenCode 2.4.5 (linked from the GitHub release). `smoke-refresh` and the soak were not re-run.

**Release decision (1.0.3, 2026-11-30):** requires the current OpenCode (2.4.3 or newer); built against `@opencode/plugin` 2.4.3, runtime code unchanged from 1.0.2. Released after `pixi run release-check` (all offline gates, clean bootstrap, 0 production advisories) and `pixi run test-live` (9 passed, 0 failed) on macOS arm64 with OpenCode 2.4.3, and, before tagging, the CI offline gate on Linux x64 and macOS 15 with OpenCode 2.4.3 (linked from the GitHub release). `smoke-refresh` and the soak were not re-run.

**Release decision (1.0.2, 2026-11-28):** the bundled runtime's sign-in moved from the macOS keychain into `.credentials.json` (mode 0600) in open-claude's own data folder. Released after the offline tests (56, including the real bundled Claude Code reading its sign-in from the file and creating no keychain item, and the one-time move from the keychain), all offline release checks, and the CI offline gate on Linux x64 and macOS 15. The live suite, `smoke-refresh` and the soak are not recorded for 1.0.2.

**Release decision (1.0.1, 2026-11-28):** requires the current OpenCode (2.4.2 or newer). Released after `pixi run release-check` (all offline gates, clean bootstrap, 0 production advisories) and `pixi run test-live` (9 passed, 0 failed) on macOS arm64 with OpenCode 2.4.2, and the CI offline gate on Linux x64 and macOS 15. The runtime code is unchanged from 1.0.0, so `smoke-refresh` and the soak were not repeated.

**Release decision (1.0.0, 2026-11-10):** released after `pixi run release-check` (all offline gates, clean bootstrap, 0 production advisories), `pixi run test-live` (8 passed, 0 failed, 1 known host issue) and `pixi run smoke-refresh` (refresh with a changed credential, then success) on macOS arm64 with OpenCode 2.2.6. macOS arm64 is locally verified; other targets are not claimed verified merely because CI is configured. OpenCode configuration reload can interrupt active host sessions; independent snapshots prevent artifact mutation but do not guarantee uninterrupted host reloads.

Public-readiness additions in rc.2: Git-free installation instructions, supported-host preflight, safe uninstall, source archive/checksum generation, clean bootstrap acceptance, pinned read-only Linux/macOS CI, a bug-report template, and troubleshooting/release procedures. Existing license metadata remains unchanged at the owner's request.

Long-duration token renewal and other platforms require their own evidence. A short local test run cannot certify them.
