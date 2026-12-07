# Hermes and M365 Proxy Integration Plan

Source: the original integration prompt, the Hermes roadmap, and the Phase 1
evidence captured on 4 November 2026.

## Decisions

1. Commits and pushes are permitted only on `dev/integration` (see 6;
   `feat/hermes-agent-integration` is preserved unchanged). Do not open a pull
   request or merge, and do not modify `daily`, `main`, or production port 4141.
2. Token usage must contain only real upstream values. Estimated token usage is
   prohibited.
3. Find a viable parallel-tool-call path unless parallel execution is
   fundamentally incompatible with M365.
4. Do not modify Hermes source code. Hermes changes are limited to an isolated
   configuration and home directory.
5. Keep this plan and its status tracking in the repository and push updates.
6. All future development, both Hermes and non-Hermes, continues on
   `dev/integration`. This branch was created from
   `feat/hermes-agent-integration`; it is based on `daily` at `d4af8e34` and
   includes `feat/hermes-compatibility` at `d270987`. Existing history and
   committer identity are not rewritten. Any committer correction is deferred
   until an upstream pull request is prepared by cherry-picking focused commits
   from this branch onto a later topic branch.
7. Deploy rule (user decision, 2026-11-08): when work on `dev/integration` is
   verified green (unit tests, typecheck, and the relevant live tests show no
   regression), merge `upstream/main` directly into `daily` if it has new
   commits, then merge `dev/integration` into `daily`, build, test, push, and
   restart production 4141 at any time. Create a `daily-backup-<date>` tag first for
   rollback. The supervisor performs the restart (the worker agent itself runs
   on 4141).
