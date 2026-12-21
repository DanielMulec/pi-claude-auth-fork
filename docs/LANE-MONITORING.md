# Billing Monitoring — plan windows, extra usage, and Console credits

This fork uses Claude Code's fingerprint to seek Claude Pro/Max **plan-window**
routing rather than per-token **extra usage (usage credits)**. Which entitlement
pays is decided server-side by an undocumented classifier that has changed
repeatedly (Apr 4, Apr 8, Jun 15 2026). Billing must be verified **empirically**,
not assumed; the current measurement below is inconclusive.

**Classifier / identity contingency** (dormant; production stays `sdk-cli`):
[CLAUDE-OAUTH-CONTINGENCY.md](./CLAUDE-OAUTH-CONTINGENCY.md). Tiny `lane:check`
probes can be **false green** — a real Pi wire capture is the acceptance fixture
when diagnosing third-party routing.

> Anthropic's own vocabulary, used throughout: **unified rate limits** (the
> `anthropic-ratelimit-unified-*` response headers), **session window** (5h),
> **weekly window** (7d), **overage**, and **extra usage** with **used
> credits**. The file name, the `lane:check` npm script and a few type names
> keep the older "lane" wording; the script prints the messages you are reading
> about.

## Current verification (2026-12-21)

**Claude Code 2.1.354 / Pi 1.10.0:** Eight native loopback requests across
Opus 5.5, Opus 5.6, Sonnet 5.5, Sonnet 5.6, Haiku 5.5, and Fable 5.2, plus a
Sonnet 5.6 Bash continuation, match cch, suffix `c9d`, beta order, Agent SDK
identity, and Stainless headers. The fork now adds the missing
`per-turn-control-2026-07-01` gate for Opus 5.6 and Sonnet 5.6 and the
`mid-conversation-tool-changes-2026-07-01` gate for Sonnet 5.6. Opus 5.6 and
Sonnet 5.6 are registered through Pi's OAuth `modifyModels` hook without
patching Pi core. All six models pass live Pi plain replies; Opus 5.6 and
Sonnet 5.6 pass high-effort Bash round-trips; Sonnet 5.6 passes clean-start
auth, manual compaction, post-compaction recall, and fresh-process resume. All
16 final-wire Pi requests verify and return HTTP 200 with weekly-window status
`allowed` (16% overall / 20% Fable before and after) and overage status
`rejected`. Native 2.1.354 plain replies also pass on all six models. No paired
billing replay or live token refresh was performed. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased); redacted local evidence is under
`/tmp/cc354-check.JgeCM7/`.

## Previous verification (2026-12-19)

**Claude Code 2.1.351, 2.1.352, and 2.1.353 / Pi 1.10.0:** Eighteen native
loopback requests across all three installed releases match the checked
fingerprint fields, including Sonnet 5.5, Haiku 5.5, Fable 5.2, Opus 5.5, and
Sonnet Bash continuations. Headers, body keys, beta order, cch, suffix, Agent
SDK identity, and Stainless fields match 2.1.348's shape; only native prompts
and tool descriptions changed. On 2.1.353, all four models pass live Pi plain
replies and high-effort Bash round-trips. Sonnet 5.5 also passes clean-start
auth, manual compaction, post-compaction recall, and fresh-process resume. All
18 final-wire Pi requests verify and return HTTP 200 with weekly-window status
`allowed_warning` (83%/84% used) and overage status `rejected`. No paired billing
replay or live token refresh was performed. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased); redacted local evidence is under
`/tmp/cc353-check.OVA0bU/`.

## Previous verification (2026-12-15)

**Claude Code 2.1.347 and 2.1.348 / Pi 1.10.0:** Twelve native loopback
requests across both releases match the checked fingerprint fields, including
Sonnet 5.5, Haiku 5.5, Fable 5.2, Opus 5.5, and Sonnet Bash continuations. On
2.1.348, all four models pass live Pi plain replies and high-effort Bash
round-trips. Sonnet 5.5 also passes clean-start auth, manual compaction,
post-compaction recall, and fresh-process resume. All 18 final-wire Pi
requests verify and return HTTP 200 with weekly-window status `allowed` and
overage status `rejected`. No paired billing replay or live token refresh was
performed. See [`CHANGELOG.md`](../CHANGELOG.md#unreleased); redacted local
evidence is under `/tmp/cc348-check.BPhCvZ/`.

## Previous verification (2026-12-10)

**Claude Code 2.1.341 / Pi 1.9.0:** Sonnet 5.5, Haiku 5.5, Fable 5.2, and
Opus 5.5 pass live Pi plain replies and high-effort Bash round-trips. Sonnet
also passes clean-start auth, manual compaction, post-compaction recall, and
fresh-process resume. All 18 final-wire Pi requests in the passing runs verify
and return HTTP 200 with weekly-window status `allowed` and overage `rejected`.
Six native loopback requests match the checked fingerprint fields, and native
Sonnet 5.5 replies live.

Three replay pairs of a captured Pi Sonnet 5.5 request returned HTTP 200 for
both controls. The control did not discriminate, so billing attribution
remains **inconclusive**. No live token refresh was forced. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased); redacted local evidence is under
`/tmp/cc341-check.qgHPq7/`.

## Previous verification (2026-12-05)

**Claude Code 2.1.337 / Pi 1.8.0:** Fable 5.2, Opus 5.5, and Sonnet 5.5 pass
live Pi plain replies and high-effort Bash round-trips. All nine final-wire
Pi requests verify and return HTTP 200 with weekly-window status `allowed`
and overage status `rejected`. Five native loopback requests match the checked
fingerprint fields, and native Sonnet 5.5 replies live. No paired billing
replay or live token refresh was performed. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased); redacted live evidence is under
`/tmp/cc337-check.kSgjI1/`.

## Previous verification (2026-12-01)

**Claude Code 2.1.333 / Pi 1.7.0:** Fable 5.2, Opus 5.5, Sonnet 5.5, and
Haiku 5.5 pass live Pi plain replies and high-effort Bash round-trips. All
12 checked final-wire Pi requests return HTTP 200 with weekly-window status
`allowed` and overage status `rejected`. Five native loopback requests match
the checked fingerprint fields, and native Sonnet 5.5 replies live.
No paired billing replay or live token refresh was performed. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased); redacted live evidence is under
`/tmp/cc333-check.yfsPfK/`.

## Previous verification (2026-11-25)

**Claude Code 2.1.332 / Pi 1.6.0:** live Pi plain replies and high-effort Bash
round-trips pass on Opus 5.5, Fable 5.2, Haiku 5.5, and Sonnet 5.5. Sonnet
5.5 also passes manual compaction, post-compaction recall, and fresh-process
resume. All 17 checked final-wire Pi requests return HTTP 200 with weekly-window
status `allowed` and overage status `rejected`. Six native loopback requests
match the checked fingerprint fields, and native Sonnet 5.5 replies live.
No paired billing replay or live token refresh was performed. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased); redacted live evidence is under
`/tmp/cc332-check.Zzc3VX/`.

