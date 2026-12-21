import { createHash } from "node:crypto"
import { resolveClaudeCodeVersion } from "./claude-version.ts"
import { recoverRevokedAccessToken } from "./credentials.ts"

const BILLING_SALT = "59cf53e54c78"
const CCH_PLACEHOLDER = "cch=00000"
const MASK_64 = 0xffffffffffffffffn
const PRIME64_1 = 0x9e3779b185ebca87n
const PRIME64_2 = 0xc2b2ae3d27d4eb4fn
const PRIME64_3 = 0x165667b19e3779f9n
const PRIME64_4 = 0x85ebca77c2b2ae63n
const PRIME64_5 = 0x27d4eb2f165667c5n

export const CC_ENTRYPOINT = "sdk-cli"

/**
 * `cc_turn_origin` — must agree with the claimed entrypoint.
 * Live 2.1.288 `claude -p` / sdk-cli sends `sdk`; interactive TUI sends `human`.
 */
export const CC_TURN_ORIGIN = "sdk"

/** Pi main-thread traffic. Live 2.1.288 sdk-cli captures set this on every main request. */
export const CC_REQUEST_CLASS = "main"

/** First-turn values native 2.1.288 always appends on first-party sdk-cli. */
export const CC_PROMPT_INDEX = 0
export const CC_TURN_INDEX = 1

// SDK/runtime identity Claude Code reports in X-Stainless-* headers. The package
// version moved 0.112.1 → 0.127.0 in 2.1.285 and 0.127.0 → 0.128.0 in 2.1.288.
// Runtime moved v26.3.0 → v26.12.1 in 2.1.311; timeout is unchanged since
// 2.1.266. These do not move every release. pi's own SDK/runtime versions are
// different fingerprints, so these overrides stay.
export const CC_SDK_PACKAGE_VERSION = "0.128.0"
export const CC_RUNTIME_VERSION = "v26.12.1"
export const CC_STAINLESS_TIMEOUT = "600"
export const AGENT_SDK_IDENTITY =
    "You are a Claude agent, built on Anthropic's Claude Agent SDK."
export const LEGACY_CLI_IDENTITY =
    "You are Claude Code, Anthropic's official CLI for Claude."

// Verified 2026-09-10 against two live Claude Code 2.1.267 captures: the seed
// still reproduces native cch exactly (it has not rotated since 2.1.220-2.1.234).
// Override via ANTHROPIC_CCH_SEED.
const DEFAULT_CCH_SEED = 0x4d659218e32a3268n

// The 1M-context beta is model-gated in Claude Code; inserted per request by
// the fetch patch for models with a 1M window.
export const LONG_CONTEXT_BETA = "context-1m-2025-08-07"

// Claude Code's 200K-window models. Everything else in pi's Claude catalog
// (fable-5, opus-4-6/7/8, opus-5, sonnet-4-5/4-6/5) is 1M-capable.
const CONTEXT_200K_MODEL = /^claude-(haiku-4-5|opus-4-5)(?:-|$)/

export function supportsLongContextBeta(model: string | undefined): boolean {
    return typeof model === "string" && !CONTEXT_200K_MODEL.test(model)
}

// Claude Code's first-party beta set shared by the six current models under
// non-auto `claude -p` / sdk-cli, minus the model-gated 1M beta. Native
// 2.1.319 adds tool-provenance to all six and to a Bash continuation.
// Re-captured 2026-10-18: mid-conversation-system is now a headerless
// capability in native Claude Code, not an advertised beta.
// `afk-mode` and `dangerous-tool-use` are auto-mode only (2.1.284 defaults
// interactive *and* bare `-p` to auto; dontAsk/manual/acceptEdits omit them
// and the `safeguards` body). `advisor-tool` is a feature gate and is no
// longer on default sdk-cli. `thinking-display-updates` is NOT in the common
// set; it is added only when the body asks for `thinking.display: "updates"`.
//
// This is merged into pi's computed beta list (see `mergeCapturedBetas`), never
// asserted as a replacement. pi-ai treats a configured `anthropic-beta` header
// as a full override of its own derivation, so handing this list to
// `pi.registerProvider` silently removed every beta pi adds from a model's
// compat flags — including the per-message-effort betas that
// `claude-fable-5-1` and `claude-opus-5` need.
export const CLAUDE_CODE_BETAS = [
    "claude-code-20250219",
    "oauth-2025-04-20",
    "interleaved-thinking-2025-05-14",
    "thinking-token-count-2026-05-13",
    "context-management-2025-06-27",
    "prompt-caching-scope-2026-01-05",
    "tool-provenance-2026-10-26",
    "advanced-tool-use-2025-11-20",
    "effort-2025-11-24",
    "thinking-binding-controls-2026-08-01",
    "extended-cache-ttl-2025-04-11",
    "cache-diagnosis-2026-04-07",
].join(",")