8. Scope (user decision, 2026-11-08): only `daily`, `dev/integration` and
   upstream `main` matter. Open upstream PRs (#70, #71, #78) are neither
   tracked nor touched.
9. Issue tracker (user decision, 2026-11-08): every stall or wrong turn of
   the worker agent, and every unplanned bug or gap met along the way
   (proxy, integration, tooling, operations), is logged in the Issue tracker
   below. Model-independent bugs and integration gaps get fixed even when no
   phase planned them; pure model behaviour is noted only.
10. Production operations (user decision, 2026-11-08): production writes the
    truncated debug log (`M365_DEBUG=1`) and a watchdog task restarts the
    proxy after a crash.
11. Next feature (user decision, 2026-11-08): schema validation of tool
    arguments (Phase 5 idea 2), as Phase 7.
12. Roadmap (user decision, 2026-11-09): when the current work is done,
    continue with the next unfinished phase of this plan in order. The
    supervisor derives detailed tasks from the plan and hands them to the
    worker agent; new findings go to the Issue tracker.
13. Acceptance tooling (user decision, 2026-11-09): data-analysis and
    document tools (pandas, matplotlib, a pure-Python PDF library) may be
    installed into a dedicated virtual environment outside the repositories
    (`runtime/venv-acceptance`). System Python and other projects stay
    untouched. EXECUTED in Phase 11c: the isolated venv uses its own
    `Scripts/python.exe` and contains pandas, matplotlib, and fpdf2; the
    isolated Hermes `AGENTS.md` names that interpreter.
14. Next roadmap (user decision, 2026-11-10): pi must be usable for browser
    automation (browser-use/browser-harness) and Android (mobile-mcp, with
    MobileUse as the screenshot/VLM path) through the proxy; a second
    contribution review round looks for missing features worth adopting; the
    production give-up/recovery rates are analysed from the observations.


## Resume here (handoff, 2026-12-01)

Written by the supervisor on 2026-12-01, replacing the 2026-11-10 handoff.
All four steps of that handoff are complete (Phase 17, S42, Phase 15,
Phase 14; see Status), and a deploy wave landed on 2026-11-22 that this plan
never recorded (S45). Everything needed to continue is in this file and the
external `runtime/` folder.

**State at this handoff**
- Production: `m365-proxy-daily`, branch `daily`, deploy 24 `4a1a187`
  (2026-12-06; later commits are plan documentation only), PID `26108` started
  from that build, `/health` 200, `/v1/quota` serving observed counters, the
  observations carrying `tools_chars`, a `client` family on requests and
  upstream failures, and a `reason` class on upstream failures, and
  `M365_LEAN_TOOL_DESCRIPTIONS=1` on.
- Deploy 15 merged upstream `fb80ac5` (144 commits) into `dev/integration` and
  then into `daily`; the earlier drift is closed. Deploy 14 (2026-11-22) stays
  recorded retroactively and has no rollback tag (S45).
- `dev/integration` is level with `daily` through deploy 16; it is the branch
  for new work again.
- `upstream/main` is fully merged at `fb80ac5` (PR #171, 2026-11-29) and had
  not moved at deploy 16: `daily` is ahead of it and 0 behind.
- Production observations, 2026-11-13..2026-12-01: 424 requests, 157 cached
  `priority_access_exhausted` 429s (expected: the day quota resets at 00:00
  UTC), 81 upstream 502s of which 75 fall on 2026-11-18..2026-11-21 (S44),
  2 recoveries (both H53, 0/2 returned a tool call) and 1
  `final_without_tool_after_recovery` (S43).

**Next steps, in order**
1. Phase 15 round 3 shortlist (details in
   `runtime/reports/phase15-round3-candidates.txt`): the quota endpoint is done
   (deploy 17) and the retry-storm measurement is done
   (`runtime/reports/retry-storm-measurement.txt`): it found no retry storm, so
   the agent-client stream error mode stays deferred. The open decision is
   candidate 3 (lean tool descriptions) versus candidate 4 (a soft tool-count
   ceiling), and it waits for the `tools_chars` distribution deploy 18 records.
   That reading is automatic: the `tools-chars-watch` cron job (job
   `90268adc443e`, `no_agent`, daily 09:00 local) runs
   `~/.hermes/scripts/tools-chars-report.py`, which stays silent when nothing new
   arrived, otherwise posts the per-count distribution, the above-ceiling median
   and a verdict, and always writes `runtime/reports/tools-chars-<date>.txt`.
   The gate is closed (2026-12-06) without waiting for traffic: measuring the
   real Hermes 21-tool schema offline gives 41,625 wire characters and a 30,767
   character `<tools>` block, and leaning removes 11,811 of those (38.4%), so
   candidate 3 ships behind `M365_LEAN_TOOL_DESCRIPTIONS=1` (deploy 22) and
   candidate 4 needs no new field (every `request` already records `tools`,
   `tools_chars` and `client`). The same measurement found S52: the hard cut
   dropped the sentence that names the shell, which is also what the proxy reads
   to route a fence. Evidence:
   `runtime/reports/phase15-candidate3-measurement.txt`.
   Candidate 7 (a readiness/liveness split) is dropped with evidence: production
   serves turns while `msal-cache.json` holds `{}`, so a cache-based readiness
   probe would flap on a healthy proxy. The wedged-listener case it was meant to
   catch is covered where it actually matters, in the watchdog (S57).
2. Production trend after deploy 16: `H53-missing` should appear in
   `observations.jsonl` the first time a truthful refusal is answered once;
   check the next window for its rate and for dropped recovery counts.
3. Open integration rows no phase covers yet: S7 (success sentinel without the
   requested calls), S8/S24 (parallel one-call claim), S38 (a continuation turn
   that drops `browser_exec`). S44 is closed for diagnosis: the next 502 burst
   now carries its class in `observations.jsonl` and its message in `debug.log`,
   so re-open it only with that evidence in hand.

**How the work is run**
- Roles: a supervisor plans, writes self-contained briefs, verifies evidence
  independently, deploys and reports to the user in Turkish; the worker (pi)
  implements. The supervisor steps in only to unblock (small fixes, closing a
  leftover 4142, hotfixes).
- Dispatch to pi in the OpenAgents workspace: post to a NEW channel per task
  (`claude-pi-<phase>`) with `metadata.target_agents=["pi"]`; do not message pi
  while it works (a new message preempts its turn), and do not dispatch while
  the user is using pi in another channel. Check pi state from its session
  files under `~/.openagents/pi-sessions/` and `~/.openagents/daemon.log`.
- Every brief: repo path and `git pull --ff-only`, isolated 4142 only via
  `runtime/work/scripts/start-4142-with-logging.sh` (127.0.0.1, prove debug
  log growth), absolute report paths under external `runtime/reports/`, RED
  test first, build + full Vitest (0 failures) + tsc core and proxy-lib,
  commit and push after each step (English, user identity, no AI trace), log
  every stall or unplanned bug in the Issue tracker, timeouts on long
  commands, stop only on a real HTTP 429, do not end the turn while steps
  remain, close 4142.
- Isolated 4142 runs use `runtime/work/scripts/start-4142-with-logging.sh` (gate
  reads the live production PID/HEAD, requires a clean tree level with
  `origin/<branch>`, prints `CODE_UNDER_TEST`, proves debug-log growth) and are
  closed with `runtime/work/scripts/stop-4142.sh` (refuses unless the pid file
  matches the listener, proves production untouched). Do not start 4142 by hand:
  the hand-rolled start is what hid S56 for three weeks.
- Install is `pnpm install` (`packageManager: pnpm@10.32.1`): `npm install` fails
  on this lockfile with `Cannot read properties of null (reading 'edgesOut')`, and
  a merge that touches no `package.json` needs none. A root `vitest run` in the
  dev clone also picks up `.context/hermes-compat/repo` (~250 foreign test files,
  most failing on `spawn EPERM`); scope it with the package paths instead.
- Deploy (Decision 7): backup tag `daily-backup-<date>`, merge `upstream/main`
  if it moved, merge `dev/integration` with `--no-ff`, install, build, confirm
  the change is in `packages/proxy/.output`, full Vitest + tsc, push, restart
  4141 (`Stop-Process` on the listener, `Start-ScheduledTask "M365 Copilot
  Proxy"`), verify new PID, `/health` 200 and a live chat, then record the
  deploy row and Invariants here.
## Goal

Use pi and OpenClaw (and Hermes) through this proxy as full general-purpose
agents on the Windows work machine: repository discovery, writing and fixing
code, using skills, data analysis, and producing Word/PDF documents. The main
problem to eliminate is the model giving up ("I can't", "my tools are
disabled") or emitting tool calls as plain text. Find these failures in the
debug logs, form a hypothesis, test it, and record it in `docs/hypotheses.md`.

## Status

| Phase or step | Status | Evidence or commit |
|---|---|---|
| Phase 15, contribution review round 3 | COMPLETE, candidates only | Reviewed the Claude Code / Codex line that arrived with upstream `fb80ac5` (`docs/claude-code-codex.md`, `harness.ts`) against the current tree, plus a fresh head check of every watch-list repository (all unchanged since round 2). Upstream has no commits newer than the merge base. The two harness mechanisms the new work added are gated on `claude-cli`/`codex_*` user-agents, so Hermes, pi and onerig get neither the leaning nor the text-mode error; production shows 12 requests with 21 tools against upstream's measured ~12-tool disengage threshold. Re-ranked backlog: (1) quota endpoint from real counters, (2) agent-client stream error mode plus a machine-readable class (measure retry storms first), (3) UA-independent lean tool descriptions, (4) tool-count telemetry and guard, (5) snapshot/delta fixtures, (6) native Anthropic/Responses endpoints deferred behind copilot-api. External report: `runtime/reports/phase15-round3-candidates.txt`. |
| Phase 14, production observation analysis | COMPLETE | 206 valid events over 2026-11-09 to 2026-11-11: 202 requests; H51 recovery 2/2 successful with tool calls; zero recovery-without-tool, argument-repair, observed 429, or fallback events. The Turkish unfinished-work wording in the debug log was followed by recorded H51 recovery, so no uncaught give-up wording and no new Issue tracker row were found. External reports: `runtime/reports/phase14-summary.txt`, `phase14-observations-summary.txt`, and `phase14-observations-analysis.txt`. |
| Phase 16, image input and browser automation | COMPLETE, image coordinates and B1-B4 PASS | HTTP(S) and data-URL images preserve bytes through M365 `ImageFile` transport; PNG dimensions and original-coordinate guidance added in `c507a69`. Synthetic 2048x2732 and 1024x768 images returned exact expected coordinates with x/y ratios 1.0000. One bounded `browser_exec` call passed page reading, form submission, screenshot verification, and link navigation. Isolated ports 4142, 4169, and 9444 were closed; production 4141 remained healthy. External evidence: `runtime/reports/phase16-image-audit.txt`, `runtime/reports/phase16-browser-acceptance.txt`, and `runtime/reports/phase16-summary.txt`. |
| Phase 13, reliability and quota observations | COMPLETE, G and C PASS | Added opt-in content-free JSONL observations with strict per-event allowlists, hashed conversation identifiers, shared one-backup rotation, request/recovery/validation/upstream/fallback/quota instrumentation, and the bounded `scripts/observations-summary.mjs` command. Build and core/proxy-lib TypeScript checks pass; full Vitest passed 517 tests with 6 skipped. Isolated loopback-only 4142 acceptance passed G once (`LONG_CHAIN_OK:8`) and C once (`HERMES_TOOL_LOOP_OK`). Seventeen live request events passed JSONL and content-safety checks with no prompt, response, command, path, key, sentinel, tool argument, or tool-result content. Debug logging grew, 4142 was closed, and production 4141 remained healthy and unchanged at PID 24328 on daily commit `a1cce74`. External evidence: `runtime/reports/phase13-verification.txt`, `runtime/reports/phase13-live-results.txt`, `runtime/reports/phase13-observations-summary.txt`, and `runtime/reports/phase13-observations-safety.txt`. |
| Phase 12, Windows acceptance kit and phase-sweep | COMPLETE | Added safe, parameterized Windows lifecycle and acceptance scripts with mandatory non-production ports and loopback defaults (`63ab454`), plus native Windows listener ownership and shutdown support in the committed phase sweep (`7b039f9`). Isolated 4142 acceptance passed start, listener and health verification, models, chat sentinel, strict stop, closed-port proof, and Scheduled Task WhatIf. The Windows mock sweep passed 1/1. Build, full Vitest (511 passed, 6 skipped), and core/proxy-lib TypeScript checks pass. Production 4141 remained healthy at PID 56788; 4142 is closed. External evidence: `runtime/reports/phase12-windows-acceptance.txt`, `runtime/reports/phase12-phase-sweep.txt`, and `runtime/reports/phase12-validation.txt`. |
| Phase 11c, timeout-contract correction and acceptance rerun | COMPLETE, T1, T2, T4, G and C PASS | Root cause was an integration contract mismatch, not model state: Hermes interprets terminal `timeout` as seconds and promotes values above its 600-second foreground maximum, so `120000` became a real background process. Phase 7 validation now enforces numeric `minimum` and `maximum`; fenced contracts expose parameter descriptions, including timeout units and limits; isolated `AGENTS.md` documents the rule; Decision 13 uses `runtime/venv-acceptance`. Build, full Vitest (511 passed, 6 skipped), and core/proxy-lib TypeScript checks pass. Serial loopback-only 4142 acceptance passed T1, T2, T4, G and C with zero malformed calls and zero genuine HTTP 429; 4142 was closed and production 4141 remained PID 23988. External evidence: `runtime/reports/phase11c-rootcause.txt`, `runtime/reports/phase11c-live-results.txt`, and `runtime/reports/phase11c-summary.txt`. |
| Phase 11b, structural capability-refusal recovery | COMPLETE, mixed live result: T5, G and C PASS; T1 and T2 FAIL | H53 structurally detects first-person capability refusals only in tool-capable first-turn or post-tool contexts and reuses H51 recovery. Build, full Vitest (507 passed, 6 skipped), core/proxy-lib TypeScript checks, focused H53 tests (189 passed), and SigMap verification pass. Isolated serial 4142: T5 produced DOCX and PDF; G completed eight calls; C completed two calls; T1 and T2 remained model failures involving incorrect background-process claims. Zero malformed calls and zero genuine HTTP 429. External evidence: `runtime/reports/phase11b-summary.txt`. |
| Phase 10b, isolated Phase 1 matrix rerun | COMPLETE, A-G PASS and P FAIL | Serial A-G passed; parallel P, on a separate start with `M365_PARALLEL_TOOLS=1`, made zero calls and claimed one call per turn. Terminal executions: 14; malformed: 0; rejected: 0, compared with the Phase 2b baseline 3/46. No genuine HTTP 429; port 4142 closed. External evidence: `runtime/reports/phase10-matrix-evidence.txt` and `runtime/reports/phase10-summary.txt`. |
| Phase 10a, isolated Hermes terminal guidance | COMPLETE | Hermes-supported `AGENTS.md` rule injection in the isolated valid `--in` directory adds Windows-host/POSIX-Git-Bash guidance without changing Hermes source or `config.yaml`. External evidence: `runtime/reports/phase10-hermes-config-evidence.txt`; pre-change backups: `runtime/reports/phase10-hermes-config-before-*`. |
| Phase 9b, H52 production coverage extension | COMPLETE | Production coverage found two unique explicit unfinished-work variants after tool results, including source snapshot `debug.log:74697`. Narrow EN/TR incomplete-statement plus remaining-work detection is covered by RED/GREEN tests. Build, full Vitest (502 passed, 6 skipped), and core/proxy-lib TypeScript checks pass. Isolated 4142: G 2/2 and C 1/1 passed, with zero genuine HTTP 429 responses; port closed. External evidence: `runtime/reports/phase9-*.txt`. |
| Phase 8, incomplete-work recovery | COMPLETE | H52 detects explicit unfinished-work summaries only after a tool result and reuses H51 full-history recovery. Focused tests, build, full Vitest (499 passed, 6 skipped), and core/proxy-lib TypeScript checks pass. Isolated 4142: G 3/3 and C 1/1 passed; an initial stochastic C failure is retained. External evidence: `runtime/reports/phase8-*.txt`. |
| Phase 7, tool argument schema validation | COMPLETE | Validates required properties, scalar types, and `additionalProperties: false`; permits lossless scalar conversion; retries exactly once on genuine violations; `M365_NO_ARG_VALIDATION=1` bypasses validation. RED then GREEN serial/parallel coverage; build, 494-test Vitest suite, and core/proxy-lib TypeScript checks pass. Isolated 4142 live: G 2/2, C 1/1, malformed arguments provoked and corrected once. External evidence: `runtime/reports/phase7-*.txt`. |
| Phase 6a, Windows path tests and maintenance review | COMPLETE | Two POSIX-only test fixtures made platform-independent; build, 486-test Vitest suite, and core/proxy-lib TypeScript checks pass. Reports: `runtime/reports/phase6a-*.txt`; autostart design: `docs/plans/phase6-autostart.md`. No live M365 test, port 4142 start, production change, or PR mutation. |
| Phase 1, tests A-D | PASS | `runtime/reports/hermes-m365-integration-summary.md` |
| Phase 1, test E typed arguments | PASS | Phase 1 integration evidence |
| Phase 1, test F strict streaming | PASS | `runtime/reports/test-f-evidence-20261104-202319.txt` |
| Phase 1, test G long chain | PASS | `runtime/reports/test-g-evidence-20261104-202344.txt`; `LONG_CHAIN_OK:8` |
| Phase 1, test P parallel calls | FAIL in Phase 10; original NOT TESTED result retained as history | The original inconclusive run is superseded by Phase 10: with `M365_PARALLEL_TOOLS=1`, P made zero calls and claimed one call per turn. See `runtime/reports/phase10-P-output.txt`, `runtime/reports/phase10-P-debug.txt`, and `runtime/reports/phase10-summary.txt`. |
| Phase 1, give-up finding | FIXED and superseded by H51/H52 | The original open finding at `debug-4142.log` lines 2837 and 2895 is superseded by H51 capability-denial recovery (`e03b990`) and H52 incomplete-work recovery. Phase 10 A-G recorded zero give-ups; `runtime/reports/phase10-summary.txt`. |
| Phase 1, bind isolation | ENFORCED | Test port 4142 must bind only to `127.0.0.1`; wildcard listeners fail the safety gate |
| Step 0, correct test P classification | COMPLETE, historical classification superseded | The original run remains correctly classified NOT TESTED; the current Phase 10 result is P FAIL with zero calls. See `runtime/reports/phase10-summary.txt`. |
| Step 1, add plan and status | COMPLETE | Commit containing this document |
| Phase 2a, hypothesis and RED test | COMPLETE | Assertion-level RED: `runtime/reports/phase2a-handler-red.txt` |
| Phase 2a, minimum fix and GREEN verification | COMPLETE | Focused GREEN, build, Vitest, and TypeScript evidence under `runtime/reports/phase2a-*` |
| Phase 2a, commit and push | COMPLETE | `67e8f6a1272c33886a3124432de9f6e9087042dd` |
| Development branch migration | COMPLETE | `dev/integration` created from the pushed Phase 2a HEAD |
| Isolated E2E, test P first attempt | HISTORICAL INVALID RUN, superseded by Phase 10 | The empty-`--in` attempt remains invalid. Phase 10 used a valid `--in` for every test; current P result is FAIL before tool execution. See `runtime/reports/phase10-summary.txt`. |
| Isolated E2E, test P logging-off attempt | HISTORICAL INVALID RUN, superseded by Phase 10 | The logging-off attempt remains invalid. Phase 10 proved debug-log growth before testing and captured P evidence in `runtime/reports/phase10-P-debug.txt`. |
| Isolated E2E, test P valid run | HISTORICAL FAIL, superseded by Phase 10 FAIL | The earlier malformed-call failure is retained as history. Phase 10 P made zero calls and repeated the one-call-per-turn claim with `M365_PARALLEL_TOOLS=1`; `runtime/reports/phase10-P-output.txt`. |
| Isolated E2E, test C regression | PASS | `runtime/reports/test-c-regression-evidence-20261105-031613.txt`; two real terminal calls at absolute debug lines 3256 and 3379 |
| Isolated E2E, test G regression | HISTORICAL FAIL, superseded by Phase 10 PASS | The adjacent-fence failure is retained as history and was fixed by H47. Phase 10 G passed with eight calls, zero malformed or rejected calls; `runtime/reports/phase10-summary.txt`. |
| Final isolated shutdown | COMPLETE | `runtime/reports/shutdown-4142-20261105-031613.txt`; PID file and listener both 18060, then listener absent and health 000 |
| Phase 2c: test G A/B (pre-`67e8f6a` vs HEAD), F1 fix, F2 design note | COMPLETE | Four G runs were nondeterministic: baseline `b56440cb` 1/2 PASS, HEAD `d42a591c` 0/2 PASS (`runtime/reports/phase2c-ab-summary.txt`). F1 exact `<command>...</command>` unwrapping is GREEN in `873f1de`; build and core/proxy-lib TypeScript checks pass, with only the two known upstream Windows Vitest failures. F2 design: `docs/plans/phase2c-f2-parallel-design.md`. Port 4142 is closed. |
| Plan completeness fix | COMPLETE | This commit: watch-list links, Phase 2b, final report format, working rules, goal, Decision 1 |
| Give-up root-cause offline analysis | COMPLETE | `docs/hypotheses.md` H45; first-turn full-prompt and follow-up delta paths compared with successful runs; no live test or code fix |
| F1 adjacent command-wrapper edge case | COMPLETE | Adjacent `<command>a</command>` and `<command>b</command>` elements remain unchanged; focused test, build, core/proxy-lib TypeScript pass; only two known Windows Vitest failures |
| Phase 2d, H45 full-history recovery live G | HISTORICAL FAIL, superseded by H51/H52 and Phase 10 PASS | Build `49bc1235` remains the historical 0/2 result. H51/H52 supersede its recovery gap; Phase 10 G passed with eight calls and zero give-ups. See `runtime/reports/phase10-summary.txt`. |
| Phase 3, real token usage inventory | COMPLETE, no code change | Offline inspection found no real upstream input/output/total token field. Observed values are message counts, turn counts, classifier/routing metadata, priority-access turn allowances, or timestamps. OpenAI usage remains unchanged; no 4142 live request was warranted. H48: `docs/hypotheses.md`; external evidence: `runtime/reports/phase3-upstream-usage-inventory.txt`; analysis commit `0d2559d`. |
| S42, cached priority-access observation gap | COMPLETE, deployed (thirteenth deploy) | Early `priority_access_exhausted` 429s now record content-free `request`, `throttle`, and zero-remaining `priority_quota` observations without contacting M365. RED/GREEN regression, build, full Vitest, and core/proxy-lib TypeScript checks pass. External evidence: `runtime/reports/s42-red-test.txt`, `runtime/reports/s42-green-test.txt`, and `runtime/reports/s42-validation.txt`. |
| Thirteenth production deploy (S42) | COMPLETE | 2026-11-13: tag `daily-backup-20261113` = `7983e8b`; upstream `main` unchanged; `dev/integration` merged `--no-ff` as `6c114d0`; install, build, full Vitest (521 passed, 6 skipped) and core/proxy-lib tsc pass; change present in `packages/proxy/.output`; 4141 restarted via scheduled task, PID 29996 -> 2072, `/health` 200, live chat OK. |
| Deploy 14 (2026-11-22, recorded retroactively) | COMPLETE, undocumented at the time | `daily` reached `edf16d7` through PRs #70, #114, #115, #116 (ours), #141 (upstream log rotation) and #142-#144 plus their upstream wave (#134, #105, the rolling debug-log window), 198 commits beyond the thirteenth deploy. Production restarted at 2026-11-22 02:22:29 on that commit (PID 77252, `/health` 200). No Status row, no `daily-backup-20261122` tag and no Invariants update were made then (S45); the tag is deliberately not created retroactively, because it would misstate the rollback point, so `daily-backup-20261113` stays the newest. |
| Phase 15 round-3 gate, tools-chars report correction (S49) | COMPLETE, decision still open | The report computed its distribution from the requests that carry `tools_chars`, so every request from before deploy 18 disappeared and the verdict claimed "no request above the 12-tool ceiling in this window" while the same window held 12 requests with 21 tools. It now counts every request in the window, shows `measured` per row, keeps the char statistics only where the field exists, and says the size question is open when the above-ceiling requests were never measured. Re-run against the same 14-day window: 195 requests (with `tools_chars`: 50, without: 145), 12 above the ceiling with 0 measured, verdict "size question stays open". Counts cross-checked independently from `observations.jsonl`. The script lives outside the repositories (`~/.hermes/scripts/tools-chars-report.py`), so only this row records it. |
| Deploy 28 (2026-12-07, no-op shell retry) | COMPLETE | `bd3ae40`: a single shell call that cannot advance anything (`true`, `false`, `:`, a comment, a bare `echo` of some words, or several of those joined by `;`/`&&`/`||`/newlines) is narration, not work — the client runs it, sees a clean exit and the user gets "done". The proxy now asks once whether the work is finished, so the answer is the final summary or a real command; `M365_NO_NOOP_RETRY=1` passes the call through. Nine tests (two on the classifier, one on the handler path including the kill switch). Full Vitest 1332 passed / 10 skipped / 0 failed, core+proxy-lib tsc pass, bundle carries the log line. Live on 4141: a request that answered ```bash echo done ``` logged `No-op shell call (echo done) — asking once whether the work is done` and then `After the no-op shell retry: hasToolCalls=false, count=0`, so the client got text and no call. Tag `daily-backup-20261207c` = `3a14f43`; 4141 PID 41120 -> 98208, `/health` 200. |
| Deploy 27 (2026-12-07, doubled tool reply collapsed) | COMPLETE | `3a466ae`: M365 sometimes sends one tool-bearing reply twice, byte for byte, in a single message; the pair makes two fences out of one call and the fork that reported the shape saw it read as a prose document, which drops the call. The collapse is exact — two identical halves, the half naming a tool this request offered — so doubled prose and genuinely repeated text survive. Four tests (three on the collapse, one pinning that a doubled call still parses as one call). The live payload that tripped the prose check was **not** reproduced here, so the wiring is a guard rather than a proven fix; the unit tests carry the behaviour. Full Vitest 1329 passed / 10 skipped / 0 failed, core+proxy-lib tsc pass, bundle carries the log line. Tag `daily-backup-20261207b` = `c5a77c4`; 4141 PID 91088 -> 41120, `/health` 200, live chat `DEPLOY27_OK`. |
| Deploy 26 (2026-12-07, identical-call loop note) | COMPLETE | `12ce43b`: on a delta turn whose history ends in the same tool call and arguments three times, one note is prepended naming the call and asking for a change, another step or a final answer; the walk stops at the last user message, so a new instruction is not counted as a loop, and `M365_NO_LOOP_NOTE=1` leaves the turn untouched. Eight tests (seven on `callLoopNote`, one on the handler's delta path including the kill switch). Full Vitest 1325 passed / 10 skipped / 0 failed, core+proxy-lib tsc pass, bundle carries the log line. Live on the isolated 4142 (started through the fixed launcher, so `CODE_UNDER_TEST=dev/integration@67f8111`): a real request made `bash {"command":"ls -la"}`, the identical call was replayed three times, and the fourth request logged `Prepended the identical-call loop note` once, with the prompt carrying "this exact call has already been sent 3 times, unchanged — `bash` with arguments …". Tag `daily-backup-20261207` = `cdfc54e`; 4141 PID 26108 -> 91088, `/health` 200; 4142 closed with `stop-4142.sh` (production PID unchanged). |
| Phase 15 contribution review, round 4 | COMPLETE, candidates only | The watch-list is unchanged since round 3 (all seven heads identical, no commits since 2026-10-28 at the newest), so the round searched GitHub for projects updated since then (84 unique repositories, six queries) and read the new ones. Found TheSorian/M365CopilotOpencodePlus (MIT, 2026-12-02), a fork of Bertogim's fork carrying an identical-call loop breaker, a no-op shell retry, a periodic tool reminder, tool schemas re-sent on nudges, a patch-failure nudge and an exact-repeat collapse; ogowoo/gantry (unlicensed, 2026-12-04) with a WebUI and a lazy browser start (ideas only); chand45/copilot-proxy (unlicensed, 2026-12-06) as evidence that a minimal Responses shim is feasible; and Bertogim's abandonment note that Microsoft's usage limits now spend a day's allowance in about 15 minutes, which matches the 157 cached 429s in our own window. Ranked and worked: the loop breaker (deploy 26), the doubled-reply collapse (deploy 27) and the no-op shell retry (deploy 28); the periodic reminder/tools-on-nudge is dropped on this fork's own numbers: of 337 conversations in `observations.jsonl`, the median is 1 request and only 11 ever reached ten, so a reminder cadenced at the tenth call would fire in about 3% of them and needs a long-session A/B to justify touching a measured framing; the patch nudge adds little because patches are routed as ordinary tools, and the gantry WebUI is out of scope and unlicensed. Report: `runtime/reports/phase15-round4-candidates.txt`. |
| Ops: watchdog restarts a wedged listener (S57) | COMPLETE | `~/.config/opencode-m365/proxy-watchdog.ps1` (every 2 minutes) only restarted the proxy when nothing listened, and it moved `debug.log` when it passed 100 MB — on Windows the proxy holds that file open, and the proxy already trims it in place (`M365_LOG_MAX_BYTES`), so the rotation either failed or pulled the handle out from under the writer. It now also watches `/health`: a listener that answers non-200 three checks in a row is stopped by its PID and the task restarted, and a running task with no listener gets five logged checks instead of an unbounded silent wait. `-Port`, `-DryRun` and `-StateDir` make the logic testable without touching production. Verified against a dummy listener on 4998: first check `1/3`, a pre-seeded counter escalated to `would restart`, a real run killed exactly PID 26676 and left 4141 at PID 26108 with health 200, and a healthy production port logs nothing. |
| Observations summary and acceptance tooling (S55, S56) | COMPLETE, no restart needed | `scripts/observations-summary.mjs` now prints what the log has recorded since deploy 21 but nothing read: the client families (`unknown` for the pre-deploy-21 requests), the tool-bearing share with the measured schema size and its sample count, the tool-count distribution and the upstream failure classes; four tests, including "not measured" when nothing carries `tools_chars`. README documents the log, its per-kind allowlist and `M365_LEAN_TOOL_DESCRIPTIONS`. Two tooling defects were found while fixing the 4142 launcher (external, so only this row records them): its gate pinned production to PID 23988 and `daily` to `b3355f9` (S36's residue — it rejected every legitimate start), and its code-under-test default was a third checkout inside the external folder stuck at `9e6b58d` (S56), so a script-launched acceptance would have exercised November code and called it current. The gate now reads the live production PID/HEAD, requires a clean tree level with `origin/<branch>`, prints `CODE_UNDER_TEST`, and `stop-4142.sh` refuses to kill anything whose pid file does not match the listener and proves production untouched. Verified end to end: start (health 200, models 200, debug log grew), live turn `LAUNCHER2_OK`, stop (`LISTENER_4142=absent`, `PRODUCTION_PID_4141=26108` unchanged). Evidence: `runtime/reports/s36-s56-4142-launcher.txt`. Also set the dev clone's missing upstream and raised the unit project's `testTimeout` to 20 s (S55). Deploy 25 carried the scripts and README into `daily` with no proxy restart: neither is in the bundle. |
| Phase 15 candidate 5, snapshot/delta reconciliation fixtures | COMPLETE | Eleven fixtures for the three shapes that cost live turns: a head that arrives only in the final snapshot after its body streamed (streamed text must stay its tail), a snapshot that overlaps text the deltas already sent (only the new tail is emitted), and text the model legitimately repeats, "very very very" and "abcabcabc", which a suffix dedupe would silently drop; plus stale shorter snapshots, empty frames, an appended space, repeated identical snapshots and a surrogate pair at the cut. One fixture failed and found a real gap: a **same-length snapshot with different text** was ignored entirely, so the buffered answer kept the pre-correction text while M365 held the correction (`colou` vs `color`) — `foldStreamText` now adopts it and still never re-streams. Full Vitest 1315 passed / 10 skipped / 0 failed, core+proxy-lib tsc pass. Deploy 24, tag `daily-backup-20261206c` = `48775ea`; 4141 PID 27580 -> 26108, live streaming turn returned 9 content chunks spelling `1\n2\n3\n4\n5`, `finish_reason: stop`. |
| Phase 15 candidate 3 live acceptance and production flag | COMPLETE, flag on | Two bounded live runs on isolated 127.0.0.1:4142 with the real 21-tool Hermes schema, A/B against the full descriptions. (1) Multi-turn task (create a directory, write a three-line file, read it back): identical in both arms — 2 turns, 1 composite `terminal` call, 0 malformed arguments, file byte-exact, ends in prose — while the schema went 41,425 -> 28,246 chars. (2) Tool selection, five prompts covering the tools the cut shortens most (`browser_exec` 2,668 -> 376, `execute_code` 2,540 -> 652, `write_file` 727 -> 700) plus two untouched: identical case by case in both arms — `browser_exec` chosen for the browser task, `terminal` chosen for the other four (the model's own terminal-first bias, not a leaning effect), arguments valid in both. Production then enabled `M365_LEAN_TOOL_DESCRIPTIONS=1` in `start-proxy.cmd`; a live 21-tool request through 4141 logged `tools_chars: 28246` against 41,425 and answered ```bash with `printf`/`find`. Evidence: `runtime/reports/lean-acceptance-{on,off}.json`, `runtime/reports/lean-selection-{on,off}.json`. |
| Deploy 23 (2026-12-06, S52 negated PowerShell claim) | COMPLETE | `348d316`: `shellDialect` read Hermes's `terminal` description ("runs commands through bash (git-bash / MSYS), NOT PowerShell or cmd.exe") as a PowerShell claim, so the proxy framed a Git Bash shell as PowerShell; a negated mention now reads as evidence for the other dialect when the description names one. Two RED tests then GREEN (Hermes's verbatim description reads `posix`, a real PowerShell tool still reads `powershell`, ruling PowerShell out without naming another shell proves nothing); full Vitest 1306 passed / 10 skipped / 0 failed, core+proxy-lib tsc pass. Live on isolated 127.0.0.1:4142 with `M365_LEAN_TOOL_DESCRIPTIONS=1` and the real 21-tool schema, the same request that answered `Get-ChildItem -Force` under the old cut answered ```bash with `pwd && printf ... && ls -la` and logged `tools_chars: 28246` against 41,625 raw. Tag `daily-backup-20261206b` = `938a3d0`; 4141 PID 34484 -> 70368, `/health` 200, live chat `DEPLOY23_OK`; 4142 closed. |
| Deploy 22 (2026-12-06, Phase 15 candidate 3 + upstream 4aa827a) | COMPLETE | `938a3d0`: `M365_LEAN_TOOL_DESCRIPTIONS=1` leans tool descriptions for every client (no identity stripping, no message cleaning) through `leanToolsEnabled`, and `M365_HARNESS_PROMPT=lean` keeps its old meaning; upstream `4aa827a` merged (images drawn on a tool turn go to a file, not a base64 reply) with S51, its Windows-only test assertion made path-neutral. Four tests (the flag's precedence over the harness mode, the handler actually sending the leaned schema while the identity line survives, the dialect sentence kept). Full Vitest 1304 passed / 10 skipped / 0 failed, core+proxy-lib tsc pass, bundle carries `M365_LEAN_TOOL_DESCRIPTIONS` and `M365_IMAGE_DIR`. Tag `daily-backup-20261206` = `b62603a`; 4141 PID 41212 -> 34484, `/health` 200, live chat `DEPLOY22_OK`. |
| Deploy 21 (2026-12-05, client family + upstream #172/#173) | COMPLETE | `66b4310`: every `request` and `upstream_http_error` observation now carries `client`, a coarse family taken from the user-agent's first token (`hermes`, `pi`, `onerig`, `openclaw`, `opencode`, `claude-code`, `codex`, `curl` or `other`; blank stays absent) and never the header itself, so the two questions still open — which client a 502 burst belonged to and which client sends a 21-tool request — stop being unanswerable. Three RED tests (two on the classifier, one on the observation allowlist) then GREEN, full Vitest 1295 passed / 10 skipped / 0 failed, core+proxy-lib tsc pass. Also merged upstream `edd13e8` (#172: the client gets the first reply when the re-ask's answer has no call; #173): our give-up gate read that answer's parse, so a refusal spoken there never reached H52/H53 — the answer's text goes back into `judged` (which only the give-up checks read) while `parsed` keeps the first reply, and our older "ordinary prose answer" expectation now asserts #172's rule. Live on 4141: `DEPLOY21_OK`, and two observations written by hand — one `client:"hermes"`, one `client:"pi"`. Tag `daily-backup-20261205` = `cc780c7`; 4141 PID 26172 -> 41212. |
| Deploy 20 (2026-12-03, body-header echo) | COMPLETE | `5c6a983`: a live `browser_exec` reply came back as "```browser_exec / code: js(...)" and the tool received "code: js(...)" as its code, so the snippet could never run — the same class as F1's `<command>` leak, for a body parameter. When the body's first line is exactly `<bodyParam>: ` followed by something, that echo is dropped; a body that merely mentions the word or holds an empty value is unchanged, and shell bodies get it for `command:` too. Three tests (browser body, shell body, three untouched shapes). Full Vitest 1288 passed / 10 skipped / 0 failed and core+proxy-lib tsc pass. Live on 4142 the same continuation request now returns `{"code":"js(...); page_info()"}` with the echo gone. Tag `daily-backup-20261203b` = `5c6a983`; 4141 PID 28636 -> 26172, `/health` 200, live chat `DEPLOY20_OK`. |
| Deploy 19 (2026-12-03, S44 upstream failure logging) | COMPLETE | `5dd57c7` logs why an upstream turn failed at both catch sites (`trunc(message, 200)`) and records a coarse class on the `upstream_http_error` observation: `timeout`, `auth`, `network`, `throttle`, `upstream` or `other`, derived locally so the message itself still never enters the observations file. Two tests: the classifier's six classes plus its fixed vocabulary, and the observation allowlist accepting `reason` while dropping everything else. Full Vitest 1285 passed / 10 skipped / 0 failed, core+proxy-lib tsc pass, bundle carries the new line. The November burst's own cause stays unknown — it predates this and its messages were never kept. Tag `daily-backup-20261203` = `5dd57c7`; 4141 PID 67648 -> 28636, `/health` 200, `/v1/quota` 200, live chat `DEPLOY19_OK`. |
| Deploy 18 (2026-12-01, tool-size telemetry) | COMPLETE | `9ce3a0f` records `tools_chars` (the request's tool array as JSON, a schema-cost number, never content) on the `request` observation, including the cached-429 path. Preceded by the Phase 15 retry-storm measurement: of 81 upstream 502s none was followed by another request in the same conversation within 60 s (2 of 81 across any conversation, against a 45% baseline), so the agent-client stream error mode has no measured basis and stays UA-gated; the 157 cached 429s already answer with `Retry-After`, `priority_access_exhausted` and the reset instant for free. One new observation test; full Vitest 1283 passed / 10 skipped / 0 failed and core+proxy-lib tsc pass. Tag `daily-backup-20261201d` = `9ce3a0f`; 4141 PID 22220 -> 67648, `/health` 200, live chat `DEPLOY18_OK`, and a two-tool request logged `tools: 2, tools_chars: 334`. External report: `runtime/reports/retry-storm-measurement.txt`. |
| Deploy 17 (2026-12-01, GET /v1/quota) | COMPLETE | `bb90574` records every `throttling.metering` block the session parses (`noteMeteredAllowances`) and exposes `GET /v1/quota`: the last map verbatim, one daily/weekly reading per metered budget with `observed_at`, and every priority-access wall in force with `resets_at`. Nothing is estimated: an unobserved budget is absent, an omitted side is `null`, and before the first metered turn the document is empty rather than zero (Decision 2, Phase 3). README documents the endpoint. Four RED/GREEN tests (`quota.test.ts`) plus a route test; full Vitest 1282 passed / 10 skipped / 0 failed and core+proxy-lib tsc pass. Live on 4142: empty before a turn, then Opus 40/75, Sonnet 5.5 80/150, GPT-6.1 and GPT-6.2 Sol 40/75 with a 48-key metering map after one `gpt-5.5-think-deeper` turn (two `claude-*` attempts returned an empty upstream response and spent nothing). Tag `daily-backup-20261201c` = `fb82a70`; 4141 PID 15548 -> 22220, `/health` 200, `/v1/quota` live, live chat `DEPLOY17_OK`. |
| Deploy 16 (2026-12-01, S43 capability gate) | COMPLETE | `e599763` reads the capability a first-person refusal names and checks it against the request's tools; a shell also covers file reading and writing, so the Phase 11 T3 reply keeps its full recovery. When the named capability is really absent, the handler answers once with a prompt that names the offered tools, records rule `H53-missing`, and stops; `M365_NO_CAPABILITY_GATE=1` restores the old path. Three RED tests became GREEN (accurate refusal = 1 re-ask, the same refusal with a shell = the existing 2, missing file writing named on its own); full Vitest 1275 passed / 10 skipped / 0 failed and core+proxy-lib tsc pass. Live on isolated 127.0.0.1:4142 with the exact six-tool pi shape, the model called `ls` on turn 0 both times, so the refusal itself did not reproduce and the gate has unit coverage only. Tag `daily-backup-20261201b` = `85d53d1`; 4141 PID 64856 -> 15548, `/health` 200, live chat `DEPLOY16_OK`. |
| Deploy 15 (2026-12-01, upstream 144 commits) | COMPLETE | Tag `daily-backup-20261201` = `5d10cfd`; `upstream/main` (`fb80ac5`, PR #171) merged into `dev/integration` as `563fc6f` (only `docs/hypotheses.md` conflicted: upstream §60-§67 first, our §46-§56 after); two merge defects fixed on top: `53f583e` reads a glued fence as two calls only when both names are shell tools (our S3/F1 split vs upstream's #139 `:::::write_file` rule, see S46) and `a30ef8b` makes the new cert tests path-neutral and strips a script shebang before the test transform (`scripts/chathub-tones.test.mjs` never loaded, S47). `dev/integration` merged `--no-ff` into `daily` as `4aa7686`; install, build, full Vitest (1272 passed, 10 skipped, 0 failed) and core/proxy-lib tsc pass; the bundle carries `M365_WORK_IQ` and the shell-only split; 4141 PID 77252 -> 64856, `/health` 200, live chat `DEPLOY15_OK`. |
| Phase 17, Android automation | COMPLETE, A1-A5 PASS; MobileUse coordinate mismatch diagnosed | mobile-mcp passed element listing, Settings launch, one-level navigation, search input/result, and screenshot capture. MobileUse was inspected read-only and `.env` remained unchanged. Its Qwen3 parser does rescale 999x999 coordinates to the 2048x2732 device, but M365 renders the screenshot at 768x1024; treating that non-square image as normalized 999x999 produces the observed wrong Clock taps near (453,1116). Recommended client mapping uses the actual sent image dimensions: x/768*2048 and y/1024*2732, retaining 999 normalization only for backends that guarantee it. External evidence: `runtime/reports/phase17-summary.txt` and `runtime/reports/phase17-*`. Production 4141 was unchanged. |
| Deploy 2026-11-10 (12) | COMPLETE | Phase 16: image input keeps original pixel coordinates (`c507a69`; 2048x2732 and 1024x768 markers returned at scale 1.0000), browser acceptance B1-B4 PASS; supervisor added a 15 s timeout and 20 MB cap to the new HTTP image fetch (`4aa05c9`); `upstream/main` had no new commits; `daily` merged as `f40715c`, pushed; backup tag `daily-backup-20261110`; build, tsc green, Vitest 520 passed, 0 failed; bundle checked; 4141 PID 57840 -> 29996, `/health` 200, live chat `DEPLOY12_OK`. |
| Deploy 2026-11-09 (11) | COMPLETE | Phases 12-13: Windows acceptance kit, Windows phase-sweep, content-free reliability observations (`0f85d3f`, `0042195`, `97d073e`) plus `0b38be5` (summary-script shebang broke the CRLF production checkout); `upstream/main` had no new commits; `daily` merged as `2b94f49` and `bb8d827`, pushed; backup tag `daily-backup-20261109f`; build, tsc green, Vitest 517 passed, 0 failed; observations enabled in production; 4141 PID 24328 -> 57840 (an intermediate restart ran on a stale Nitro bundle, see S36), `/health` 200, live chat `DEPLOY11_OK`, `observations.jsonl` written with metadata only (no content). |
| Deploy 2026-11-09 (10) | COMPLETE | Hotfix: H52 accepted only sentence-initial unfinished-work statements; pi stopped on production with "Bu turda çalışma tamamlanmadı ... henüz yapılmadı" (`debug.log` line 240978, no recovery). Fix `a89a853` (up to three leading words), cherry-picked to `daily` as `a1cce74` because `dev/integration` HEAD carried Phase 13 RED tests; backup tag `daily-backup-20261109e`; build, tsc green, Vitest 511 passed; 4141 PID 56788 -> 24328, `/health` 200, live chat `DEPLOY10_OK`. |
| Deploy 2026-11-09 (9) | COMPLETE | Phase 11c: schema minimum/maximum validation and parameter descriptions in fenced contracts (`316d315`, `44a2828`, `531fbe3`), S31 timeout-unit fix; acceptance T1, T2, T4 PASS; `upstream/main` had no new commits; `daily` merged as `16c48e7`, pushed; backup tag `daily-backup-20261109d`; build, tsc green, Vitest 511 passed, 0 failed; 4141 PID 23988 -> 56788, `/health` 200, live chat `DEPLOY9_OK`. |
| Deploy 2026-11-09 (8) | COMPLETE | Phase 11/11b: parallel runtime-limit refusal recovery (`51ee88e`) and H53 structural capability-refusal recovery (`3549d2a`, `dfc4b20`); `upstream/main` had no new commits; `daily` merged as `b3355f9`, pushed; backup tag `daily-backup-20261109c`; build, tsc green, Vitest 507 passed, 0 failed; 4141 PID 7736 -> 23988, `/health` 200, live chat `DEPLOY8_OK`. |
| Deploy 2026-11-09 (7) | COMPLETE | S16 in-process log rotation (`961304f`, `bc1df74`, enabled in production at 100 MB) and wider H52 unfinished-work detection (`b9216e5`, S23); `upstream/main` had no new commits; `daily` merged as `e279384`, pushed; backup tag `daily-backup-20261109b`; build, tsc green, Vitest 502 passed, 0 failed; 4141 PID 60320 -> 7736, `/health` 200, live chat `DEPLOY7_OK`. |
| Deploy 2026-11-09 (6) | COMPLETE | Phase 8 H52 incomplete-work recovery (`68be4b9`, `7cf50c8`); S9 and S22 closed for the explicit forms; `upstream/main` had no new commits; `daily` merged as `8acee58`, pushed; backup tag `daily-backup-20261109`; build, tsc green, Vitest 499 passed, 0 failed; 4141 PID 27900 -> 60320, `/health` 200, live chat `DEPLOY6_OK`. |
| Deploy 2026-11-08 (5) | COMPLETE | Phase 7/7b tool argument validation (`1e57455`, fail-open `b8f812a`), S21 detector fix, Windows test fixes (`c30252b`); `upstream/main` had no new commits; `daily` merged as `8906531`, pushed; backup tag `daily-backup-20261108e`; build, tsc green, Vitest 497 passed, 0 failed; 4141 PID 55104 -> 27900, `/health` 200, live chat `DEPLOY5_OK`. |
| Deploy 2026-11-08 (4) | COMPLETE | Phase 4d H51 `e03b990` (first-turn and EN/TR capability-denial give-ups recovered); live G 2/2 (recovery 2x each), C 1/1; `upstream/main` had no new commits; `daily` merged as `ad4213b`, pushed; backup tag `daily-backup-20261108d`; build, tsc green, Vitest 484 passed with the 2 known Windows failures; 4141 PID 59484 -> 44764, `/health` 200, live chat `DEPLOY4_OK`. |
| Deploy 2026-11-08 (3) | COMPLETE | Phase 4c gate `db53d35` (parallel only with `M365_PARALLEL_TOOLS=1` and request flag); serial G 1/2 (G1 first-turn give-up before any tool use, no recovery path), C 1/1; parallel P PASS on second run (recovery, then 2 calls in one response, `PARALLEL_OK`); `upstream/main` had no new commits; `daily` merged as `f6297d7`, pushed; backup tag `daily-backup-20261108c`; build, tsc green, Vitest 480 passed with the 2 known Windows failures; 4141 PID 26156 -> 59484, `/health` 200, live chat `DEPLOY3_OK`. |
| Deploy 2026-11-08 (2) | COMPLETE | Phase 2g green (G 2/2, C 1/1, recovery 4x, no probe call, no fence leak); `upstream/main` had no new commits; `daily` merged `dev/integration` at `467b0cc` as `816bccc` and was pushed; backup tag `daily-backup-20261108b`; build and typecheck green, Vitest 470 passed with only the 2 known Windows failures; 4141 restarted (PID 14384 -> 26156), `/health` 200, live chat `DEPLOY2_OK`. Evidence: external `runtime/reports/deploy-20261108b-*`. |
| Deploy 2026-11-08 | COMPLETE | `upstream/main` had no new commits; `daily` merged `dev/integration` at `866039f` as `a3ed0ba` and was pushed; backup tag `daily-backup-20261108`; build, typecheck green, Vitest 467 passed with only the 2 known Windows failures; 4141 restarted (PID 16996 -> 14384), `/health` 200, live chat returned `DEPLOY_OK`. Evidence: external `runtime/reports/deploy-20261108-*`. |
| Phase 2e, give-up detector and H45 live recovery | COMPLETE, mixed live result | Detector fix `c9114be` is GREEN. On the pushed build, G ran twice with valid `--in`: 1/2 PASS, 8 and 2 terminal calls, give-up 2/2, detector/full-contract resend 2/2, and model continuation after resend 2/2. C passed 1/1 with two terminal calls and no recovery. Absolute debug ranges: G1 `9776-11421`, G2 `11422-12054`, C `12055-12479`. External evidence: `C:/Users/NecmiKural/projects/hermes-m365-development/runtime/reports/phase2e-summary.txt`. Port 4142 is closed; production 4141 remained healthy on PID 16996. |
| Phase 2f, G2 recovery-history analysis | COMPLETE | H46 shows one real pre-step inspection probe was preserved by full-history recovery; step 1 was not duplicated. Analysis only, no live test. |
| Phase 2b step 1, terminal rejection classification | COMPLETE | 46 terminal executions inspected across isolated and production logs: wrapper leak 1, adjacent-fence leakage 2, missing field 0, wrong type 0, PowerShell-in-POSIX 0, extra field 0. Report: `docs/plans/phase2b-terminal-argument-classification.md`; no live test. |
| Phase 4b, H49 parallel prompt diagnosis and framing fix | COMPLETE; historical live result confirmed by Phase 10 P FAIL | Commit `1138c58` removed proxy-owned singleton wording for parallel requests. Phase 10 again observed zero P calls and the singleton-runtime claim with the env gate enabled; superseding evidence: `runtime/reports/phase10-P-output.txt`. |
| Phase 4b, H50 false-success hypothesis | DOCUMENTED, no code | A success sentinel must not count as success until the requested calls and matching tool results are observed; future harness-only test proposed in `docs/hypotheses.md`. |
| Phase 4c, serial and parallel live gate | COMPLETE | Commit `db53d35`; serial G 1/2 and C 1/1, parallel P passed on its second run. Phase 4d confirmed the serial recovery path independently. External summary: `runtime/reports/phase4c-summary.txt`. |
| Phase 4d, H51 capability-denial recovery | COMPLETE | Exact curly-apostrophe RED regression, minimum unreadable-call recovery fix, five EN/TR false-positive cases, and ordinary unreadable-answer preservation. Focused tests, build, core/proxy-lib TypeScript pass; full Vitest has only the two known Windows path failures. Live parallel-off G 2/2 and C 1/1 passed on isolated `127.0.0.1:4142`; external summary: `runtime/reports/phase4d-summary.txt`. |

## Invariants

- Production checkout: `m365-proxy-daily`, branch `daily`, clean; the running
  bundle was built at deploy 28 (`6323cb9`) and every commit after it touches
  only this plan. Rollback tags: `daily-backup-20261207c` = `3a14f43`,
  `daily-backup-20261207b` = `c5a77c4`,
  `daily-backup-20261207` = `cdfc54e`,
  `daily-backup-20261206c` = `48775ea`,
  `daily-backup-20261206b` = `938a3d0`,
  `daily-backup-20261206` = `b62603a`, `daily-backup-20261205` = `cc780c7`,
  `daily-backup-20261203b` = `5c6a983`,
  `daily-backup-20261203` = `5dd57c7`,
  `daily-backup-20261201d` = `9ce3a0f`,
  `daily-backup-20261201c` = `fb82a70`, `daily-backup-20261201b` = `85d53d1`,
  `daily-backup-20261201` = `5d10cfd` and `daily-backup-20261113` = `7983e8b`. Parallel tool
  calls stay off unless `M365_PARALLEL_TOOLS=1`.
- Production runs `M365_LEAN_TOOL_DESCRIPTIONS=1` (2026-12-06, from
  `~/.config/opencode-m365/start-proxy.cmd`): tool descriptions are cut to 700
  characters for every client. A 21-tool Hermes turn logs `tools_chars: 28246`
  instead of 41,425; removing the one `set` line and restarting reverts it.
- Production port 4141 runs PID `98208` (deploy 28, started 2026-12-07; it
  changes on every restart, so read the current LISTENING PID and record it
  before a run) and returns HTTP 200.
- Rollback tags for the earlier deploys run from `daily-backup-20261110`
  = `bb8d827` back to `daily-backup-20261108` = `d4af8e34`;
  `git tag --list 'daily-backup-*'` lists every point.
- Production operations: `%USERPROFILE%\.config\opencode-m365\start-proxy.cmd`
  sets `M365_DEBUG=1` and `M365_LOG_MAX_BYTES=104857600` (in-process rotation
  to `debug.log.1`, S16) and `M365_OBSERVATIONS_FILE=observations.jsonl`
  (content-free reliability events, Phase 13; summary:
  `node scripts/observations-summary.mjs --file <path>`), so the proxy writes
  `debug.log` in that folder. The
  scheduled task `M365 Copilot Proxy Watchdog` runs `proxy-watchdog.ps1`
  every 2 minutes: if nothing listens on 4141 and the `M365 Copilot Proxy`
  task is not running, it starts that task; it rotates `debug.log` to
  `debug.log.1` above 100 MB; actions go to `watchdog.log`. Verified
  2026-11-08: killed PID 44764, watchdog restarted the proxy in 60 s (PID
  55104), `/health` 200, live chat OK. Backups of the original task XML and
  start script are in the external `runtime/reports/`.
- Development checkout: `dev/integration`. Preserve
  `feat/hermes-agent-integration` unchanged as the branch from which it was
  created.
- Live tests use only an isolated proxy on port 4142 and an isolated Hermes
  home/configuration.
- Port 4142 must listen only on `127.0.0.1`. A listener on `0.0.0.0` or `[::]`
  must be stopped before a live request.
- Stop at the first failure and classify the failing layer.
- Use RED, the minimum fix, then GREEN.
- Do not commit `.idea/`, `.github/copilot-instructions.md`, or
  `scripts/bench/phase-sweep-win.sh`.
- Use the user's Git identity and English commit messages. Do not add generated
  or co-author metadata.
- Production 4141 also serves pi, OpenClaw, the user's Hermes (including its
  Telegram gateway) and alook; never restart or reconfigure it. Never run
  `pnpm dev` on 4141.
- Health gate before and after every mutation: 4141 LISTENING PID equals the
  recorded PID, `GET http://127.0.0.1:4141/health` returns 200, and `daily` is
  clean at the recorded commit.
- Process IDs: Git Bash `$!` is not the Windows PID. Write the `netstat`
  LISTENING PID of `127.0.0.1:4142` to the PID file and stop only on PID-file
  equals listener PID.
- A live test may start only after `debug-4142.log` is shown to grow (for
  example after a `/health` request) and the isolated Hermes `base_url` is shown
  to be `http://127.0.0.1:4142/v1`. Always pass a valid `--in` directory.
- Classify harness, logging, or environment faults as INVALID RUN, never as
  FAIL.
- Run only one live M365 measurement at a time. The work account throttles
  after roughly 100-200 messages per hour (about 70 minutes); schedule heavy
  runs outside working hours and tell the user. Check processes and ports, not
  log freshness, before starting.
- Ask the user before opening a pull request, commenting on a PR or issue, or
  requesting a review.
- Never show API keys or tokens in reports.
- Do not link `node_modules` into a temporary worktree via a junction; install
  there with `pnpm install --frozen-lockfile` instead.
- Do not write to the user's databases and do not close open Office
  applications.
- Code, commits, PR text and documentation are in English; reports to the user
  are in Turkish.

## Phase 1: Complete the original E2E matrix

The original matrix comprises chat (A), one tool call (B), a tool loop (C),
error recovery (D), typed arguments (E), strict streaming (F), a long chain
(G), and a separate parallel probe (P).

Phase 1 results are A-G PASS. Test P is **NOT TESTED (inconclusive)**. The model
made no tool call and claimed the terminal tool was unavailable despite tools
being present. The request did not reach parsing, execution, history handling,
or the parallel-call layer, so the run says nothing about parallel support.

Strict streaming proved that the first character was not repeated, streamed
tool arguments assembled into valid JSON, finish reasons were `stop` and
`tool_calls` as appropriate, and `stream_options.include_usage` produced an
event. Standard token counts were zero; no estimated values may replace them.

The long-chain run completed eight sequential terminal calls and returned
`LONG_CHAIN_OK:8`.

Contract items from the original prompt to record with evidence in the final
report: `POST /v1/chat/completions`, streaming/SSE, `tools` and `tool_choice`,
`assistant.tool_calls`, `role=tool` with `tool_call_id`, the `developer` role,
and `stream_options`.

### Final report format

Every phase-closing report uses the original format: Hermes version/commit,
proxy version/commit, base URL, model, Hermes provider config (no secrets);
PASS/FAIL for plain chat, single tool call, multi-step tool loop, error
recovery, typed arguments (PASS/FAIL/NOT APPLICABLE), streaming, long chain,
and parallel tool calls (PASS/FAIL/NOT TESTED); the first failing
request/response difference; relevant log lines; root cause; a Hermes
reliability verdict given separately for chat only, simple agent tasks, and
long coding-agent tasks; and the smallest proposed fix.

## Phase 2a: Give-up detection

### Hypothesis

The English response, “I can't execute terminal commands in this session
because no terminal tool is enabled,” and the Turkish response, “Terminal aracı
bu oturumda etkin değil...”, escaped the existing give-up patterns even though
the request contained tools. Candidate causes are pattern vocabulary and
grammar coverage, language coverage, or a handler path that does not invoke the
detector in Hermes tool mode.

Record the hypothesis in `docs/hypotheses.md`, add a failing unit test covering
the two observed strings and narrow equivalent variants, confirm RED, apply the
smallest detector correction, and confirm GREEN. Avoid broad patterns that
would match documentation describing legitimately disabled tools.

Verification:

- `pnpm build`
- `npx vitest run`, accounting explicitly for only the two known upstream
  Windows failures
- `npx tsc --noEmit -p packages/core`
- `npx tsc --noEmit -p packages/proxy-lib`

Then commit and push the focused change.

## Isolated E2E verification

Start one isolated proxy on port 4142, explicitly bound to `127.0.0.1`, and
verify the actual listener address before sending any request. Use an isolated
Hermes home/configuration and do not modify Hermes source.

Retry test P with exactly two independent read-only calls. Capture:

- the request's `parallel_tool_calls` value;
- whether one assistant message contains at least two tool calls;
- whether Hermes executes both calls;
- whether both results return to history with the correct `tool_call_id`.

If the give-up is fixed but the request still does not reach parallel
execution, diagnose the precise blocking layer. Keep parallel execution
disabled by default until evidence supports enabling it.

The first Phase 2 test P attempt is an **INVALID RUN**, not an upstream
give-up result. Its harness passed an empty value to `--in`; Hermes exited 2
with `argument --in: expected one argument`, sent no proxy request, and
produced an empty debug range. A valid retry must pass an explicit working
directory (or use the successful test C invocation shape) before any parallel
or give-up conclusion is drawn.

The logging-off retry at 20261105-022438 is also an **INVALID RUN**. Its
usage record shows the custom provider completed two API calls, but the
configured debug log was not active, so the proxy path and retry behaviour
cannot be proved from that run.

The valid 20261105-025055 run is **FAIL** with three Phase 2 findings:

- **F1, argument wrapper leak:** the terminal command reached the handler as
  `<command>\npwd\n</command>` at absolute debug line 3006. This is the first
  Phase 2b terminal-argument rejection case.
- **F2, single-tool-per-message claim:** the model said this runtime permits
  only one tool call per assistant message. Whether that comes from the proxy
  prompt or protocol is part of the parallel-call investigation.
- **F3, retry gap:** commit `67e8f6a1272c33886a3124432de9f6e9087042dd`
  did not classify that sentence as confabulation, so no forcing retry ran.

The independent C regression passed with two real terminal calls. G failed:
two adjacent terminal fences were emitted, the parser/execution path acted on
one malformed combined command, and the model then gave up. Port 4142 was
stopped only after PID-file/listener equality was verified.

## Later phases

### Phase 2b: Terminal argument rejection

The most valuable reliability fix. Start from F1 (`<command>...</command>`
wrapper leak, debug line 3006) in `docs/hypotheses.md`.

1. Collect rejected or malformed terminal calls from the debug logs (the
   production 4141 log may be read, never written) and classify them: missing
   field, wrong type, wrapper leak, PowerShell syntax on a POSIX shell, extra
   field.
2. RED tests, then the minimum proxy fix: argument normalisation that keeps
   required fields and respects `additionalProperties: false`; on a validation
   error, return the error to the model once and allow one correction attempt,
   behind a kill-switch environment variable (in the style of
   `M365_NO_FENCE_RETRY`).
3. Isolated Hermes configuration only (no Hermes source change): state in the
   terminal tool guidance that the host is Windows with a POSIX Git Bash shell
   and PowerShell syntax must not be used.
4. Re-run the Phase 1 matrix on isolated 4142 and compare the rejection rate
   before and after.

### Phase 3: Token usage telemetry

Inspect documented and captured upstream frames for real usage fields. Map only
real upstream values to OpenAI usage, including the final streaming usage
chunk. Do not estimate standard or extension fields.

**Decision (2026-11-08): real usage unavailable upstream.** The inspected
documentation and `debug-4142.log` expose messages, turn counts, classifier
scores, content origin, message-quota counters, optional priority-access turn
allowances, and telemetry timestamps, but no real input/output/total token
count. Therefore no code or live 4142 test is added, and the existing OpenAI
usage values remain unchanged. See `docs/hypotheses.md` H48 and external
`runtime/reports/phase3-upstream-usage-inventory.txt`.

### Phase 4: Parallel tool calls

Determine whether the limitation is in Hermes request generation, Hermes
execution/history handling, M365 tool selection, proxy parsing, or another
layer. Pursue a compatible path unless evidence shows a fundamental M365
constraint. Use read-only tools for live probes.

### Phase 5: Contribution review

Review relevant implementations for reusable ideas, considering licence,
protocol, authentication, streaming, tools, usage, retries, and Windows
behaviour.

Watch-list:

- https://github.com/AlenPelin/m365-copilot-proxy
- https://github.com/cramt/m365-copilot-proxy/pull/46
- https://github.com/cramt/m365-copilot-proxy/pull/90
- https://github.com/kuchris/m365-copilot-openai-proxy
- https://github.com/MurasameCyan/Ciallo-Ms-365-OpenAI-Proxy-Docker
- https://github.com/HEXUXIU/M365-Copilot2API
- https://github.com/faprikaa/augloop-copilot-proxy
- https://github.com/suimi8/augloop-copilot-proxy
- https://github.com/KilimcininKorOglu/M365Bridge

Output: a table of concrete ideas that can feed Phases 2b-4.

### Phase 6: Maintenance candidates

Authorised work on `dev/integration`; each item is confirmed with the user
before starting:

- Fix the two upstream tests that fail on Windows because of POSIX path
  assumptions: `log.test.ts` and `scripts/bench/turn-budget.test.mjs`.
- Windows phase-sweep adaptations (`owns_port`, a port check instead of
  `kill -0`, stopping via `Get-NetTCPConnection`).
- Restart-on-crash for the autostart scheduled task: DONE 2026-11-08 by a
  watchdog task (see Invariants). A task-level `RestartOnFailure` policy was
  not used because it does not cover a process that exits after a
  successful start.
- Apply the upstream merge routine when upstream/main moves
  (`git merge --no-ff --no-commit upstream/main`, no rebase or force push;
  upstream sections first in `hypotheses.md`, ours renumbered after). If an upstream pull
request is later warranted, create its focused topic branch by cherry-picking
the relevant commits from `dev/integration`; do not develop it separately in
advance.

### Phase 7: Tool argument schema validation

Source: Phase 5 review, idea 2 (`docs/plans/phase5-inspiration-review.md`).
After fenced argument parsing and before `tool_calls` are returned, check the
arguments against the request's tool JSON schema (required fields, scalar
types, `additionalProperties: false`). Coerce only lossless cases (for
example `"30"` to `30` for an integer field); on a real violation, ask the
model once to correct the call with the validation error, behind a kill
switch. Use what the codebase already has before adding a dependency. RED
tests first; live G x2 + C x1 for regression; one malformed-argument live
case if it can be provoked.

Status: COMPLETE. Validation now runs after fenced parsing and before tool
calls are returned. Required fields, scalar types, and
`additionalProperties: false` are enforced; only lossless scalar conversions
are accepted. A genuine violation receives one correction request; if the
corrected response is still invalid or omits the tool call, validation fails
open by returning the original parsed calls after lossless conversions.
Set `M365_NO_ARG_VALIDATION=1` to bypass validation. Serial, parallel, JSON,
and SSE RED tests cover missing, wrong-type, extra-field, conversion,
unchanged-valid, kill-switch, whole-batch retry, and the one-retry bound.
Build, full Vitest
(494 passed, 6 skipped), and core/proxy-lib TypeScript checks pass. On
loopback-only 4142, C passed with two calls, G passed twice with eight calls
each, and a malformed timeout was provoked and corrected. Evidence is under
the external absolute `runtime/reports/phase7-*.txt` path.

### Phase 10: Close Phase 2b and refresh Status

Phase 2b steps 1-2 are covered by the classification report and Phase 7.
Remaining: (a) isolated Hermes configuration only (no source change): add
terminal tool guidance that the host is Windows with a POSIX Git Bash shell
and PowerShell syntax must not be used; (b) re-run the Phase 1 matrix (A-G,
P with `M365_PARALLEL_TOOLS=1`) on isolated 4142 and compare malformed or
rejected terminal calls before (classification report: 3 of 46) and after;
(c) refresh stale Status rows (Phase 1 P, give-up finding, early INVALID or
FAIL rows) so each row states its current outcome and pointer.

### Phase 11: General-agent acceptance

The Goal names real work, not only probes. Run a realistic task set through
Hermes on isolated 4142 (one live measurement at a time, throttled):
repository discovery and summary, a small code fix with a test in a scratch
copy, a skill-driven task, a CSV data analysis with a chart, and a Word and a
PDF document. Record per task: PASS/FAIL, tool calls, recoveries, give-ups,
malformed calls and wall time. Every failure becomes an Issue tracker row;
model-independent ones are fixed in follow-up phases.

### Phase 12: Windows acceptance kit and phase-sweep

Status: COMPLETE. `scripts/windows/` now provides independently usable,
parameterized start, listener verification, real API smoke test, stop, and
Scheduled Task planning or installation steps. Every public script requires a
safe non-production port, rejects 4141, and defaults to loopback-safe behavior.
Task installation is WhatIf-only unless `-Apply` is supplied, and its default
task names are separate from production.

The committed `scripts/bench/phase-sweep.sh` now detects Windows listeners with
`Get-NetTCPConnection`, checks ownership by port instead of `kill -0`, converts
Git Bash paths before invoking PowerShell, and uses the guarded Windows stop
script for the real proxy. Existing POSIX `kill`, `wait`, `ss`, `lsof`, and
`netstat` behavior remains intact. `scripts/bench/phase-sweep-win.sh` was not
changed.

Isolated 127.0.0.1:4142 acceptance passed start, listener and health
verification, `/v1/models`, chat sentinel, strict stop, closed-port proof, and
Scheduled Task WhatIf. A Windows mock phase sweep passed 1/1 and closed its
listener. Build, full Vitest (511 passed, 6 skipped), and core/proxy-lib
TypeScript checks pass. Production 4141 remained healthy and unchanged; final
4142 listener count is zero. Evidence:
`runtime/reports/phase12-windows-acceptance.txt`,
`runtime/reports/phase12-phase-sweep.txt`, and
`runtime/reports/phase12-validation.txt`.

### Phase 13: Reliability and quota observations

COMPLETE. Opt-in `M365_OBSERVATIONS_FILE` JSONL recording uses strict
per-event allowlists, hashed conversation identifiers, and the existing
one-backup size-rotation policy. Request, recovery, recovery result,
final-without-tool, argument validation, upstream HTTP error and genuine 429,
fallback-model, and priority-quota decision points are instrumented.
`scripts/observations-summary.mjs` supports `--file` and `--since`.

Build, full Vitest (517 passed, 6 skipped), core/proxy-lib TypeScript checks,
and summary fixture tests pass. Isolated `127.0.0.1:4142` acceptance passed G
once and C once. The 17 live events contained only allowlisted metadata and
passed explicit checks for prompt, response, command, path, key, known-secret
sentinel, tool-argument, and tool-result absence. Debug logging grew during
the run; 4142 was stopped; production 4141 remained unchanged. Production
observation enablement remains deferred to deployment. External evidence:
`runtime/reports/phase13-verification.txt`,
`runtime/reports/phase13-live-results.txt`,
`runtime/reports/phase13-observations-summary.txt`, and
`runtime/reports/phase13-observations-safety.txt`.

### Phase 16: Image input and browser automation

Status: COMPLETE. OpenAI `image_url` parts in user and tool-result content
arrays are forwarded. Data URLs retain their original bytes; HTTP(S) image
URLs are now fetched once, validated as images, converted byte-for-byte to
data URLs, and uploaded to M365 as `ImageFile` annotations. PNG IHDR
dimensions are supplied as explicit model context, with coordinates requested
in the original pixel coordinate system. No proxy resize path exists.

RED/GREEN coverage includes tool-result arrays, HTTP image fetching, dimension
extraction, and preservation of synthetic 2048x2732 and 1024x768 PNGs.
Isolated live requests through 127.0.0.1:4142 returned the expected marker
centres, 1536,2049 and 768,576, for x/y scale ratios of 1.0000. If a future
MobileUse run still shows upstream scaling, send a known-size image and map
coordinates back using original_width/sent_width and
original_height/sent_height.

Browser acceptance used a fresh headless Chrome profile, local static server,
dedicated CDP port 9444, and isolated proxy 4142. B1 page reading, B2 form
submission, B3 screenshot capture and amber-panel description, and B4 link
navigation all passed in one bounded `browser_exec` call. The isolated
services were stopped and production 4141 remained healthy and unchanged.
Evidence: `runtime/reports/phase16-image-audit.txt`,
`runtime/reports/phase16-red-test.txt`,
`runtime/reports/phase16-browser-acceptance.txt`, and
`runtime/reports/phase16-summary.txt`.

### Phase 17: Android automation

pi already has mobile-mcp configured against emulator `emulator-5554` and
MobileUse installed at `C:/Users/NecmiKural/tools/mobile-use` with
`VLM_BASE_URL` pointing at 4141. Run Android acceptance through the proxy
using mobile-mcp's accessibility tools (not shell intents): list elements,
open Settings, navigate one level, type into a search field, take and
describe a screenshot. Then re-test the MobileUse VLM path for coordinate
scaling after Phase 16. Never install apps or change device settings beyond
the test; the emulator only.

### Phase 15: Contribution review, second round

Evaluate the remaining Phase 5 ideas (4-10) against the current code, and
re-scan upstream `main` and the watch-list for changes since the first review
(new features, fixes, tool/vision/streaming handling). Output a prioritised
backlog with effort, benefit and licence notes for the user to choose from.

Status: COMPLETE, candidates only. No implementation was made. The prioritised
shortlist is Anthropic Messages/OpenAI Responses compatibility, a quota endpoint
using real observed counters, in-band streaming error classification, and
expanded snapshot/delta reconciliation fixtures. `upstream/main` had no new
commits. See external `runtime/reports/phase15-contribution-candidates.txt`.

### Phase 14: Production observation analysis

After at least a day of production traffic, summarise `observations.jsonl`
(and the debug log where needed): request volume, recovery rate by rule,
recoveries that still ended without a tool call, argument repairs, 429s and
fallbacks. Every uncaught give-up wording becomes an Issue tracker row.

Status: COMPLETE. The 206-event window contained 202 requests and two H51
recoveries, both returning tool calls. No recovery-without-tool, argument-repair,
observed 429, fallback, or uncaught give-up event was found. The Turkish
unfinished-work response found in the debug log was followed by a recorded,
successful H51 recovery, so it did not require a new Issue tracker row. See
external `runtime/reports/phase14-summary.txt`.

## Issue tracker

Stalls and wrong turns of the worker agent (pi, which itself runs through
production 4141) and of Hermes, plus unplanned bugs and gaps found along the
way. Class: `proxy` = model-independent proxy bug, `integration` = missing
integration behaviour, `ops` = production operations or tooling, `worker` =
worker harness or briefing issue, `model` = model behaviour only.

| ID | Observed | Class | Status |
|---|---|---|---|
| S1 | Follow-up (delta) turns lost the tool contract; model said it has no tools | proxy | FIXED H45 (`35722f1`) |
| S2 | Forcing probe after a give-up executed an extra real tool call | proxy | FIXED H46 (`1244d69`) |
| S3 | Adjacent fences leaked header lines into the first command | proxy | FIXED H47 (`7271d58`) |
| S4 | `<command>` wrapper leaked into the shell command | proxy | FIXED F1 (`873f1de`) |
| S5 | First-turn give-up (no tool call yet) was not recovered | proxy | FIXED H51 (`e03b990`) |
| S6 | Turkish capability denial ("terminal erisimi yeniden etkinlestirilmeli") stopped pi on production | proxy | FIXED H51 (`e03b990`) |
| S7 | Model reports a success sentinel without running the requested calls | integration | OPEN in harness/integration; H50 Phase 8 review confirms the proxy cannot safely validate task-specific call counts or sentinel semantics |
| S8 | In parallel mode the model claims "one tool call per turn" | model | OPEN, recovery mitigates; parallel stays env-gated |
| S9 | pi ends its turn with "work not completed" while steps remain and no capability claim is made | proxy | FIXED H52: explicit EN/TR incomplete-work summaries after a tool result enter H51 recovery |
| S10 | pi ran an unbounded whole-disk `find` and blocked for 48 min | worker | MITIGATED by brief rule (timeouts, no disk scans) |
| S11 | pi started the isolated proxy without the script; it bound 0.0.0.0:4142 | worker / proxy | WONTFIX (user decision 2026-11-09): production bind stays as is; isolated 4142 stays on 127.0.0.1 via the start script |
| S12 | pi wrote reports into the repository `runtime/` folder and committed them | worker | MITIGATED by absolute report paths in briefs |
| S13 | Debug log truncates prompts at 1000 chars, hiding the source of model claims | integration | NOTED: use `M365_TRACE` for full-prompt captures |
| S14 | Production wrote no debug log (stale since 2026-11-05), so real pi failures were invisible | ops | FIXED 2026-11-08: `M365_DEBUG=1` in `start-proxy.cmd` |
| S15 | Proxy stayed down after a crash until the next logon | ops | FIXED 2026-11-08: watchdog task |
| S16 | Debug log has no size limit or rotation | ops | FIXED: in-process size limiting and rotation implemented and covered by tests (`8208213`..`bc1df74`) |
| S17 | Hermes sends `parallel_tool_calls=true` on every request, so request-flag opt-in turned parallel mode on for all Hermes traffic | integration | FIXED `db53d35`: env gate `M365_PARALLEL_TOOLS=1` |
| S18 | Two tests failed on Windows because of POSIX path assumptions | proxy | FIXED `c30252b` |
| S19 | Upstream gives no token counts; usage is always 0 | integration | NOTED H48: no estimates by decision |
| S20 | Isolated harness passed an empty `--in`, producing false give-ups | worker | FIXED in harness; brief rule: always a valid `--in` |
| S21 | First Phase 7 C attempt claimed no terminal access and made zero calls; a fresh isolated run succeeded with two calls | proxy | FIXED Phase 7b: `phase7-c-attempt1-debug.txt:48-50` shows exact reply "terminal execution isn’t available" followed by no retry; detector required the word `tool`. Exact RED fixture and minimum detector pattern added. |
| S22 | Phase 7b live runs were stochastic: the first G run stopped after two calls with `LONG_CHAIN_INCOMPLETE:2`; the first G2 attempt still ended in a capability denial after recovery, while immediate reruns passed with eight calls | proxy / model | FIXED H52 for the explicit incomplete sentinel; H51 continues to mitigate stochastic capability denials. Phase 8 G passed 3/3. |
| S23 | Production stopped after a tool result with an explicit Turkish unfinished-work summary that listed pending Phase 9 work (`debug.log:74697`) | proxy | FIXED: narrow H52 incomplete-statement plus remaining-work detection after tool results; exact production regression and EN/TR variants pass; external `runtime/reports/phase9-h52-coverage.txt` |
| S24 | Phase 10 P repeated the one-tool-call-per-turn claim with `M365_PARALLEL_TOOLS=1` and made zero calls | model | OPEN; confirms S8 remains reproducible. Evidence: `runtime/reports/phase10-P-output.txt` and `runtime/reports/phase10-P-debug.txt` |
| S25 | The Phase 10 runner used Git-Bash-translated `taskkill.exe //PID`, failed to stop 4142, and lost the PID file during cleanup | worker | FIXED in the external runner with `MSYS_NO_PATHCONV=1 taskkill.exe /PID`; listener/PID equality was rechecked and 4142 was closed before reporting |
| S26 | Phase 11 T1 made one read call, then claimed terminal output could not be retrieved reliably and skipped the required repository assessment | integration | FIXED in Phase 11c: the prior prompt supplied `timeout: 120000`, which Hermes interprets as seconds and promotes beyond its 600-second foreground limit. With seconds-based guidance and the corrected contract, T1 passed in one foreground call and produced a source-grounded assessment. Zero malformed calls and zero genuine HTTP 429. Evidence: `runtime/reports/phase11c-T1-*` and `runtime/reports/phase11c-rootcause.txt`. |
| S27 | Phase 11 T2 treated a foreground `npm test` result as an inaccessible background process, stopped after one call, and left the known bug unfixed | integration | FIXED in Phase 11c: the apparent background behavior came from the same millisecond-versus-seconds timeout mismatch. With `timeout: 30` guidance, T2 used two foreground calls, fixed `calc.js`, and left `node --test` green. Zero malformed calls and zero genuine HTTP 429. Evidence: `runtime/reports/phase11c-T2-*` and `runtime/reports/phase11c-rootcause.txt`. |
| S28 | Phase 11 T3 completed the required skill task, then claimed file writing was unavailable for an extra evidence-file request | proxy / model | FIXED H53 for the exact refusal shape; structural positive and false-positive fixtures pass, and eligible replies enter the existing bounded H51 recovery flow. The original T3 task already passed. |
| S29 | Phase 11 T5 found installed pandoc but first refused file generation; an explicit retry created DOCX without the required PDF | model | FIXED in Phase 11b acceptance: isolated rerun made one terminal call and produced validated non-empty DOCX (10,501 bytes) and PDF (52,586 bytes) using existing pandoc/PDF tooling, with no installation, malformed call, recovery, or HTTP 429. |
| S30 | Phase 11's first local depth-1 clone used `file:///C:/...`; Git Bash translated it to `/C:/...` and setup failed before any live request | worker | FIXED in the run by cloning from the quoted `C:/...` repository path; classified INVALID RUN |
| S31 | Phase 11b prompts used `timeout: 120000` as milliseconds, while Hermes defines timeout in seconds and changes values above its 600-second foreground maximum into real background processes | integration | FIXED in Phase 11c: JSON Schema numeric bounds are enforced, fenced tool contracts retain parameter descriptions, and isolated `runtime/work/AGENTS.md` states that timeout is seconds, foreground maximum is 600, and omission is preferred unless needed. Hermes source was read only. Root-cause evidence: `runtime/reports/phase11c-rootcause.txt`. |
| S32 | PowerShell unwrapped a single listener object returned by a helper, so `.Count` failed during the first Windows acceptance start | ops | FIXED in Phase 12: listener helper results are wrapped at call sites for reliable zero, one, or many handling; parser and self-tests pass. |
| S33 | The first smoke assertion required an exact model reply even though the service may wrap the requested unique sentinel in brief prose | integration | FIXED in Phase 12: the smoke test requires the unique sentinel to be present without logging response content or credentials. |
| S34 | Git Bash paths passed directly to PowerShell broke Windows phase-sweep shutdown, and drive-letter archive paths were incorrectly prefixed with the repository path | worker / ops | FIXED in Phase 12: Windows paths use `cygpath`, drive-letter paths are recognized as absolute, and listener ownership is proven before shutdown. Mock sweep evidence: `runtime/reports/phase12-phase-sweep.txt`. |
| S35 | H52 required the unfinished-work statement to open the sentence; production pi stopped on "Bu turda çalışma tamamlanmadı ... henüz yapılmadı" without recovery | proxy | FIXED `a89a853` (hotfix deploy 10) |
| S36 | The legacy external 4142 launcher hard-coded an obsolete production PID and daily commit, so its safety gate rejected the first Phase 13 start before opening 4142 | ops | MITIGATED for Phase 13 by deriving the current healthy production PID and clean daily commit, patching only a temporary launcher copy, and retaining the original script unchanged. The successful run proved 127.0.0.1-only binding, debug growth, strict shutdown, and unchanged production. A future launcher cleanup should replace hard-coded identity with an explicit captured baseline. |
| S36 | Summary script shebang plus `core.autocrlf=true` broke the Vitest suite only in the production checkout; and one production restart ran before the final Nitro bundle, so observations were silently missing | ops | FIXED `0b38be5`; deploy procedure: rebuild, confirm the bundle contains the change, then restart and check the live effect |
| S37 | HTTP(S) OpenAI `image_url` inputs reached the data-URL-only M365 upload path and failed instead of being forwarded | proxy | FIXED Phase 16 (`c507a69`): fetch once, validate image content type, preserve bytes, convert to a data URL, and cover with RED/GREEN tests |
| S38 | M365/browser continuation turns omitted `browser_exec` after the first successful call, preventing a multi-call browser workflow | integration | OPEN; Phase 16 acceptance used one bounded `browser_exec` call as a harness workaround and recorded the behavior in the external browser report; 2026-12-03 attempt: a synthetic continuation (one `browser_exec` tool, a synthetic page_info tool result, then "click id=go") DID produce a second `browser_exec` call on 4142, so the gap is not a lost tool contract in delta turns — it needs the real pi harness to reproduce |
| S39 | Two early browser acceptance attempts rejected valid page state because generated assertions mishandled `rgb(255, 204, 51)` and surrounding text whitespace | model / worker | MITIGATED in the final run with exact computed-color comparison and trimmed text; final B1-B4 acceptance passed |
| S40 | Phase 16 added proxy-side HTTP image fetching without a timeout or size limit; on the 0.0.0.0 production listener a slow or huge URL could stall or bloat the proxy | proxy | FIXED `4aa05c9` (15 s timeout, 20 MB cap) |
| S41 | Worker and isolated agent stopped on a naming difference (AVD name vs adb serial) instead of verifying it; the supervisor brief named the serial, which made the stop look correct | worker | MITIGATED: briefs now say to verify ambiguity, pick the safest path, record it and continue; name devices by what the tool shows |
| S42 | Production `priority_access_exhausted` 429s returned before contacting M365 were not written to `observations.jsonl` (last event 01:48, 429s at 02:10) | proxy | FIXED: the cached early-return path records `request`, `throttle`, and `priority_quota` with zero remaining before returning 429; RED/GREEN regression proves no M365 turn |
| S43 | 2026-11-30: a full-mode request with six tools answered "I can't modify or test the repository because the file and command-execution tools described in the task are not available in this runtime"; both H53 full-history recoveries returned the same refusal reworded and the turn ended with no tool call (`debug.log` 456957, 456968, 457019) | proxy | FIXED 2026-12-01 (`e599763`, deploy 16). The refusal was accurate: onerig's pi lane offers read/grep/find/ls/edit/write and no shell (captured in `onerig` `crates/onerig-core/tests/fixtures/pi/task.jsonl`), so two blind re-asks could only spend turns. `missingCapabilities()` now names the absent capability and the handler answers once with the offered tools |
| S44 | 81 upstream 502s reached clients as `upstream_error`, 75 of them on 2026-11-18..2026-11-21; the proxy recorded only the status and logged no cause | integration / ops | FIXED for diagnosis 2026-12-03 (`5dd57c7`, deploy 19): both catch sites log the truncated reason and record a coarse class (`timeout`/`auth`/`network`/`throttle`/`upstream`/`other`) on the observation. The historical burst's cause remains unknown and cannot be recovered |
| S45 | Deploy 14 (2026-11-22 02:22:29, 198 commits) shipped with no Status row, no `daily-backup-*` tag and no Invariants update | ops | FIXED 2026-12-01: recorded retroactively, `dev/integration` re-baselined, and deploy 15 took `daily-backup-20261201` before the merge |
| S46 | The upstream #139 rule (a fence glued to the next opener, ``````write_file, is one unreadable call) and our adjacent-fence split (S3/F1: the same shape as two calls) disagreed on the same line; both hunks merged cleanly in text and the merged suite failed on `fenced.test.ts` | proxy | FIXED `53f583e`: the split now runs only when the open block and the glued opener both name a shell tool, so terminal calls keep the S3/F1 fix and a write or edit is asked about again instead of being guessed |
| S47 | Two new upstream tests are POSIX-only on Windows: `client-cert.test.ts` compared `/certs/...` literals against `C:\certs\...`, and `chathub-tones.test.mjs` never loaded because Vite handed its `#!` line to V8 (`SyntaxError: Invalid or unexpected token`) | proxy | FIXED `a30ef8b`: the cert tests compare `resolve()` of the same path and a `pre`-transform plugin in the `unit` project strips a leading shebang (11 tests now run) |
| S48 | A live `browser_exec` continuation returned "```browser_exec / code: js(...)": the model copied the body parameter's own header into the body, and the tool received "code: js(...)" as its code, which cannot run | proxy | FIXED `5c6a983` (deploy 20): a leading `<bodyParam>: ` echo is dropped from the body, shell `command:` included, with three tests; live on 4142 the same request now yields `js(...)` |
| S49 | The `tools-chars` report built its verdict from the requests that carry `tools_chars` only, so the pre-deploy-18 traffic vanished: it reported "no request above the 12-tool ceiling" while the same 14-day window held 12 requests with 21 tools, and the candidate 3-vs-4 decision was being read off that number | tooling | FIXED 2026-12-05 in `~/.hermes/scripts/tools-chars-report.py`: every request in the window is counted, char statistics stay on the measured subset, and a window whose above-ceiling requests were never measured is reported as an open question rather than as "none" |
| S50 | Upstream #172 stopped passing on the re-ask's answer, and our H52/H53 gate read that answer's parse: a refusal spoken in the answer ("I can't execute the requested terminal calls because no terminal tool is available") no longer reached the recovery path, so a first-turn pi give-up got no forcing recovery at all | integration | FIXED `e0e6e7a`: the answer's text goes into `judged`, which only the give-up checks read, while `parsed` keeps the first reply that goes out; our older expectation for an ordinary prose answer now asserts #172's rule (the client gets the first reply) |
| S51 | Upstream `4aa827a`'s new `chat-images` test built its expected path with `new RegExp('^' + dir + '/...')`: on Windows `dir` holds unescaped backslashes and `join` uses `\`, so the test failed on this host for reasons unrelated to the change | integration | FIXED `7dccfad`: the assertion compares `dirname(path)` to `dir` and matches `basename(path)` against the file-name pattern |
| S52 | `shellDialect` read a description that rules PowerShell out ("runs commands through bash (git-bash / MSYS), NOT PowerShell or cmd.exe") as a PowerShell claim, so a Git Bash shell was framed as PowerShell; leaning made it worse by cutting that sentence away, leaving no dialect at all | proxy | FIXED `80baea5` (deploy 23): a negated mention reads as evidence for the other dialect when the description names one, and `leanToolDescription` keeps the dialect sentence when its cut would drop it. Live on 4142 the same 21-tool Hermes request that answered `Get-ChildItem -Force` answered ```bash with `ls -la` |
| S53 | Enabling a new env var in `start-proxy.cmd` by inserting LF-only lines into a CRLF batch file left the flag silently off: cmd.exe merged the bare-LF `set` with the next line, so the proxy started with the variable unset and the first production check still logged `tools_chars: 41425` | ops | FIXED the same hour by normalising the file back to CRLF; the restarted PID then logged `28246`. Any edit to that `.cmd` must keep CRLF endings |
| S54 | `storage.test.ts`'s competing-writer loop flaked once on Windows: the reader's `readFileSync` hit `EPERM` from the rename that publishes the snapshot, so a correct implementation failed the suite | ops | FIXED in `ac9ddf3`: the read retries `EPERM`/`EBUSY`/`EACCES`/`ENOENT` up to 50 times and still asserts every read is one whole snapshot; three consecutive runs of the file are clean |
| S55 | Three suites that import the real auth/model modules (`agent-cache`, `cache-persistence`, then `auth` and `edge-auth`) timed out at the 5 s default during full parallel runs while each file passed alone: the box competes with the running proxy and the browser sessions | tooling | FIXED `604c41c` + `testTimeout: 60_000` in `vitest.config.ts`'s unit project: 5 s flaked intermittently and 20 s still did once on a double run, while the ceiling only matters when a test really hangs; the per-file overrides were folded into it |
| S56 | The 4142 acceptance launcher defaulted its code-under-test checkout to `hermes-m365-development/m365-copilot-proxy`, a third clone inside the external folder that nobody pulls: it sat at `9e6b58d` (2026-11-13) while the real branch was at `604c41c`, so a script-launched acceptance would have reported November code as current; its gate also pinned production to PID 23988 and `daily` to `b3355f9` | tooling | FIXED 2026-12-06: the default is the dev clone in `projects/`, the gate reads the live production PID and HEAD and requires a clean tree level with `origin/<branch>`, and the run prints `CODE_UNDER_TEST` so the next drift is visible instead of silent |
| S57 | The watchdog moved an open `debug.log` (on Windows the writer holds it) and treated "scheduled task running" as healthy, so a wedged listener — port open, app not serving — was never restarted and the wait was unbounded and unlogged | ops | FIXED 2026-12-07 in `~/.config/opencode-m365/proxy-watchdog.ps1`: the rotation is gone (the proxy trims in place), and a `/health` failure three checks running stops the holder and restarts the task; the no-listener wait is bounded at five logged checks. Exercised with `-DryRun`/`-StateDir` against a dummy listener, then for real (killed 26676, production 26108 untouched) |

Add new rows as they are observed, whether or not a phase planned them; fix
`proxy`, `integration` and `ops` rows in their own small phase with RED tests
first where code is involved.