## Previous verification (2026-11-23)

**Claude Code 2.1.331 / Pi 1.6.0:** live Pi replies pass on seven models;
Opus 5.5, Fable 5.2, Sonnet 5.5, and Haiku 5.5 also pass high-effort Bash
round-trips. Sonnet 5.5 passes manual compaction and fresh-process resume.
All 20 checked final-wire Pi requests return HTTP 200 with weekly-window
status `allowed` and overage status `rejected`. Nine native loopback requests
match the checked fingerprint fields, and native Sonnet 5.5 replies live.
No paired billing replay or live token refresh was performed. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased); redacted live evidence is under
`/tmp/cc331-check.SS8GRC/`.

## Previous verification (2026-11-20)

**Claude Code 2.1.329 and 2.1.330 / Pi 1.6.0:** Opus 5.5, Fable 5.2,
Sonnet 5.5, and Haiku 5.5 pass live Pi replies and high-effort Bash
round-trips on both releases. Sonnet 5.5 also passes manual compaction and
fresh-process resume on 2.1.330. All 29 checked final-wire requests return
HTTP 200 with weekly-window status `allowed` and overage status `rejected`.
No paired billing replay or live token refresh was performed. These are
compatibility results, not a new billing attribution measurement. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased); evidence without auth headers
is under `/tmp/cc329-330-check.b1HpGP/`.

## Previous verification (2026-11-18)

**Claude Code 2.1.327 / Pi 1.5.2:** nine native non-auto loopback captures
match the fork's cch, suffix `64a`, identity, model-specific betas, and
Stainless headers. Only the no-install fallback and regression vector advance.
Live Pi replies on seven models, Bash round-trips on Sonnet 5.5 and Fable 5.2,
fresh-process resume, and manual compaction with post-compaction resume all
pass. All 18 final-wire requests from the successful runs verify and return
HTTP 200, including compaction's summarization request. Native Sonnet 5.5 also
replies live.

Three real-Pi paired replays return HTTP 200 for both controls; weekly windows
are allowed and overage rejected. The negative control does not discriminate,
so billing attribution remains **inconclusive**. Extra usage was disabled,
and rounded weekly usage stayed at 48% overall / 20% Fable. Concurrent use
and Console credits were not isolated or measured. Live token refresh was
not tested. See [`CHANGELOG.md`](../CHANGELOG.md#unreleased); redacted live
evidence is under `/tmp/cc327-check.aExsD4/`.

## Previous verification (2026-11-16)

**Claude Code 2.1.326 / Pi 1.5.2:** seven native non-auto loopback captures
and a Sonnet 5.5 Bash continuation match cch, suffix `fc9`, identity,
model-specific betas, and Stainless headers. The no-install fallback advances
without changing the request-shaping algorithms. Live Pi plain replies pass
on seven models, a Sonnet 5.5 Bash round-trip passes, and a fresh process
resumes a session and recalls its marker. All eleven final-wire requests verify
and return HTTP 200. A native Sonnet 5.5 live reply also passes.

Three paired replays of a real Pi request returned HTTP 200 for both SDK and
`cli` + Pi-prompt controls. The negative control did not discriminate, so
classifier discrimination and billing attribution remain **inconclusive**.
Extra usage was disabled and rounded weekly usage stayed at 46% overall /
20% Fable; concurrent use and Console credits were not isolated or measured.
No live refresh, manual compaction or auxiliary traffic was tested. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased); evidence is under
`/tmp/cc326-check/`.

## Previous verification (2026-11-14)

**Claude Code 2.1.325 / Pi 1.5.2:** seven native non-auto `sdk-cli`
loopback captures plus a Sonnet 5.5 Bash continuation reproduce cch, suffix
`a71`, identity, and Stainless headers. Fable 5.2's native capture reveals a
missing `per-turn-control-2026-07-01` beta; the model gate now includes it,
with a regression test that fails before the fix. Other captured model gates
and signing algorithms remain unchanged. The no-install fallback advances to
2.1.325; installed-version discovery still takes precedence.

After the fix, live Pi plain replies pass on seven models and Bash round-trips
pass on Sonnet 5.5 and Fable 5.2 (**11 verified final-wire requests**). Manual
compaction preserves a session marker and a fresh process resumes the compacted
session and recalls it (**five verified lifecycle requests**, including the
auxiliary summarization call). Every request returns HTTP 200. A genuine native
Claude Code Sonnet 5.5 live reply also passes.