/** Coupled to `thinking.display: "updates"`, not to the model. */
const DISPLAY_UPDATES_BETA = "thinking-display-updates-2026-08-18"
export const THINKING_DISPLAY_UPDATES = "updates"

// 2.1.287 catalog adds mid_conv_tool_change to Sonnet 5.5. Sonnet 5 still
// does not have it. 2.1.288 adds per_turn_timing to Sonnet 5.5's catalog, but
// native sends `timing-2026-09-09` only when CLAUDE_CODE_PER_TURN_TIMING is
// set — dontAsk captures do not include it, so it stays off this list.
// 2.1.293 adds Haiku 5.5: native dontAsk sdk-cli sends both tool changes
// and per-turn control. Older Haiku models keep their existing gates.
// 2.1.354 adds Sonnet 5.6 to the tool-change gate (Opus 5/4.8 already match);
// both Opus 5.6 and Sonnet 5.6 add per-turn control.
const MID_CONVERSATION_TOOL_CHANGE_MODEL =
    /^claude-(?:fable-5(?:-1)?|opus-(?:4-8|5)|sonnet-5-(?:5|6)|haiku-5-5)(?:-|$)/
/** Native sdk-cli through 2.1.354: Fable 5.1/5.2, Opus 5.5/5.6, Sonnet 5.5/5.6, Haiku 5.5. Not Opus 5 / Sonnet 5. */
const PER_TURN_CONTROL_MODEL =
    /^claude-(?:fable-5-(?:1|2)|opus-5-(?:5|6)|sonnet-5-(?:5|6)|haiku-5-5)(?:-|$)/

/**
 * The Claude Code release this request claims to be.
 *
 * Read from the Claude Code installation on this machine rather than held as a
 * constant, so a Claude Code update needs no code change here. The value goes
 * on the wire twice — as `user-agent` and inside `cc_version=` — and is also an
 * input to the version suffix hash, so a stale copy is both a rejection risk
 * and a fingerprint mismatch. Resolved per call; see ./claude-version.ts.
 */
export function getCliVersion(): string {
    return resolveClaudeCodeVersion().version
}

export function getEntrypoint(): string {
    return process.env.CLAUDE_CODE_ENTRYPOINT ?? CC_ENTRYPOINT
}

export function getCchSeed(): bigint {
    const raw = process.env.ANTHROPIC_CCH_SEED
    if (!raw) return DEFAULT_CCH_SEED
    return BigInt(
        raw.startsWith("0x") || raw.startsWith("0X") ? raw : `0x${raw}`,
    )
}

export function buildUserAgent(): string {
    return (
        process.env.ANTHROPIC_USER_AGENT ??
        `claude-cli/${getCliVersion()} (external, ${getEntrypoint()})`
    )
}

interface Message {
    role?: string
    content?: string | Array<{ type?: string; text?: string }>
}

// Mirrors native Claude Code's prompt extraction (`tls` in the 2.1.267 bundle):
// first user message, first text block. Claude Code computes the billing-header
// version suffix from this string *before* meta reminders are merged into the
// serialized body, which is why a live CC body's first block (a reminder) is not
// the suffix input even though `tls` takes the first text block.
export function extractFirstUserMessageText(messages: Message[]): string {
    const userMsg = messages.find((m) => m.role === "user")
    if (!userMsg) return ""
    const content = userMsg.content
    if (typeof content === "string") return content
    if (Array.isArray(content)) {
        const textBlock = content.find((b) => b.type === "text")
        if (textBlock?.text) return textBlock.text
    }
    return ""
}