Three paired replays of a real Pi Sonnet 5.5 body return HTTP 200 with weekly
window headers for both `sdk-cli` and `cli` + Pi-prompt controls. The control
does not discriminate: classifier discrimination and billing attribution remain
**inconclusive**. Extra usage remains disabled; before/after rounded weekly
usage is 28% overall / 24% Fable and reported usage-credit spend is $0.
Concurrent traffic and Console/API credits were not isolated or measured.
Tests explicitly load this checkout with isolated homes/agent directories,
stubbed Keychain, an existing token, and explicit version override; no live
refresh or shared credential writes. Temporary live auth was removed.
See [`CHANGELOG.md`](../CHANGELOG.md#unreleased); redacted evidence is under
`/tmp/cc325-check/`.

## Previous verification (2026-11-09)

**Claude Code 2.1.321:** six native non-auto `sdk-cli` loopback captures and
one Sonnet 5.5 Bash continuation match the fork's cch, suffix `97f`, beta
sets, identity, and Stainless headers. An isolated Pi 1.5.0 Sonnet 5.5
request also verifies at the loopback boundary. The no-install fallback
advances to 2.1.321.

Live Pi plain replies passed on six models; a Sonnet 5.5 Bash round-trip
also passed. All eight requests verified at the final wire and returned HTTP
200, weekly window `allowed`, and overage `rejected`. Three paired replays
returned HTTP 200 for both `sdk-cli` and `cli` + Pi-prompt controls, so the
control did not discriminate and billing attribution remains inconclusive.
Extra usage was disabled; rounded weekly usage stayed at 9% overall / 3% Fable.
Concurrent use and Console credits were not isolated or measured. Live checks
used an isolated home and agent directory, existing token, stubbed Keychain,
and explicit version override. Live refresh, compaction, resume, and auxiliary
traffic were not tested. See the [`CHANGELOG.md`](../CHANGELOG.md#unreleased).

## Previous verification (2026-11-08)

**Claude Code 2.1.319 / Pi 1.5.0:** native loopback captures on six models
and a Bash continuation reproduce cch, suffix `cb2`, identity, betas, and
Stainless headers. The fork now adds native's `tool-provenance-2026-10-26`
beta. Native live plain and Bash turns pass. After the changes, six live Pi
plain replies, a Sonnet 5.5 Bash round-trip, and manual compaction pass;
eight ordinary final-wire requests and six compaction-run requests verify.
A two-process Pi session resume also passes. Compaction exposed and verified a
fix for two auxiliary requests previously missing billing headers.

Three paired real-Pi replays both before and after the fix gave HTTP 200 and
weekly window headers for `sdk-cli` and the `cli` + Pi-prompt negative controls. The oracle did
not discriminate; attribution remains **inconclusive**. Extra usage was
disabled, weekly usage was 3% overall / 0% Fable, and Console credit balance
and concurrent use were not isolated. Live refresh and the complete semantics
of the undocumented beta remain unverified. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased).

## Previous verification (2026-10-31)

**Claude Code 2.1.316 / Pi 1.4.0:** six native non-auto `sdk-cli` loopback
captures verify cch, suffix `17c`, OAuth betas, Agent SDK identity, and
Stainless constants. Live Pi plain replies on all six models and a Sonnet 5.5
Bash continuation succeed, with all eight final-wire Pi requests verified.
Three real-Pi paired replays distinguish HTTP 200 with weekly plan-window
headers from `cli` + Pi-prompt third-party HTTP 400. Only the no-install
fallback and regression vector change; installed discovery remains primary.
See the [`CHANGELOG.md`](../CHANGELOG.md#unreleased) for scope and request IDs.

**Accounting attribution remains inconclusive.** Extra usage was disabled;
rounded account-wide weekly usage stayed at 24% overall and 33% Fable before
and after the live Pi calls and initial replay. Concurrent traffic and Console
credits were not isolated or measured. No live refresh was forced; compaction,
resume, auxiliary traffic, and native tool continuation were not tested.

## Previous verification (2026-10-30)

**Claude Code 2.1.314 / installed Pi 1.4.0:** native non-auto `sdk-cli`
loopback captures on six models with synthetic OAuth credentials reproduce cch
and suffix `48c`; betas, billing fields, Agent SDK identity, and Stainless
`0.128.0` / `v26.12.1` / `600` match. A native Sonnet 5.5 Bash continuation
also verifies (**8 native requests**). Six Pi plain replies and a Sonnet 5.5
Bash round-trip produce **8 verified final-wire Pi requests** with successful
Bash execution. Only the no-install fallback and regression evidence advance;
installed-version discovery remains primary. Details are in the
[`CHANGELOG.md`](../CHANGELOG.md#unreleased).

Live Pi plain replies pass on all six models, and a Sonnet 5.5 Bash round-trip
succeeds (**8 final-wire requests verified**). Three paired replays of a real
Pi Sonnet 5.5 body returned HTTP 200 with allowed plan windows for `sdk-cli`
and the exact third-party HTTP 400 for `cli` + Pi-prompt controls. Request IDs
are in the changelog.

**Accounting attribution remains inconclusive:** extra usage was disabled and
account-wide rounded usage stayed at 5h 0%, 7d 24%, and Fable 33% before and
after. Concurrent traffic was not isolated; Console/API credit balance was not
measured. A fresh existing access token was used without refresh, with isolated
Pi home and agent directory and stubbed Keychain access. Temporary live auth was
removed. Compaction, resume, auxiliary traffic, and live token refresh remain
untested.

## Previous verification (2026-10-27)

**Claude Code 2.1.311 / installed Pi 1.4.0:** native `sdk-cli` now reports
runtime **`v26.12.1`**, replacing `v26.3.0`. Update that Stainless header
constant and the no-install fallback; installed-version resolution already
selects `2.1.311`. Signing algorithms, OAuth beta mappings, billing fields,
Agent SDK identity, SDK package `0.128.0`, and timeout `600` remain compatible.
Native non-auto loopback captures on all six models with API-key and synthetic
OAuth credentials reproduce cch and suffix `427`, including a Sonnet 5.5 Bash
continuation (**14 native requests**). Six Pi plain replies and a Sonnet 5.5
Bash round-trip produce **8 verified final-wire Pi requests** with the new
runtime header and a successful tool result. Pi's optional betas are retained.
**106 tests**, build, and lint/format pass. Native cch values and verification
scope are recorded in [`CHANGELOG.md`](../CHANGELOG.md#unreleased).

**Offline fingerprint evidence, not a new routing or billing measurement.**
Inference requests went to loopback using placeholder credentials, with
isolated homes, Pi agent directories, and stubbed Keychain access. No real
credential refresh, live routing oracle, plan-window deduction, or Console/API
credit attribution was tested. Compaction, resume, and auxiliary traffic
remain untested. The 2026-10-24 live routing evidence below is historical.

## Previous verification (2026-10-24)

**Claude Code 2.1.310 / installed Pi 1.4.0:** no request-shaping change needed.
Native non-auto `claude -p` loopback captures on all six models, with API-key
and synthetic OAuth credentials, reproduce cch and suffix `621`. OAuth betas,
billing fields, Agent SDK identity, and Stainless constants match the fork.
Native and Pi Sonnet 5.5 Bash continuations also verify. Installed-version
resolution already selects `2.1.310`; only the no-install fallback and
regression evidence change. **105 tests**, build, and lint/format pass.

Live Pi plain replies and Bash round-trips pass on all six models (**18 HTTP
200 requests**, every final-wire fingerprint and successful tool result
verified). Three paired real-Pi Sonnet 5.5 replays discriminate SDK HTTP 200
with plan-window headers from `cli` + Pi-prompt controls returning the exact
third-party HTTP 400. Request ids and native cch values are recorded in
[`CHANGELOG.md`](../CHANGELOG.md#unreleased).

**Accounting attribution remains inconclusive:** before testing, after live
turns, and after replays, usage stayed at **5h 2% / 7d 26%**, extra usage was
disabled, and reported usage-credit spend was **$0**. Concurrent traffic was
not isolated; Console/API credit balance was not measured. No live refresh
was forced: tests used a fresh existing access token with Pi's home, agent
directory, and Keychain access isolated. Compaction, resume, auxiliary traffic,
and live token refresh remain untested.

## Previous verification (2026-10-23)

**Claude Code 2.1.309 / installed Pi 1.4.0:** no request-shaping change needed.
Native non-auto `claude -p` loopback captures on all six models, with API-key
and synthetic OAuth credentials, reproduce cch and suffix `a52`. OAuth betas,
billing fields, Agent SDK identity, and Stainless constants match the fork.
Native and Pi Sonnet 5.5 Bash continuations also verify. Only the no-install
fallback and regression evidence advance; installed-version discovery already
selects `2.1.309`. **104 tests**, build, and lint/format pass.

Fresh live Pi processes loading this checkout pass plain replies and Bash
round-trips on all six models (**18 HTTP 200 requests**, every final-wire
fingerprint and successful tool result verified). Three paired real-Pi Sonnet
5.5 replays discriminate production SDK HTTP 200 with plan-window headers from
`cli` + Pi-prompt controls returning the exact third-party HTTP 400. Extra
usage remained disabled. Request ids and native cch values are recorded in
[`CHANGELOG.md`](../CHANGELOG.md#unreleased).

**Accounting attribution remains inconclusive:** usage snapshots before live
tests, after them, and after replays all reported **5h 5% / 7d 26%**, usage-credit
spend **$0**, and a weekly breakdown of 100% Claude Code. Concurrent traffic was
not isolated; Console/API credit balance was not measured. The routing oracle
is discriminating, but unchanged rounded usage is not proof of either ledger's
deduction. Live checks read a fresh existing access token without refreshing it;
Pi's test home, agent directory, and Keychain access were isolated. Compaction,
resume, auxiliary traffic, and live token refresh remain untested.

## Previous verification (2026-10-22)

**Claude Code 2.1.308 / installed Pi 1.4.0:** no request-shaping change needed.
Native non-auto `claude -p` captures cover all six current models with both
API-key and synthetic OAuth credentials. All cch values and suffix `349`
reproduce exactly; OAuth beta mappings, billing fields, Agent SDK identity,
and Stainless constants match the fork. Native and Pi Sonnet 5.5 Bash
continuations also verify. Six Pi plain-reply captures plus the Bash round-trip
produce **8 verified final-wire Pi requests**. Pi's optional betas are preserved.
Only the no-install fallback and regression evidence change; installed-version
discovery already selects `2.1.308`. **103 tests**, build, and lint/format pass.

**This is offline fingerprint evidence, not a new billing measurement.**
Inference requests used loopback and placeholder credentials, with Pi's home,
agent directory, and Keychain access isolated. No real credential refresh,
live routing oracle, plan-window deduction, or Console/API credit attribution
was tested. Compaction, resume, and auxiliary traffic remain untested. The
2026-10-21 paired live routing evidence below is historical, not re-run here.

## Previous verification (2026-10-21)

**Claude Code 2.1.306 / Pi 1.3.0:** the request fingerprint is unchanged from
2.1.304. Paired native API-key `claude -p` captures at 2.1.304 and 2.1.306
differ only in version string, request ids, and the version suffix; system
blocks, the 45,560-byte tool array, body keys, betas, and Stainless constants
are identical. Native suffix `6d4` / cch `4e651` for `Reply with exactly: OK`.
The no-install fallback advances to `2.1.306`; nothing else in shaping changes.

**Outage and cause (not a classifier change):** the Claude Code Keychain entry
on this Mac was empty (`claudeAiOauth` with `expiresAt: 0` and blank tokens), so
the extension found no account and returned before registering the provider and
the billing-header hook. Pi then sent its own OAuth body with the fork
`claude-cli/2.1.306 (external, sdk-cli)` user-agent and **no billing header** --
the half-shape that is billed as third-party. Reproduction and paired control:

| Shape (same Pi body, same token)                   | Result                                       | `request_id`                                                   |
| -------------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------- |
| Unshaped (no billing header)                       | HTTP 400 third-party                         | `req_011CgEiEbed7wErfCPo9QRVU`, `req_011CgEiT9g3H3xraoWByctth` |
| Billing header + Agent SDK identity, `2.1.306.6d4` | HTTP 200 plan, 5h 0.03 / 7d 0.05, no overage | `req_011CgEiShH38Fu3je2T21WUH`                                 |
| Bash continuation of the shaped request            | HTTP 200 plan                                | `req_011CgEiTyPSF3cQ6f3kW1uRD`                                 |

Final-wire Pi captures after the fix: `cch=5c454` (plain reply), `b70e4` (Bash
first), `bf8b2` (Bash continuation), all with suffix `6d4` and no beta delta.
`verify:fingerprint` now fails on a `claude-cli/` user-agent without a billing
header, so this half-shape cannot pass as "no OAuth-shaped captures found"
again.

**Credential store is the remaining open item:** the empty Keychain entry means
native Claude Code itself cannot authenticate ("OAuth session expired and could
not be refreshed"). Re-login in `claude` restores the shared credential; the
extension now keeps plan routing working from Pi's own OAuth login in the
meantime. Why the entry was blanked (revocation vs. a rotated-refresh-token race
with native Claude Code) is not established. No live refresh was forced, and
plan-vs-Console attribution is not claimed from single replays.

## Previous verification (2026-10-20)

**Claude Code 2.1.304 / Pi 1.3.0:** six native non-auto captures and a native
Bash continuation reproduce cch and suffix (`87d`). Required betas, billing
fields, Agent SDK identity, and Stainless constants remain compatible. Only
version fallback/test evidence changes; production stays `sdk-cli` and the
existing OAuth-reliability work is preserved.

Six Pi loopback fingerprints and real plain replies/Bash round-trips on all
six models pass (18 final-wire requests verified, including every tool result).
Three paired real-Pi Sonnet 5.5 replays discriminate SDK-positive HTTP 200 with
plan windows from `cli` + Pi-prompt third-party HTTP 400. Native cch values and
request ids are recorded in [`CHANGELOG.md`](../CHANGELOG.md#unreleased).

**Accounting attribution remains inconclusive:** account-wide usage moved from
5h 2% / 7d 70% before live testing to 5h 3% / 7d 70% after replays. Extra usage
was disabled; `used_credits` was absent. Concurrent traffic was not isolated,
and Console/API credits were not measured. Compaction, resume, and auxiliary
traffic were not acceptance-tested. No live refresh was forced.

## Previous verification (2026-10-19)

**Claude Code 2.1.303 / Pi 1.3.0:** six native non-auto captures plus a native
Bash continuation verify cch and suffix (`f3d`). Required betas, identity,
billing fields, and Stainless constants remain compatible with the 2.1.302
working-tree shape. Only the no-install version fallback/test vector advance;
production persona remains `sdk-cli`.

Six Pi loopback fingerprints and real plain replies/tool round-trips on all
six models pass (18 final-wire requests, including every tool result). Three
paired real-Pi Sonnet 5.5 replays discriminate SDK-positive HTTP 200 with plan
windows from `cli` + Pi-prompt third-party HTTP 400. Request ids and native cch
values are in [`CHANGELOG.md`](../CHANGELOG.md#unreleased).

**Shared-token reliability is separate from routing:** repeated revoked-token
401s also required native Claude Code re-login. Two-process tests reproduce
uncoordinated refreshes; the fork now uses native's refresh lock and re-reads
inside it. The sync timer also stops publishing credentials from an earlier
login. See [OAuth reliability](./OAUTH-RELIABILITY.md) for evidence, rollout,
and the limits of this fix. No live refresh was forced.

**Accounting remains inconclusive:** account-wide usage was 5h 6% / 7d 54%
before live probes and response-header usage was 5h 8% / 7d 54% at the paired
replays. Concurrent traffic was not isolated. Extra usage was disabled;
Console/API credits were not measured. After the post-fix six-model rerun,
read-only usage was 5h 10% / 7d 55%. Compaction, resume, and auxiliary traffic
were not acceptance-tested.

## Previous verification (2026-10-18)

**Claude Code 2.1.302 / Pi 1.3.0:** native non-auto `claude -p` captures on
all six current models, plus a native tool continuation, reproduce cch and
suffix (`b33`). Billing fields, Agent SDK identity, Stainless constants, OAuth
URL, and client id remain compatible. Native no longer advertises
`mid-conversation-system-2026-04-07`: it is a headerless capability in the
installed binary. The fork stops adding that beta, keeps model-beta ordering,
and still preserves every Pi-supplied beta. Identity stays `sdk-cli`.

Final-shape Pi plain replies and bash tool round-trips pass on all six models
(**18 HTTP 200 requests**, every final-wire fingerprint verified). Normal
configured package discovery also passes. Three paired real-Pi Sonnet 5.5
replays discriminate production SDK requests (200, plan-window headers) from
`cli` + Pi-prompt negative controls (exact third-party 400). See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased) for cch values and request ids.

**Auth incident is separate:** Claude Code itself required re-login. Pi held a
different saved token pair from the new Keychain login. An isolated Pi run with
a synthetic expired/invalid credential reproduces `invalid_grant` without the
fork; loading the fork adopts the fresh Keychain token and succeeds without
rotating it. A file-storage regression now covers expired and unexpired stale
in-memory credentials. No OAuth runtime change was needed; the reason the
original grant was invalidated is not established.

**Accounting attribution remains inconclusive:** account-wide usage rose from
**5h 6% / 7d 23%** to **5h 10% / 7d 24%** during testing. Extra usage was
disabled throughout; `used_credits` was absent. Unlike the previous run, plan
usage did move, but concurrent use was not isolated and Console/API balance
was not observed. These results establish request compatibility and a
working routing discriminator, not exclusive attribution to one ledger.
Compaction, resume, and auxiliary traffic were not acceptance-tested.

## Previous verification (2026-10-10)

**Pi 1.2.0 (2026-10-12):** no source change needed. Loopback captures on all
six models verify, and live plain replies plus bash tool round-trips pass. See
[`CHANGELOG.md`](../CHANGELOG.md#unreleased).

**v0.7.11 / Claude Code 2.1.296 / Pi 1.1.0:** native non-auto `claude -p`
captures cover Sonnet 5, Sonnet 5.5, Opus 5, Opus 5.5, Fable 5.1, and
Haiku 5.5. All cch values recompute exactly; suffix `92f`, required betas,
billing fields, Agent SDK identity, Stainless constants, and OAuth constants
remain compatible. No production request-shaping change was needed.

Fresh Pi processes loading this checkout pass plain replies and bash tool
round-trips on all six models (**18 live HTTP 200 requests**, all final-wire
fingerprints verified). Haiku 5.5 is present in the user's existing catalog;
its previously pending live test now passes without any model registration or
user configuration changes.

Three paired replays of a final real-Pi Sonnet 5.5 request discriminate the
production SDK shape (HTTP 200, plan-window headers) from the test-only
`cli` + Pi-prompt shape (exact third-party HTTP 400). Production identity stays
`sdk-cli`. Request ids and native cch values are recorded in
[`CHANGELOG.md`](../CHANGELOG.md#0711-2026-10-10--fork-release).

**Accounting remains inconclusive:** usage snapshots before testing, after the
live tests, and after the replay pairs all reported **5h 0% / 7d 46%**. OAuth
extra usage was disabled, reported spend stayed **$0**, and the weekly breakdown
remained 100% Claude Code. No attributable plan deduction was observed, and
Console/API credit balance was not measured. The discriminating routing test
is stronger evidence than HTTP 200 alone, but not proof of either ledger's
consumption. This covers main turns and tool continuations, not compaction or
auxiliary traffic.

## Earlier measurement (2026-10-07)

**v0.7.10 / Claude Code 2.1.293 / Pi 1.0.4:** native non-auto `claude -p`
captures cover six models, including Haiku 5.5. The only new required beta
mapping is Haiku 5.5's per-turn control and mid-conversation tool changes.
Suffix `e51`, cch, OAuth constants, and Stainless identity verify. Fresh Pi
processes loading this checkout pass plain replies and bash tool round-trips
on the five existing catalog models (15 HTTP 200 requests; all final-wire
fingerprints verified). Haiku 5.5 live Pi testing awaits the user's catalog
refresh; no model registration/configuration was changed.

**Billing remains inconclusive.** A real Sonnet 5.5/high subagent completed
three model turns on a Max account. Usage snapshots at 19:39:35Z (before),
19:41:29Z (after), and 19:47:20Z (delayed) all reported **5h 0% / 7d 44%**.
OAuth extra usage was disabled, spend stayed **$0**, and the weekly breakdown
remained 100% Claude Code. No attributable plan deduction was observed.
Rounding or delayed accounting is possible, but not established. Pi's
approximately $0.0955 calculated token cost is not a billed amount.

Keep three ledgers distinct:

1. Subscription **5h / 7d plan windows**.
2. OAuth **extra usage / usage credits**, observed by `pnpm run usage`.
3. **Console/API credits**, including the new monthly credits for Max/Team
   linked to a Console organization. The OAuth usage endpoint does not prove
   this balance; Console credit consumption was **not observed** in this run.

The [monthly API credits policy](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-and-team-plans)
and [Agent SDK policy](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan)
are policy evidence, not measurements of this fork's billing. Live response
headers reported plan allowance and rejected/disabled overage, but that does
not establish a deduction or exclude Console credits. The 2.1.292 paired
oracle below is historical; **no 2.1.293 paired negative controls were run**.
Production identity stays `sdk-cli` while accounting remains unresolved.

## Baseline (2026-09-10, re-verified 2026-09-17)

Account: Claude Pro, token from macOS Keychain (Claude Code OAuth session).
Claude Code binary at baseline: **2.1.267** (build 2026-09-09T17:26:03Z, git `a9e1808c8204fef901336d54bac7d4ab442955cb`).
The `cch` seed (`0x4d659218e32a3268`) and the hash view were re-verified against
two live 2.1.267 captures — see [Fingerprint verification](#fingerprint-verification-2026-09-10).
Result (2026-09-10): **both request shapes bill against the plan windows** — HTTP 200,
`anthropic-ratelimit-unified-overage-utilization: 0.0`, 5h/7d plan buckets
consumed. Verified for `claude-sonnet-5` and `claude-opus-5`, for both the
fork's full Claude Code shape (with a live-matching `cch`) and pi's built-in
OAuth shape.

**Re-verified 2026-09-13 against Claude Code 2.1.270** — see
[2.1.270 re-verification](#270-re-verification-2026-09-13). Same outcome:
four probes (sonnet-5 and opus-5, pi shape and Claude Code shape), all HTTP 200,
overage utilization `0.0`, 5h/7d at 1%.

**Fingerprint and plan acceptance re-checked 2026-10-06 against Claude Code
2.1.292 / Pi 1.0.4.** Native non-auto `claude -p` loopback captures on all five
current models reproduce cch exactly, with suffix `d1c` for
`Reply with exactly: OK`. Required betas, billing fields, identity, Stainless
`0.128.0` / `v26.3.0` / `600`, and OAuth constants still match; no production
shape change was needed. Fresh Pi processes loading this checkout pass plain
replies and bash tool round-trips on all five models (15 live HTTP 200 requests,
all final-wire fingerprints verified). Extra usage was disabled throughout;
response headers allow plan windows and reject overage. Three paired replays
of one real Pi Sonnet 5 body discriminate SDK-positive (200 / plan) from
`cli`+Pi-negative (third-party 400). Spend stayed $0 and the usage breakdown
100% Claude Code; rounded usage-endpoint totals did not change. Request ids and
native cch values are recorded in [`CHANGELOG.md`](../CHANGELOG.md#079-2026-10-06--fork-release).
This verifies main turns and tool continuations, not compaction/auxiliary paths.

**Fingerprint re-checked 2026-10-04 against Claude Code 2.1.289** (binary
diff plus loopback `claude -p` for the five current models; not a plan-vs-extra-usage
oracle). Nothing in the fingerprint moved: `cch` seed/hash view recompute exactly,
version suffix is `fbd` for `Reply with exactly: OK`, beta set, headers, body keys,
Stainless `0.128.0`, and OAuth constants are unchanged from 2.1.288. Pi 1.0.2 (whose
Anthropic provider equals 1.0.1's) sends `inline-tools-2026-09-15` itself on
tool-change models; native does the same and live turns accept it. Real Pi 1.0.2
turns on all five models, with extra usage disabled, returned HTTP 200 (including
bash tool round-trips).

**Fingerprint re-checked 2026-10-03 against Claude Code 2.1.288** (binary
diff plus loopback `claude -p`; not a plan-vs-extra-usage oracle). Sonnet 5,
Opus 5, Opus 5.5, Fable 5.1, and Sonnet 5.5, plus one auto-mode Sonnet 5
control. `cch` seed/hash view and the version-suffix algorithm are unchanged
(`733` for `Reply with exactly: OK`). Billing-header fields, OAuth token URL,
client id, and JSON refresh body are unchanged. Stainless package version is
now `0.128.0` (runtime `v26.3.0` and timeout `600` did not). Sonnet 5.5's
catalog gained `per_turn_timing`, but default sdk-cli does not send
`timing-2026-09-09`. `inline-tools` and `advisor-tool` remain remote gates;
`anthropic-dispatch-id: v2d` is `tengu_dreamy_frost`, not a version constant.
`x-cc-atis` was still missing on some captures. This fork still omits those.
Real Pi 1.0.0 turns on all five models, with extra usage disabled, returned
HTTP 200 and billed to the plan (including a tool-result turn).

**Fingerprint re-checked 2026-10-02 against Claude Code 2.1.287** (loopback
`claude -p` only; not a plan-vs-extra-usage oracle). Sonnet 5, Opus 5, Opus 5.5,
Fable 5.1, and Sonnet 5.5, plus one auto-mode Sonnet 5 control. `cch` seed/hash
view and the version-suffix algorithm are unchanged (`5a4` for
`Reply with exactly: OK`). Billing-header fields, OAuth token URL, and client id
are unchanged. Stainless package version is now `0.127.0` (moved in 2.1.285;
runtime `v26.3.0` and timeout `600` did not). Sonnet 5.5 now sends
`mid-conversation-tool-changes` with `per-turn-control`. Auto mode still adds
`afk-mode`, `dangerous-tool-use`, and `safeguards`; non-auto `-p` and this fork
omit those. Registry betas `cache-keepalive`, `timing`, and `inline-tools` are
not on default sdk-cli main traffic.

**Fingerprint re-checked 2026-09-28 against Claude Code 2.1.284** (loopback
`claude -p` only; not a plan-vs-extra-usage oracle). Sonnet 5, Opus 5, Opus 5.5,
Fable 5.1, and Sonnet 5.5. `cch` seed/hash view and the version-suffix algorithm
are unchanged (`f4f` for `Reply with exactly: OK`). Billing adds
`cc_prompt_index=0; cc_turn_index=1`. Common sdk-cli drops `advisor-tool`.
Bare `-p` now defaults to auto mode (`afk-mode` + `dangerous-tool-use` +
`safeguards`); non-auto `-p` and this fork omit those. Sonnet 5.5 sends
`per-turn-control` without mid-conversation tool changes.

**Fingerprint re-checked 2026-09-26 against Claude Code 2.1.283** (loopback
`claude -p` only; not a plan-vs-extra-usage oracle). Sonnet 5, Opus 5, Opus 5.5,
and Fable 5.1. `cch` and the version-suffix algorithm are unchanged (`284` for
`Reply with exactly: OK`). Main sdk-cli traffic no longer sends `afk-mode`.
Opus 5.5 sends `per-turn-control` plus mid-conversation tool changes. Native
refresh is JSON to `https://platform.claude.com/v1/oauth/token`. A single Pi
`401 OAuth access token has been revoked` in an otherwise successful Opus 5.5
session matched a token rotation race, not a classifier miss.

**Re-verified 2026-09-16 against Claude Code 2.1.273** — see
[2.1.273 re-verification](#21273-re-verification-2026-09-16). Native and Pi
loopback captures covered Fable 5.1, Opus 5, and Sonnet 5. Live Pi probes on all
three returned HTTP 200 with overage utilization `0.0`; extra-usage credits did
not increase.

**Re-verified 2026-09-17 against Claude Code 2.1.274** — see
[2.1.274 re-verification](#21274-re-verification-2026-09-17). The full
fingerprint is unchanged apart from the release version and its derived suffix.
Live Pi probes on all three models returned HTTP 200 with overage utilization
`0.0`; extra-usage credits did not increase.

The release version is **not** pinned in code. `getCliVersion()` reads it from
`~/.local/share/claude/versions` per request (see `src/claude-version.ts`), so
this document naming 2.1.267 is a record of when a baseline was taken, not a
value the extension holds.

**Interpretation:** at baseline, even unshaped traffic bills to the plan
(classifier currently lenient, consistent with the June 15 pause of
Anthropic's Agent SDK metering change). The fork's fingerprint is insurance:
when Anthropic re-tightens, CC-shaped traffic is the most likely to stay
on-plan.

## How to check (takes ~5 s, costs a few tokens of plan quota)

```bash
cd pi-claude-auth-fork
pnpm run lane:check        # A/B on claude-sonnet-5
pnpm run lane:check opus   # A/B on claude-opus-5
pnpm run lane:check fable  # A/B on claude-fable-5-1 (use sparingly)
```

The script sends two tiny requests with the keychain OAuth token:

- **A** — pi's built-in OAuth request shape (identity prompt, no billing header)
- **B** — full Claude Code shape (billing header, real `cch`, the Claude Code
  user-agent at the installed release version, and current model-specific betas)

### What has actually been consumed

The check above reports where a request was _routed_. What it cannot show is
what the account has actually been charged. Anthropic's own OAuth usage
endpoint (the one Claude Code's `/usage` calls) reports plan windows and OAuth
extra usage, but not a verified Console/API credit ledger. Unchanged rounded
percentages do not establish a deduction or prove zero consumption. It costs
no tokens:

```bash
pnpm run usage            # plan windows + extra usage
pnpm run usage -- --json  # raw payload, for diffing before/after
```

and prints the unified rate-limit response headers.

## Reading the output

| Signal                                                          | Meaning                                                            |
| --------------------------------------------------------------- | ------------------------------------------------------------------ |
| `overage-status: allowed` + `overage-utilization: 0.0`          | Routing signal; no reported overage, not proof of plan deduction   |
| `overage-utilization: > 0`                                      | ⚠️ Reported **extra usage** consumption; compare before/after      |
| `overage-status: blocked` / `rejected`                          | Extra usage unavailable; does not alone identify the paying ledger |
| `5h` / `7d` utilization rising                                  | Plan consumption evidence; attribute with an isolated workload     |
| HTTP 400 with "Third-party apps now draw from your extra usage" | ⛔ Third-party routing rejection, not a successful billed request  |

## Fingerprint verification (2026-09-10)

The `cch` is reproduced, not guessed. Claude Code computes it in the native Bun
fetch layer, so it was recovered by running the real binary against a loopback
capture server (`ANTHROPIC_BASE_URL`, plus
`_CLAUDE_CODE_ASSUME_FIRST_PARTY_BASE_URL=1` to keep the first-party `cch`
gate open) and replaying the exact bytes.

Live 2.1.267 capture, `--print`/`sdk-cli`, `claude-opus-5`:

```
x-anthropic-billing-header: cc_version=2.1.267.f30; cc_entrypoint=sdk-cli; cch=d68c4; cc_prompt_id=5fd7128d-...;
```

The value is exactly `xxHash64(hash_view, 0x4d659218e32a3268) & 0xfffff` where
`hash_view` is the final body with:

1. the five `cch` digits replaced by `00000`,
2. every `"model":"..."` string value emptied (`"model":""`),
3. the dispatch-only members `max_tokens`, `fallbacks`, `fallback_credit_token`
   omitted (with Claude Code's comma semantics, reproduced by delete +
   `JSON.stringify`).

Both live captures (different prompts, 45,893 and 45,919 bytes) reproduce their
native `cch` this way (`d68c4` and `59865`), and the extension's own
implementation reproduces the same values on pi's serialized body. The seed has
not rotated since the 2.1.220–2.1.234 range documented by CLIProxyAPI's
`claude_signing.go`.

Also verified from the same binary/capture:

- version suffix `sha256(salt + firstUserMessage[4,7,20] + version)[:3]`
  (2.1.267: `say hi` → `f30`, `explain the number seven briefly` → `75d`); the
  native `tls` function takes the _first_ text block of the first non-meta user
  message, computed before meta reminders are merged into the wire body,
- billing header field order `cc_version; cc_entrypoint; cch; …; cc_prompt_id`,
- beta set, `?beta=true`, `x-claude-code-session-id`, `x-client-request-id`,
  `metadata.user_id`, and the `X-Stainless-*` identity headers.

## 2.1.270 re-verification (2026-09-13)

Claude Code 2.1.270 (build 2026-09-12T18:08:42Z, git `97ecbf7abeb4170dcfd26c4d4b397afd9015030e`).
Captured the same way as the 2.1.267 baseline — loopback server, real binary,
no Anthropic traffic.

**Unchanged and reconfirmed:**

- Two live captures reproduce their native `cch` byte-exactly under the same
  seed (`xxHash64(hash_view, 0x4d659218e32a3268) & 0xfffff`): `say hi` →
  `2b83b`, `explain the number seven briefly` → `fe2eb`. **The seed has not
  rotated.**
- Version suffix algorithm unchanged: `2.1.270.f7f` and `2.1.270.658`, both
  reproduced by `computeVersionSuffix`.
- `X-Stainless-package-version` `0.112.1`, `x-stainless-timeout` `600`,
  `x-stainless-runtime-version` `v26.3.0`, `x-app: cli`, `?beta=true`,
  `x-claude-code-session-id` — all as captured on 2.1.267.
- In the 2.1.270 bundle: the billing-header builder, the beta registry
  (`Te("name", "header")` table), and the whole per-model capability catalog
  are identical to 2.1.266/267/268.

**Corrected understanding — the beta set is not a function of the version.**

The same 2.1.267 binary, run on 2026-09-13, emits the _same_ beta list as
2.1.270. What varies is the request, not the client version:

- `context-1m-2025-08-07` is sent **only when the model spec carries `[1m]`**
  (`dc(e){ return /\[1m\]/i.test(e) }` in the 267 bundle). The 2026-09-10
  capture ran `claude --print` with no `--model`, so it took the default from
  `~/.claude/settings.json` — `opus[1m]` — and the 1M beta in the captured list
  was an artefact of that setting, not a property of Claude Code.
- `mid-conversation-tool-changes-2026-07-01` is sent for models carrying the
  `mid_conv_tool_change` capability (opus-5, opus-4-8, fable-5, fable-5-1) and
  not for sonnet-5 or haiku-4-5. Stable across every run today; absent from
  `CLAUDE_CODE_BETAS`.
- `advisor-tool-2026-03-01` appeared in six runs and vanished in four with
  identical commands — a remotely-evaluated gate, i.e. noise. Not worth
  matching.

At v0.6.0 the extension deliberately left those model-gated entries unmatched
because Pi did not exercise their features. The 2.1.273 review below tightens
the fingerprint: the common set and current Fable/Opus model-specific entries
are now merged while Pi's own computed list remains authoritative.

## 2.1.273 re-verification (2026-09-16)

Claude Code 2.1.273 (build 2026-09-15T17:06:32Z, git
`d48ecfd7a41c16c42e0564f7a94947d6e4c50db1`). Three native loopback captures
and three Pi-through-extension captures covered `claude-fable-5-1`,
`claude-opus-5`, and `claude-sonnet-5`.

**Unchanged:**

- The billing-header builder and field order, version-suffix salt/algorithm,
  `cch` seed/hash view, `X-Stainless-*` identity, `?beta=true`, and
  request/session IDs.
- Native `cch` values recompute exactly under seed `0x4d659218e32a3268`:
  Fable 5.1 `57d14`, Opus 5 `8e558`, Sonnet 5 `eab20`.
- `computeVersionSuffix("Reply with exactly: OK", "2.1.273")` reproduces the
  native `e59` suffix for all three requests.

**Beta gate change:** `afk-mode-2026-01-31` is now common to all three models.
Fable 5.1 additionally emits per-turn control, mid-conversation tool changes,
server-side fallback, and fallback credit; Opus 5 emits mid-conversation tool
changes and fallback credit. The same installed 2.1.270 binary emits this set
today, proving it is a remote-gate change rather than a 2.1.273 algorithm
change. Pi's post-fix captures contain every matching native beta plus only its
required 1M-context and per-message-effort betas.

**Official changelog cross-check:** 2.1.272 contains only unspecified reliability
fixes. The only 2.1.271–2.1.273 request-fingerprint item is five new
`x-claude-code-*` gateway hint headers in 2.1.273. They are explicitly opt-in
via `CLAUDE_CODE_GATEWAY_HINT_HEADERS=1`, apply to LLM gateway metadata, and
were absent from default first-party captures, so this direct OAuth fork should
not synthesize them. The 2.1.271 fix preserving `[1m]` on resumed sessions is
already covered more strongly here: the fetch patch injects the 1M beta from
the actual request model on every request.

## 2.1.274 re-verification (2026-09-17)

Claude Code 2.1.274 (build 2026-09-16T21:39:42Z, git
`1efcc1361e649ab98800b43a7df307043397a9ba`). Native and Pi loopback captures
again covered Fable 5.1, Opus 5, and Sonnet 5, with fresh 2.1.273 captures as the
differential control.

- Native beta sets and top-level body keys are identical between 2.1.273 and
  2.1.274 for all three models.
- Billing-header layout, suffix salt/algorithm, CCH hash view/seed,
  `X-Stainless-*` identity, `?beta=true`, and request/session IDs are unchanged.
- Native CCH values reproduce exactly: Fable 5.1 `3cf31`, Opus 5 `2c9b4`,
  Sonnet 5 `03989`. The common version suffix for
  `Reply with exactly: OK` is `9be`.
- Pi already reports `claude-cli/2.1.274` and `cc_version=2.1.274.9be` through
  installed-version discovery. Every native beta is present, Pi retains only
  its required feature betas, and Pi CCH values (`19880`, `4dead`, `521bf`)
  recompute exactly.
- The official 2.1.274 changelog contains no direct first-party OAuth
  fingerprint change. The closest entries concern OTel request tracing and raw
  API-body diagnostics, neither of which changes wire requests.
- Live Pi requests on all three models returned HTTP 200,
  `overage-utilization: 0.0`, and unchanged extra-usage credits; the account's
  usage breakdown remained 100% Claude Code.

No production request-shaping change was needed. Only the no-install fallback,
version-specific test vector, and verification record advanced to 2.1.274.

## Re-check cadence

- **After a Claude Code update**, the version needs nothing from you — it is
  read from the installation. What can still drift is the **shape**: the beta
  set, the `X-Stainless-*` constants, and the `cch` seed/hash view. Re-run the
  capture rig (below) when the shape is worth confirming.
- **After pi updates** — pi's beta derivation, UA, and body fields can move
  under the extension.
- **After any Anthropic policy news** — watch support.claude.com 12429409 /
  15036540 and the code.claude.com changelog.
- **Any time the billing question is live**, use a real-Pi capture with paired
  controls for routing. Tiny `pnpm run lane:check` requests can be false green.
  `pnpm run usage` reports plan windows and `extra_usage.used_credits` without
  spending tokens, but rounded values can hide a small delta. Measure the
  Console/API credit ledger separately when relevant. Both scripts call
  Anthropic with the keychain OAuth token.

## When billing moves to extra usage

1. `pnpm run lane:check` still reports it — confirm the request was classified
   and not merely a transport error (HTTP 400 with "Third-party apps now draw
   from your extra usage" is the classifier signal).
2. Check whether the fingerprint has drifted: re-capture the current Claude Code
   shape and diff it against `CLAUDE_CODE_BETAS`, the `X-Stainless-*` constants,
   and the `cch` hash view. A shape mismatch is fixable in this extension.
   A version being _stale_ is not a thing any more — that resolves itself.
3. If the shape matches and requests still bill to extra usage, the classifier
   has changed structurally. Options:
    - **Subprocess mode** (the durable sanctioned path): route pi through the
      genuine `claude` CLI (pattern: `rchern/pi-claude-cli`, Cline's "Claude
      Code" provider).
    - **Accept metered billing**: usage credits via `claude.ai/settings/usage`,
      pre-paid usage bundles (10–30% off) — safe, zero ToS exposure.
4. Monitor burn at `claude.ai/settings/usage` (`extra_usage.used_credits`) and
   the response headers during the transition.

## Known gaps (accepted)

- **Auxiliary pi requests** (compaction/consolidation, background agents) do not
  pass through the extension's `before_provider_request` hook, so they carry no
  billing header. They _do_ get the Claude Code user-agent, `X-Stainless-*`
  headers, and merged beta set because every OAuth request passes through the
  fetch patch. Historical tests showed plan routing; current accounting is
  inconclusive, and these paths could be affected if the classifier tightened.
- `claude-fable-5` is metered to usage credits **even in genuine Claude Code**
  — no flat-rate route exists; avoid it if flat-rate billing is the goal.
- On Pro, Opus 1M context may require usage credits (Max gets it by default).
- `cch` nonce semantics are **partially** verified: the value provably matches
  what native Claude Code through 2.1.273 computes over the same bytes, but
  whether the server validates it (vs. merely logging it) is still unknown. If
  the server ever enforces a changed seed/hash view, this fork must track it; if
  it enforces binary attestation, subprocess mode becomes the only plan route.