export function computeVersionSuffix(
    messageText: string,
    version: string,
): string {
    const sampled = [4, 7, 20]
        .map((i) => (i < messageText.length ? messageText[i] : "0"))
        .join("")
    return createHash("sha256")
        .update(`${BILLING_SALT}${sampled}${version}`)
        .digest("hex")
        .slice(0, 3)
}

function rotateLeft(value: bigint, bits: bigint): bigint {
    const normalized = value & MASK_64
    return ((normalized << bits) | (normalized >> (64n - bits))) & MASK_64
}

function readUint32LE(bytes: Uint8Array, offset: number): bigint {
    return BigInt(
        (bytes[offset] |
            (bytes[offset + 1] << 8) |
            (bytes[offset + 2] << 16) |
            (bytes[offset + 3] << 24)) >>>
            0,
    )
}

function readUint64LE(bytes: Uint8Array, offset: number): bigint {
    return (
        readUint32LE(bytes, offset) | (readUint32LE(bytes, offset + 4) << 32n)
    )
}

function round(accumulator: bigint, input: bigint): bigint {
    const mixed = (accumulator + input * PRIME64_2) & MASK_64
    return (rotateLeft(mixed, 31n) * PRIME64_1) & MASK_64
}

function mergeRound(accumulator: bigint, value: bigint): bigint {
    return ((accumulator ^ round(0n, value)) * PRIME64_1 + PRIME64_4) & MASK_64
}

export function xxHash64(bytes: Uint8Array, seed = 0n): bigint {
    let offset = 0
    let hash: bigint
    if (bytes.length >= 32) {
        let v1 = (seed + PRIME64_1 + PRIME64_2) & MASK_64
        let v2 = (seed + PRIME64_2) & MASK_64
        let v3 = seed & MASK_64
        let v4 = (seed - PRIME64_1) & MASK_64
        while (offset <= bytes.length - 32) {
            v1 = round(v1, readUint64LE(bytes, offset))
            v2 = round(v2, readUint64LE(bytes, offset + 8))
            v3 = round(v3, readUint64LE(bytes, offset + 16))
            v4 = round(v4, readUint64LE(bytes, offset + 24))
            offset += 32
        }
        hash =
            (rotateLeft(v1, 1n) +
                rotateLeft(v2, 7n) +
                rotateLeft(v3, 12n) +
                rotateLeft(v4, 18n)) &
            MASK_64
        hash = mergeRound(hash, v1)
        hash = mergeRound(hash, v2)
        hash = mergeRound(hash, v3)
        hash = mergeRound(hash, v4)
    } else {
        hash = (seed + PRIME64_5) & MASK_64
    }
    hash = (hash + BigInt(bytes.length)) & MASK_64
    while (offset <= bytes.length - 8) {
        const lane = round(0n, readUint64LE(bytes, offset))
        hash = (rotateLeft(hash ^ lane, 27n) * PRIME64_1 + PRIME64_4) & MASK_64
        offset += 8
    }
    if (offset <= bytes.length - 4) {
        hash ^= readUint32LE(bytes, offset) * PRIME64_1
        hash = (rotateLeft(hash, 23n) * PRIME64_2 + PRIME64_3) & MASK_64
        offset += 4
    }
    while (offset < bytes.length) {
        hash ^= BigInt(bytes[offset]) * PRIME64_5
        hash = (rotateLeft(hash, 11n) * PRIME64_1) & MASK_64
        offset++
    }
    hash ^= hash >> 33n
    hash = (hash * PRIME64_2) & MASK_64
    hash ^= hash >> 29n
    hash = (hash * PRIME64_3) & MASK_64
    hash ^= hash >> 32n
    return hash & MASK_64
}

/**
 * Claude Code's hash view: every key named `model` whose value is a string,
 * emptied at any depth.
 *
 * The depth matters. A 2.1.277+ Opus/Fable request embeds the model id a second
 * time inside the `advisor` tool (`{"type":"advisor_20260301","name":"advisor",
 * "model":"claude-opus-5",...}`), and native empties that one too. Emptying only
 * the top-level field reproduced cch for Sonnet and Haiku but missed Opus and
 * Fable on live captures.
 *
 * Schema properties named `model` whose value is an object (e.g. JSON Schema
 * `{ type: "string" }`) are walked, not blanked.
 */
function emptyModelStrings(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(emptyModelStrings)
    if (value === null || typeof value !== "object") return value
    const source = value as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(source)) {
        out[key] =
            key === "model" && typeof val === "string"
                ? ""
                : emptyModelStrings(val)
    }
    return out
}

/**
 * Structure-aware cch: xxHash64 over Claude Code's hash view of the final body —
 * every string-valued `model` emptied and the dispatch-only members omitted.
 *
 * `fallbacks` is *kept* in the hash view: native hashes its own field (often the
 * literal `"default"` on auxiliary traffic). What native drops is `max_tokens`
 * and `fallback_credit_token`. Pi still strips `fallbacks` from the *wire* body
 * in `patchClaudeCodeCch` before calling this (OAuth rejects Pi's array form).
 */
export function computeCchFromBody(body: Record<string, unknown>): string {
    const normalized: Record<string, unknown> = { ...body }
    delete normalized.max_tokens
    delete normalized.fallback_credit_token
    const hash = xxHash64(
        new TextEncoder().encode(JSON.stringify(emptyModelStrings(normalized))),
        getCchSeed(),
    )
    return (hash & 0xfffffn).toString(16).padStart(5, "0")
}

/**
 * Billing header in native sdk-cli field order (unchanged through 2.1.289):
 * `cc_version; cc_entrypoint; cch; cc_prompt_id; cc_turn_origin;
 *  cc_prompt_index; cc_turn_index`.
 *
 * First-turn native values are `cc_prompt_index=0; cc_turn_index=1`.
 * Later-turn counters are not tracked here (same class of omission as
 * `cc_prev_req`): a stale index is worse than the first-turn pair, which
 * native still accepts on every first-party request.
 */
export function buildBillingHeaderValue(
    messages: Message[],
    version: string,
    entrypoint: string,
    promptId: string = crypto.randomUUID(),
    turnOrigin: string | undefined = CC_TURN_ORIGIN,
): string {
    const text = extractFirstUserMessageText(messages)
    const suffix = computeVersionSuffix(text, version)
    const origin =
        turnOrigin !== undefined ? ` cc_turn_origin=${turnOrigin};` : ""
    return (
        `x-anthropic-billing-header: ` +
        `cc_version=${version}.${suffix}; ` +
        `cc_entrypoint=${entrypoint}; ` +
        `${CCH_PLACEHOLDER}; ` +
        `cc_prompt_id=${promptId};` +
        `${origin}` +
        ` cc_prompt_index=${CC_PROMPT_INDEX};` +
        ` cc_turn_index=${CC_TURN_INDEX};`
    )
}

export function patchClaudeCodeCch(serializedBody: string): string {
    let body: Record<string, unknown>
    try {
        const parsed = JSON.parse(serializedBody)
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            throw new Error("not an object")
        }
        body = parsed as Record<string, unknown>
    } catch {
        return serializedBody
    }
    // Pi 0.84+ adds official-API fallbacks on opus-5; Claude Code OAuth rejects the field.
    delete body.fallbacks
    const system = body.system
    if (!Array.isArray(system) || !system[0] || typeof system[0] !== "object") {
        return JSON.stringify(body)
    }
    const billing = system[0] as { text?: string }
    if (typeof billing.text !== "string") return JSON.stringify(body)
    if (!billing.text.startsWith("x-anthropic-billing-header: ")) {
        return JSON.stringify(body)
    }
    if (!billing.text.includes(CCH_PLACEHOLDER)) return JSON.stringify(body)
    if (typeof body.model !== "string" || !("max_tokens" in body)) {
        return JSON.stringify(body)
    }
    const cch = computeCchFromBody(body)
    billing.text = billing.text.replace(CCH_PLACEHOLDER, `cch=${cch}`)
    return JSON.stringify(body)
}

function requestUrl(input: RequestInfo | URL): string {
    if (typeof input === "string") return input
    if (input instanceof URL) return input.toString()
    return input.url
}

function withBetaTrue(url: string): string {
    if (!url.includes("/v1/messages") || url.includes("beta=")) return url
    return url.includes("?") ? `${url}&beta=true` : `${url}?beta=true`
}

function isOAuthAnthropic(headers: Headers): boolean {
    const auth = headers.get("authorization") ?? ""
    return auth.includes("sk-ant-oat")
}

/** What a captured request needs so offline verify can mirror production. */
export interface CapturedRequestShape {
    model?: string
    /** `thinking.display` from the same body — gates display-updates beta. */
    thinkingDisplay?: string
}

function shapeFromSerializedBody(serialized: string): CapturedRequestShape {
    try {
        const parsed = JSON.parse(serialized) as {
            model?: unknown
            thinking?: { display?: unknown }
        }
        return {
            model: typeof parsed.model === "string" ? parsed.model : undefined,
            thinkingDisplay:
                typeof parsed.thinking?.display === "string"
                    ? parsed.thinking.display
                    : undefined,
        }
    } catch {
        return {}
    }
}

/**
 * Merge Claude Code's captured first-party beta set into the list pi computed
 * for this request, keeping pi's entries and their order intact.
 *
 * pi-ai decides its beta list in `getBetaFeatures()` and treats a configured
 * `anthropic-beta` header as a complete replacement (`configuredFeatures !==
 * undefined` returns early). Declaring the captured set as a provider header
 * therefore *subtracted* betas pi derives from a model's compat flags. For
 * models with `supportsMidConvoEffort` that dropped
 * `mid-conversation-output-config-2026-07-01` and
 * `thinking-binding-controls-2026-08-01`, and the API answered
 * `messages.N.output_config: Extra inputs are not permitted`.
 *
 * Merging here instead makes the captured set purely additive: pi stays
 * authoritative for feature betas, so betas for future pi features cannot be
 * dropped by this extension.
 */
export function mergeCapturedBetas(
    headers: Headers,
    request: string | CapturedRequestShape | undefined = {},
): void {
    const shape =
        typeof request === "string" ? { model: request } : (request ?? {})
    const current = headers.get("anthropic-beta")
    const betas = (current ?? "")
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)
    for (const beta of capturedBetasFor(shape)) {
        if (!betas.includes(beta)) betas.push(beta)
    }
    headers.set("anthropic-beta", betas.join(","))
}

/**
 * Current live-captured Claude Code betas for one request, including
 * model-gated entries. Shared by the fetch merge path and
 * `scripts/verify-fingerprint.ts` so offline compare cannot drift from what
 * production would emit for the same model.
 *
 * Fallback betas (`server-side-fallback`, `fallback-credit`) are omitted: native
 * 2.1.288 sdk-cli main requests do not send them (they ride with a `fallbacks`
 * body field on auxiliary traffic only). Advertising them without that field is
 * something native never does; Pi also strips `fallbacks` on OAuth.
 * `afk-mode` and `dangerous-tool-use` are omitted for the same reason: 2.1.288
 * sends them only from auto mode, coupled to a `safeguards` body Pi does not
 * send. Default bare `claude -p` is now auto; non-auto `-p` matches this set.
 * `inline-tools` and `advisor-tool` stay omitted: same remote gates as 2.1.287
 * (`tengu_brisk_meadow`, `tengu_sage_compass2`), not a version default. This
 * account had both on; disabling advisor removed only `advisor-tool`.
 */
export function capturedBetasFor(request: CapturedRequestShape): string[] {
    const betas = CLAUDE_CODE_BETAS.split(",")
    const model = request.model

    if (model) {
        // Same wire position as native, after the now-headerless system gate.
        const afterSystem = betas.indexOf("prompt-caching-scope-2026-01-05") + 1
        const systemBetas: string[] = []
        if (PER_TURN_CONTROL_MODEL.test(model)) {
            systemBetas.push("per-turn-control-2026-07-01")
        }
        if (MID_CONVERSATION_TOOL_CHANGE_MODEL.test(model)) {
            systemBetas.push("mid-conversation-tool-changes-2026-07-01")
        }
        betas.splice(afterSystem, 0, ...systemBetas)
    }

    if (request.thinkingDisplay === THINKING_DISPLAY_UPDATES) {
        const afterEffort = betas.indexOf("effort-2025-11-24") + 1
        const at = betas.indexOf(DISPLAY_UPDATES_BETA)
        if (at < 0) {
            betas.splice(
                afterEffort > 0 ? afterEffort : betas.length,
                0,
                DISPLAY_UPDATES_BETA,
            )
        }
    }

    return betas
}

function insertBeta(headers: Headers, beta: string): void {
    const current = headers.get("anthropic-beta")
    if (!current) return
    const betas = current
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)
    if (betas.includes(beta)) return
    const anchor = betas.indexOf("oauth-2025-04-20")
    betas.splice(anchor >= 0 ? anchor + 1 : betas.length, 0, beta)
    headers.set("anthropic-beta", betas.join(","))
}

/**
 * Close the remaining client-identity gaps between pi's SDK and Claude Code:
 * Stainless version/timeout/runtime headers, main request-class, and the
 * model-gated 1M beta. `x-cc-atis` is deliberately omitted — wrong/stale pin is
 * worse than none (see docs/HANDOFF-2.1.278-SDK-CLI.md).
 */
export function applyClaudeCodeHeaderFidelity(
    headers: Headers,
    serializedBody: string | undefined,
): void {
    headers.set("x-stainless-package-version", CC_SDK_PACKAGE_VERSION)
    headers.set("x-stainless-timeout", CC_STAINLESS_TIMEOUT)
    headers.set("x-stainless-runtime-version", CC_RUNTIME_VERSION)
    headers.set("x-claude-code-request-class", CC_REQUEST_CLASS)
    // Claude Code's SDK client sets dangerouslyAllowBrowser, which emits this
    // on every first-party request. It is not an experiment gate.
    headers.set("anthropic-dangerous-direct-browser-access", "true")
    if (serializedBody === undefined) return
    const shape = shapeFromSerializedBody(serializedBody)
    if (supportsLongContextBeta(shape.model)) {
        insertBeta(headers, LONG_CONTEXT_BETA)
    }
}

const REVOKED_ACCESS_TOKEN = /OAuth access token has been revoked/i

/**
 * Live 2.1.288 sends `x-claude-code-prompt-id` equal to billing `cc_prompt_id`.
 * Read it from the billing block only, so a user message that quotes the field
 * cannot redirect the header.
 */
export function applyClaudeCodePromptId(
    headers: Headers,
    serializedBody: string | undefined,
): void {
    if (!serializedBody) return
    try {
        const parsed = JSON.parse(serializedBody) as {
            system?: Array<{ text?: unknown }>
        }
        const text = parsed.system?.[0]?.text
        if (typeof text !== "string") return
        if (!text.startsWith("x-anthropic-billing-header:")) return
        const promptId = /cc_prompt_id=([0-9a-f-]{36})/i.exec(text)?.[1]
        if (promptId) headers.set("x-claude-code-prompt-id", promptId)
    } catch {
        // Non-JSON bodies are not Claude Code message requests.
    }
}

/**
 * One replay after a revoked-token 401. `recover` must re-read storage before
 * refreshing: a concurrent Claude Code refresh already rotated the token, and
 * refreshing again would consume the new refresh token.
 */
export async function retryIfOAuthRevoked(
    response: Response,
    replay: (accessToken: string) => Promise<Response>,
    recover: () => string | null | Promise<string | null>,
): Promise<Response> {
    if (response.status !== 401) return response
    const body = await response.clone().text()
    if (!REVOKED_ACCESS_TOKEN.test(body)) return response
    const recovered = await recover()
    if (!recovered) return response
    return replay(recovered)
}

let fetchPatched = false
let activeSessionId: string | undefined

export function setActiveSessionId(sessionId: string | undefined): void {
    activeSessionId = sessionId
}

/** Patch global fetch so cch is computed on the final SDK JSON body. */
export function installClaudeCodeFetchPatch(
    shapeAuxiliary: (payload: unknown) => unknown | undefined,
): void {
    if (fetchPatched) return
    fetchPatched = true
    const original = globalThis.fetch.bind(globalThis)
    globalThis.fetch = async (input, init) => {
        const headers = new Headers(
            input instanceof Request ? input.headers : undefined,
        )
        if (init?.headers) {
            for (const [name, value] of new Headers(init.headers)) {
                headers.set(name, value)
            }
        }
        if (!isOAuthAnthropic(headers)) {
            return original(input as RequestInfo, init)
        }

        const url = withBetaTrue(requestUrl(input as RequestInfo | URL))
        if (!headers.has("x-client-request-id")) {
            headers.set("x-client-request-id", crypto.randomUUID())
        }
        if (activeSessionId && !headers.has("x-claude-code-session-id")) {
            headers.set("x-claude-code-session-id", activeSessionId)
        }

        let serializedBody =
            typeof init?.body === "string"
                ? init.body
                : input instanceof Request
                  ? await input.clone().text()
                  : undefined
        // Pi's compaction bypasses before_provider_request; other auxiliary
        // calls may do so too. At the last wire boundary, shape only unshaped
        // bodies; already-shaped main turns retain their original prompt ID.
        if (serializedBody !== undefined) {
            let parsed: unknown
            try {
                const target = new URL(url)
                if (
                    target.protocol === "https:" &&
                    target.host === "api.anthropic.com" &&
                    target.pathname === "/v1/messages"
                ) {
                    parsed = JSON.parse(serializedBody) as unknown
                }
            } catch {
                // An invalid URL or non-JSON body is not a Messages payload.
            }
            if (
                parsed &&
                typeof parsed === "object" &&
                !Array.isArray(parsed)
            ) {
                const system = (parsed as { system?: unknown }).system
                const first = Array.isArray(system) ? system[0] : undefined
                const text =
                    first && typeof first === "object"
                        ? (first as { text?: unknown }).text
                        : undefined
                if (
                    typeof text !== "string" ||
                    !text.startsWith("x-anthropic-billing-header:")
                ) {
                    const shaped = shapeAuxiliary(parsed)
                    if (shaped !== undefined)
                        serializedBody = JSON.stringify(shaped)
                }
            }
        }
        applyClaudeCodeHeaderFidelity(headers, serializedBody)
        mergeCapturedBetas(
            headers,
            serializedBody === undefined
                ? {}
                : shapeFromSerializedBody(serializedBody),
        )
        applyClaudeCodePromptId(headers, serializedBody)
        // Re-assert the user-agent per request. The provider registration sets
        // it once at extension load, so a Claude Code update mid-session would
        // leave every later request claiming the old release while the billing
        // header (built per request) claimed the new one.
        headers.set("user-agent", buildUserAgent())

        const body =
            serializedBody === undefined
                ? init?.body
                : patchClaudeCodeCch(serializedBody)
        const method =
            init?.method ??
            (input instanceof Request ? input.method : undefined)
        const signal =
            init?.signal ??
            (input instanceof Request ? input.signal : undefined)
        const send = (accessToken?: string) => {
            if (accessToken) {
                headers.set("authorization", `Bearer ${accessToken}`)
            }
            return original(url, { ...init, method, headers, body, signal })
        }
        const failedAccessToken = headers
            .get("authorization")
            ?.replace(/^Bearer\s+/i, "")
        return retryIfOAuthRevoked(
            await send(),
            (accessToken) => send(accessToken),
            () =>
                failedAccessToken
                    ? recoverRevokedAccessToken(failedAccessToken)
                    : null,
        )
    }
}
