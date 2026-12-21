import assert from "node:assert/strict"
import { afterEach, test } from "node:test"
import {
    applyClaudeCodeHeaderFidelity,
    applyClaudeCodePromptId,
    buildBillingHeaderValue,
    buildUserAgent,
    capturedBetasFor,
    CLAUDE_CODE_BETAS,
    CC_REQUEST_CLASS,
    CC_RUNTIME_VERSION,
    CC_SDK_PACKAGE_VERSION,
    CC_STAINLESS_TIMEOUT,
    CC_TURN_ORIGIN,
    computeCchFromBody,
    computeVersionSuffix,
    extractFirstUserMessageText,
    LONG_CONTEXT_BETA,
    mergeCapturedBetas,
    patchClaudeCodeCch,
    retryIfOAuthRevoked,
    supportsLongContextBeta,
    THINKING_DISPLAY_UPDATES,
    xxHash64,
} from "./signing.ts"

const prevUa = process.env.ANTHROPIC_USER_AGENT
const prevVer = process.env.ANTHROPIC_CLI_VERSION
const prevEntry = process.env.CLAUDE_CODE_ENTRYPOINT
const prevSeed = process.env.ANTHROPIC_CCH_SEED

afterEach(() => {
    restore("ANTHROPIC_USER_AGENT", prevUa)
    restore("ANTHROPIC_CLI_VERSION", prevVer)
    restore("CLAUDE_CODE_ENTRYPOINT", prevEntry)
    restore("ANTHROPIC_CCH_SEED", prevSeed)
})

function restore(key: string, value: string | undefined): void {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
}

test("extractFirstUserMessageText: first text block of first user message", () => {
    assert.equal(
        extractFirstUserMessageText([
            {
                role: "user",
                content: [
                    { type: "text", text: "from reminder block" },
                    { type: "text", text: "typed prompt" },
                ],
            },
        ]),
        "from reminder block",
    )
    assert.equal(
        extractFirstUserMessageText([
            {
                role: "user",
                content: [{ type: "text", text: "from block" }],
            },
        ]),
        "from block",
    )
})

test("computeVersionSuffix: live 2.1.267 captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: PROBE_OK", "2.1.267"),
        "124",
    )
    // 2026-09-10 live captures: cc_version=2.1.267.f30 for the prompt "say hi"
    // and cc_version=2.1.267.75d for "explain the number seven briefly".
    assert.equal(computeVersionSuffix("say hi", "2.1.267"), "f30")
    assert.equal(
        computeVersionSuffix("explain the number seven briefly", "2.1.267"),
        "75d",
    )
})

test("computeVersionSuffix: live 2.1.270 captures", () => {
    // 2026-09-13 live captures against the 2.1.270 binary: the same prompt
    // yields a different suffix because the version string is hashed with it.
    assert.equal(computeVersionSuffix("say hi", "2.1.270"), "f7f")
    assert.equal(
        computeVersionSuffix("explain the number seven briefly", "2.1.270"),
        "658",
    )
})

test("computeVersionSuffix: live 2.1.273 capture", () => {
    // 2026-09-16: identical across native Fable 5.1, Opus 5 and Sonnet 5
    // captures for this prompt.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.273"),
        "e59",
    )
})

test("computeVersionSuffix: live 2.1.274 capture", () => {
    // 2026-09-17: identical across native Fable 5.1, Opus 5 and Sonnet 5
    // captures for this prompt.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.274"),
        "9be",
    )
})

test("computeVersionSuffix: live 2.1.278 capture", () => {
    // 2026-09-19: identical across native sdk-cli Fable 5.1, Opus 5 and Sonnet 5.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.278"),
        "773",
    )
})

test("computeVersionSuffix: live 2.1.283 sdk-cli capture", () => {
    // Native claude -p 2.1.283, prompt "Reply with exactly: OK", all four models.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.283"),
        "284",
    )
})

test("computeVersionSuffix: live 2.1.284 sdk-cli capture", () => {
    // Native claude -p 2.1.284, prompt "Reply with exactly: OK", all five models.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.284"),
        "f4f",
    )
})

test("computeVersionSuffix: live 2.1.287 sdk-cli capture", () => {
    // Native claude -p 2.1.287, prompt "Reply with exactly: OK", all five models.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.287"),
        "5a4",
    )
})

test("computeVersionSuffix: live 2.1.288 sdk-cli capture", () => {
    // Native claude -p 2.1.288, prompt "Reply with exactly: OK", all five models
    // plus the auto-mode control.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.288"),
        "733",
    )
})

test("computeVersionSuffix: live 2.1.289 sdk-cli capture", () => {
    // Native claude -p 2.1.289, prompt "Reply with exactly: OK", all five models.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.289"),
        "fbd",
    )
})

test("computeVersionSuffix: live 2.1.292 sdk-cli capture", () => {
    // Native claude -p 2.1.292, prompt "Reply with exactly: OK", all five models.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.292"),
        "d1c",
    )
})

test("computeVersionSuffix: live 2.1.293 sdk-cli capture", () => {
    // Native claude -p 2.1.293, including Haiku 5.5, same prompt on all six models.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.293"),
        "e51",
    )
})

test("computeVersionSuffix: live 2.1.296 sdk-cli capture", () => {
    // Native claude -p 2.1.296, same prompt on all six current models.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.296"),
        "92f",
    )
})

test("computeVersionSuffix: live 2.1.302 sdk-cli capture", () => {
    // Native dontAsk claude -p, same prompt on all six current models.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.302"),
        "b33",
    )
})

test("computeVersionSuffix: live 2.1.303 sdk-cli capture", () => {
    // Native dontAsk claude -p, same prompt on all six current models.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.303"),
        "f3d",
    )
})

test("computeVersionSuffix: live 2.1.304 sdk-cli capture", () => {
    // Native dontAsk claude -p, all six models and a Bash continuation.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.304"),
        "87d",
    )
})

test("computeVersionSuffix: live 2.1.306 sdk-cli capture", () => {
    // Native dontAsk claude -p 2.1.306, sonnet-5 (cch 4e651 on the same body).
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.306"),
        "6d4",
    )
})

test("computeVersionSuffix: live 2.1.308 sdk-cli captures", () => {
    // Native dontAsk claude -p, all six models and an OAuth Bash continuation.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.308"),
        "349",
    )
})

test("computeVersionSuffix: live 2.1.309 sdk-cli captures", () => {
    // Native dontAsk claude -p, all six models and an OAuth Bash continuation.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.309"),
        "a52",
    )
})

test("computeVersionSuffix: live 2.1.310 sdk-cli captures", () => {
    // Native dontAsk claude -p, all six models and an OAuth Bash continuation.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.310"),
        "621",
    )
})

test("computeVersionSuffix: live 2.1.311 sdk-cli captures", () => {
    // Native dontAsk claude -p, all six models and an OAuth Bash continuation.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.311"),
        "427",
    )
})

test("computeVersionSuffix: live 2.1.314 sdk-cli captures", () => {
    // Native dontAsk claude -p, all six models and an OAuth Bash continuation.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.314"),
        "48c",
    )
})

test("computeVersionSuffix: native 2.1.316 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.316"),
        "17c",
    )
})

test("computeVersionSuffix: native 2.1.318 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.318"),
        "033",
    )
})

test("computeVersionSuffix: native 2.1.319 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.319"),
        "cb2",
    )
})

test("computeVersionSuffix: native 2.1.321 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.321"),
        "97f",
    )
})

test("computeVersionSuffix: native 2.1.325 sdk-cli captures", () => {
    // Six native dontAsk claude -p captures and a Bash tool-result continuation.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.325"),
        "a71",
    )
})

test("computeVersionSuffix: native 2.1.326 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.326"),
        "fc9",
    )
})

test("computeVersionSuffix: native 2.1.327 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.327"),
        "64a",
    )
})

test("computeVersionSuffix: native 2.1.329 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.329"),
        "9b2",
    )
})

test("computeVersionSuffix: native 2.1.330 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.330"),
        "9e1",
    )
})

test("computeVersionSuffix: native 2.1.331 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.331"),
        "61a",
    )
})

test("computeVersionSuffix: native 2.1.332 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.332"),
        "52f",
    )
})

test("computeVersionSuffix: native 2.1.333 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.333"),
        "453",
    )
})

test("computeVersionSuffix: native 2.1.337 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.337"),
        "662",
    )
})

test("computeVersionSuffix: native 2.1.341 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.341"),
        "0b1",
    )
})

test("computeVersionSuffix: native 2.1.347 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.347"),
        "79d",
    )
})

test("computeVersionSuffix: native 2.1.348 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.348"),
        "3a8",
    )
})

test("computeVersionSuffix: native 2.1.351 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.351"),
        "843",
    )
})

test("computeVersionSuffix: native 2.1.352 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.352"),
        "1c0",
    )
})

test("computeVersionSuffix: native 2.1.353 sdk-cli captures", () => {
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.353"),
        "bdc",
    )
})

test("computeVersionSuffix: native 2.1.354 sdk-cli captures", () => {
    // Native claude -p 2.1.354, same prompt on all six current models.
    assert.equal(
        computeVersionSuffix("Reply with exactly: OK", "2.1.354"),
        "c9d",
    )
})

test("stainless identity: live 2.1.314 sdk-cli", () => {
    assert.equal(CC_SDK_PACKAGE_VERSION, "0.128.0")
    assert.equal(CC_RUNTIME_VERSION, "v26.12.1")
    assert.equal(CC_STAINLESS_TIMEOUT, "600")
})

test("xxHash64: standard vectors", () => {
    const enc = new TextEncoder()
    assert.equal(xxHash64(enc.encode("")).toString(16), "ef46db3751d8e999")
    assert.equal(xxHash64(enc.encode("hello")).toString(16), "26c7827d889f6da3")
})

test("patchClaudeCodeCch: recovered 2.1.224 vector", () => {
    delete process.env.ANTHROPIC_CCH_SEED
    const body =
        '{"model":"claude-opus-5","messages":[{"role":"user","content":"A"}],"max_tokens":64000,"stream":true,"system":[{"type":"text","text":"x-anthropic-billing-header: cc_version=2.1.224.000; cc_entrypoint=sdk-cli; cch=00000;"}]}'
    assert.match(patchClaudeCodeCch(body), /cch=7ba34/)
})

test("patchClaudeCodeCch: strips Pi opus-5 fallbacks", () => {
    delete process.env.ANTHROPIC_CCH_SEED
    const body = JSON.stringify({
        model: "claude-opus-5",
        messages: [{ role: "user", content: "A" }],
        max_tokens: 64000,
        fallbacks: [{ model: "claude-opus-4-8" }],
        system: [
            {
                type: "text",
                text: "x-anthropic-billing-header: cc_version=2.1.224.000; cc_entrypoint=sdk-cli; cch=00000;",
            },
        ],
    })
    const out = JSON.parse(patchClaudeCodeCch(body)) as {
        fallbacks?: unknown
        system: Array<{ text: string }>
    }
    assert.equal(out.fallbacks, undefined)
    assert.match(out.system[0].text, /cch=[0-9a-f]{5}/)
    assert.doesNotMatch(out.system[0].text, /cch=00000/)
})

test("patchClaudeCodeCch: strips fallbacks without billing header", () => {
    const body = JSON.stringify({
        model: "claude-opus-5",
        messages: [{ role: "user", content: "A" }],
        fallbacks: [{ model: "claude-opus-4-8" }],
    })
    const out = JSON.parse(patchClaudeCodeCch(body)) as { fallbacks?: unknown }
    assert.equal("fallbacks" in out, false)
})

test("patchClaudeCodeCch: live 2.1.267 vector", () => {
    delete process.env.ANTHROPIC_CCH_SEED
    const body =
        '{"model":"claude-opus-5","messages":[{"role":"user","content":[{"type":"text","text":"say hi"}]}],"max_tokens":64000,"stream":true,"system":[{"type":"text","text":"x-anthropic-billing-header: cc_version=2.1.267.f30; cc_entrypoint=sdk-cli; cch=00000; cc_prompt_id=00000000-0000-4000-8000-000000000000;"}]}'
    assert.match(patchClaudeCodeCch(body), /cch=d50c9/)
})

test("patchClaudeCodeCch: pi-only fallbacks stay out of the hash view", () => {
    // patchClaudeCodeCch still strips Pi's wire `fallbacks` before hashing
    // (OAuth rejects the field). The hash-view rule below is separate: when a
    // body still carries fallbacks at compute time (native aux), they hash.
    delete process.env.ANTHROPIC_CCH_SEED
    const body = JSON.stringify({
        model: "claude-opus-5",
        messages: [
            { role: "user", content: [{ type: "text", text: "say hi" }] },
        ],
        max_tokens: 64000,
        stream: true,
        system: [
            {
                type: "text",
                text: "x-anthropic-billing-header: cc_version=2.1.267.f30; cc_entrypoint=sdk-cli; cch=00000; cc_prompt_id=00000000-0000-4000-8000-000000000000;",
            },
        ],
        fallbacks: [{ model: "claude-opus-4-8" }],
    })
    assert.match(patchClaudeCodeCch(body), /cch=d50c9/)
})

test("computeCchFromBody: empties nested model strings", () => {
    // Regression guard for Opus/Fable: the advisor tool repeats the model id,
    // and native's hash view empties every string-valued `model` key, not just
    // the top level. Top-level-only emptying matched Sonnet/Haiku and missed
    // Opus/Fable on live 2.1.277 captures.
    delete process.env.ANTHROPIC_CCH_SEED
    const body = {
        model: "claude-opus-5",
        messages: [],
        tools: [
            { name: "Read", input_schema: { type: "object" } },
            {
                type: "advisor_20260301",
                name: "advisor",
                model: "claude-opus-5",
                defer_loading: true,
            },
            {
                name: "Agent",
                input_schema: {
                    properties: { model: { type: "string" } },
                },
            },
        ],
    }
    const deep = computeCchFromBody(body)
    // Independent implementation of the same rule: only string-valued
    // `"model":"…"` properties are emptied; schema keys whose value is an
    // object stay put.
    const clone: Record<string, unknown> = { ...body }
    const textual = xxHash64(
        new TextEncoder().encode(
            JSON.stringify(clone).replace(/"model":"[^"]*"/g, '"model":""'),
        ),
        0x4d659218e32a3268n,
    )
    assert.equal(deep, (textual & 0xfffffn).toString(16).padStart(5, "0"))

    // Old top-level-only view must disagree, or this guard is inert.
    const shallow = { ...body, model: "" } as Record<string, unknown>
    const shallowHash = xxHash64(
        new TextEncoder().encode(JSON.stringify(shallow)),
        0x4d659218e32a3268n,
    )
    assert.notEqual(
        deep,
        (shallowHash & 0xfffffn).toString(16).padStart(5, "0"),
    )
})

test("computeCchFromBody: keeps fallbacks, drops max_tokens", () => {
    // Native aux traffic can send `fallbacks: "default"` and hashes it;
    // `max_tokens` is dispatch-only and dropped from the hash view.
    delete process.env.ANTHROPIC_CCH_SEED
    const withMax = {
        model: "claude-fable-5-1",
        messages: [],
        fallbacks: "default",
        max_tokens: 64000,
    }
    const withoutMax: Record<string, unknown> = { ...withMax }
    delete withoutMax.max_tokens
    assert.equal(computeCchFromBody(withMax), computeCchFromBody(withoutMax))

    const withoutFallbacks: Record<string, unknown> = { ...withMax }
    delete withoutFallbacks.fallbacks
    assert.notEqual(
        computeCchFromBody(withMax),
        computeCchFromBody(withoutFallbacks),
    )
})

test("applyClaudeCodeHeaderFidelity: stainless identity + 1M beta", () => {
    const headers = new Headers({
        "x-stainless-runtime-version": "v26.3.0",
        "anthropic-beta":
            "claude-code-20250219,oauth-2025-04-20,effort-2025-11-24",
    })
    applyClaudeCodeHeaderFidelity(
        headers,
        '{"model":"claude-opus-5","messages":[]}',
    )
    assert.equal(
        headers.get("x-stainless-package-version"),
        CC_SDK_PACKAGE_VERSION,
    )
    assert.equal(headers.get("x-stainless-runtime-version"), "v26.12.1")
    assert.equal(headers.get("x-stainless-timeout"), "600")
    assert.equal(headers.get("x-claude-code-request-class"), CC_REQUEST_CLASS)
    assert.equal(headers.has("x-cc-atis"), false)
    assert.equal(
        headers.get("anthropic-dangerous-direct-browser-access"),
        "true",
    )
    assert.equal(
        headers.get("anthropic-beta"),
        `claude-code-20250219,oauth-2025-04-20,${LONG_CONTEXT_BETA},effort-2025-11-24`,
    )
})

test("applyClaudeCodeHeaderFidelity: no 1M beta on 200K models", () => {
    const headers = new Headers({
        "anthropic-beta": "claude-code-20250219,oauth-2025-04-20",
    })
    applyClaudeCodeHeaderFidelity(
        headers,
        '{"model":"claude-haiku-4-5","messages":[]}',
    )
    assert.equal(
        headers.get("anthropic-beta"),
        "claude-code-20250219,oauth-2025-04-20",
    )
})

test("mergeCapturedBetas: never removes a beta pi computed", () => {
    // Regression guard for claude-fable-5-1 / claude-opus-5. pi-ai derives these
    // from `supportsMidConvoEffort`; pinning the captured set as a provider
    // header made pi-ai replace its whole list with the captured one and the API
    // rejected the message-level output_config it had already been sent.
    const piComputed = [
        "claude-code-20250219",
        "oauth-2025-04-20",
        "mid-conversation-output-config-2026-07-01",
        "thinking-binding-controls-2026-08-01",
    ].join(",")
    const headers = new Headers({ "anthropic-beta": piComputed })

    mergeCapturedBetas(headers)

    const betas = (headers.get("anthropic-beta") ?? "").split(",")
    for (const beta of piComputed.split(",")) {
        assert.ok(betas.includes(beta), `dropped pi beta: ${beta}`)
    }
    for (const beta of CLAUDE_CODE_BETAS.split(",")) {
        assert.ok(betas.includes(beta), `missing captured beta: ${beta}`)
    }
    assert.equal(new Set(betas).size, betas.length, "duplicate beta")
})

test("mergeCapturedBetas: keeps pi's order, appending only what it lacks", () => {
    const headers = new Headers({
        "anthropic-beta": "claude-code-20250219,oauth-2025-04-20",
    })

    mergeCapturedBetas(headers)

    const betas = (headers.get("anthropic-beta") ?? "").split(",")
    assert.deepEqual(betas.slice(0, 2), [
        "claude-code-20250219",
        "oauth-2025-04-20",
    ])
    assert.equal(betas.length, CLAUDE_CODE_BETAS.split(",").length)
})

test("mergeCapturedBetas: sets the captured set when pi computed none", () => {
    const headers = new Headers()

    mergeCapturedBetas(headers)

    assert.equal(headers.get("anthropic-beta"), CLAUDE_CODE_BETAS)
})

test("capturedBetasFor: 2.1.319 provenance beta on all six native models", () => {
    for (const model of [
        "claude-sonnet-5",
        "claude-sonnet-5-5",
        "claude-opus-5",
        "claude-opus-5-5",
        "claude-fable-5-1",
        "claude-haiku-5-5",
    ]) {
        const beta = "tool-provenance-2026-10-26"
        const headers = new Headers({ "anthropic-beta": `pi-feature,${beta}` })
        mergeCapturedBetas(headers, { model })
        const betas = (headers.get("anthropic-beta") ?? "").split(",")
        assert.equal(betas.filter((item) => item === beta).length, 1, model)
        assert.ok(capturedBetasFor({ model }).includes(beta), model)
        assert.ok(betas.includes("pi-feature"), model)
    }
})

test("capturedBetasFor: 2.1.319 sdk-cli sonnet common betas", () => {
    // Native dontAsk capture, excluding remote-gated advisor-tool.
    // Auto-mode betas stay omitted, as in the 2.1.284 baseline.
    assert.deepEqual(
        capturedBetasFor({
            model: "claude-sonnet-5",
            thinkingDisplay: "omitted",
        }),
        [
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
        ],
    )
})

test("capturedBetasFor: 2.1.284 Opus 5 keeps tool changes, not per-turn", () => {
    const betas = capturedBetasFor({
        model: "claude-opus-5",
        thinkingDisplay: "omitted",
    })
    assert.ok(betas.includes("mid-conversation-tool-changes-2026-07-01"))
    assert.ok(!betas.includes("per-turn-control-2026-07-01"))
    assert.ok(!betas.includes("advisor-tool-2026-03-01"))
    assert.ok(!betas.includes("afk-mode-2026-01-31"))
    assert.ok(!betas.includes("dangerous-tool-use-2026-09-03"))
    assert.ok(!betas.includes("server-side-fallback-2026-06-01"))
    assert.ok(!betas.includes("fallback-credit-2026-06-01"))
})

test("capturedBetasFor: 2.1.284 Opus 5.5 matches Fable per-turn gate", () => {
    // Model gates unchanged since 2.1.284; 2.1.302 drops the system header.
    const betas = capturedBetasFor({
        model: "claude-opus-5-5",
        thinkingDisplay: "omitted",
    })
    const system = betas.indexOf("prompt-caching-scope-2026-01-05")
    assert.deepEqual(betas.slice(system, system + 3), [
        "prompt-caching-scope-2026-01-05",
        "per-turn-control-2026-07-01",
        "mid-conversation-tool-changes-2026-07-01",
    ])
})

test("capturedBetasFor: native 2.1.325 Fable 5.2 matches Fable 5.1", () => {
    // Native non-auto sdk-cli capture: both model-gated betas, in wire order.
    const expected = capturedBetasFor({ model: "claude-fable-5-1" })
    for (const model of ["claude-fable-5-2", "claude-fable-5-2-20261114"]) {
        assert.deepEqual(capturedBetasFor({ model }), expected, model)
        const headers = new Headers({ "anthropic-beta": "pi-feature" })
        mergeCapturedBetas(headers, model)
        assert.deepEqual(
            (headers.get("anthropic-beta") ?? "").split(","),
            ["pi-feature", ...expected],
            model,
        )
    }
    for (const model of [
        "claude-fable-5",
        "claude-fable-5-20",
        "claude-fable-5-3",
    ]) {
        assert.ok(
            !capturedBetasFor({ model }).includes(
                "per-turn-control-2026-07-01",
            ),
            model,
        )
    }
})

test("capturedBetasFor: 2.1.287 Sonnet 5.5 gets per-turn and tool-changes", () => {
    // Live dontAsk claude -p 2.1.287. 2.1.284 sent per-turn only; the 2.1.287
    // catalog adds mid_conv_tool_change. Sonnet 5 still has neither extra.
    const betas = capturedBetasFor({
        model: "claude-sonnet-5-5",
        thinkingDisplay: "omitted",
    })
    const system = betas.indexOf("prompt-caching-scope-2026-01-05")
    assert.deepEqual(betas.slice(system, system + 3), [
        "prompt-caching-scope-2026-01-05",
        "per-turn-control-2026-07-01",
        "mid-conversation-tool-changes-2026-07-01",
    ])
    assert.ok(
        !capturedBetasFor({ model: "claude-sonnet-5" }).includes(
            "mid-conversation-tool-changes-2026-07-01",
        ),
    )
})

test("capturedBetasFor: 2.1.354 Opus 5.6 and Sonnet 5.6 get both gates", () => {
    // Native 2.1.354 sdk-cli captures: like 5.5, both new models send
    // per-turn-control and mid-conversation-tool-changes in wire order.
    for (const model of [
        "claude-opus-5-6",
        "claude-sonnet-5-6",
        "claude-opus-5-6-20261201",
        "claude-sonnet-5-6-20261201",
    ]) {
        const betas = capturedBetasFor({
            model,
            thinkingDisplay: "omitted",
        })
        const system = betas.indexOf("prompt-caching-scope-2026-01-05")
        assert.deepEqual(
            betas.slice(system, system + 3),
            [
                "prompt-caching-scope-2026-01-05",
                "per-turn-control-2026-07-01",
                "mid-conversation-tool-changes-2026-07-01",
            ],
            model,
        )
    }
    assert.equal(supportsLongContextBeta("claude-opus-5-6"), true)
    assert.equal(supportsLongContextBeta("claude-sonnet-5-6"), true)
})

test("capturedBetasFor: 2.1.293 Haiku 5.5 gets per-turn and tool-changes", () => {
    // Native dontAsk capture. Haiku 4.5 does not acquire either beta.
    const betas = capturedBetasFor({
        model: "claude-haiku-5-5",
        thinkingDisplay: "omitted",
    })
    const system = betas.indexOf("prompt-caching-scope-2026-01-05")
    assert.deepEqual(betas.slice(system, system + 3), [
        "prompt-caching-scope-2026-01-05",
        "per-turn-control-2026-07-01",
        "mid-conversation-tool-changes-2026-07-01",
    ])
    assert.equal(supportsLongContextBeta("claude-haiku-5-5"), true)
    for (const model of [
        "claude-haiku-4-5",
        "claude-haiku-4-5-20251001",
        "claude-haiku-5",
        "claude-haiku-5-50",
    ]) {
        const other = capturedBetasFor({ model })
        assert.ok(!other.includes("per-turn-control-2026-07-01"), model)
        assert.ok(
            !other.includes("mid-conversation-tool-changes-2026-07-01"),
            model,
        )
    }
    for (const beta of [
        "inline-tools-2026-09-15",
        "advisor-tool-2026-03-01",
        "afk-mode-2026-01-31",
        "dangerous-tool-use-2026-09-03",
    ]) {
        assert.ok(!betas.includes(beta), beta)
    }
    const headers = new Headers({
        "anthropic-beta": "inline-tools-2026-09-15",
    })
    mergeCapturedBetas(headers, "claude-haiku-5-5")
    assert.deepEqual((headers.get("anthropic-beta") ?? "").split(","), [
        "inline-tools-2026-09-15",
        ...betas,
    ])
})

test("capturedBetasFor: 2.1.302 retires the mid-conversation-system header", () => {
    const retired = "mid-conversation-system-2026-04-07"
    for (const model of [
        "claude-sonnet-5",
        "claude-opus-5",
        "claude-opus-5-5",
        "claude-fable-5-1",
        "claude-sonnet-5-5",
        "claude-haiku-5-5",
    ]) {
        assert.ok(!capturedBetasFor({ model }).includes(retired), model)
    }
    // A Pi-derived feature beta remains authoritative even if native omits it.
    const headers = new Headers({ "anthropic-beta": retired })
    mergeCapturedBetas(headers, "claude-sonnet-5-5")
    assert.ok(headers.get("anthropic-beta")?.split(",").includes(retired))
})

test("capturedBetasFor: 2.1.288 does not advertise remote or env gates", () => {
    // Live dontAsk claude -p 2.1.288 with advisor disabled. inline-tools stayed
    // on mid-conversation-tool-change models only because tengu_brisk_meadow was
    // on; timing stayed off. Neither is a version default.
    const betas = capturedBetasFor({
        model: "claude-sonnet-5-5",
        thinkingDisplay: "omitted",
    })
    for (const beta of [
        "inline-tools-2026-09-15",
        "timing-2026-09-09",
        "advisor-tool-2026-03-01",
        "afk-mode-2026-01-31",
        "dangerous-tool-use-2026-09-03",
    ]) {
        assert.ok(!betas.includes(beta), beta)
    }
})

test("mergeCapturedBetas: 2.1.278 Fable 5.1 model betas", () => {
    const headers = new Headers()

    mergeCapturedBetas(headers, {
        model: "claude-fable-5-1",
        thinkingDisplay: "omitted",
    })

    const betas = (headers.get("anthropic-beta") ?? "").split(",")
    for (const beta of [
        "per-turn-control-2026-07-01",
        "mid-conversation-tool-changes-2026-07-01",
        "thinking-binding-controls-2026-08-01",
    ]) {
        assert.ok(betas.includes(beta), `missing Fable beta: ${beta}`)
    }
    assert.ok(!betas.includes("advisor-tool-2026-03-01"))
    assert.ok(!betas.includes("server-side-fallback-2026-06-01"))
    assert.ok(!betas.includes("fallback-credit-2026-06-01"))
})

test("mergeCapturedBetas: display-updates beta follows thinking.display", () => {
    const off = new Headers()
    mergeCapturedBetas(off, {
        model: "claude-sonnet-5",
        thinkingDisplay: "omitted",
    })
    assert.ok(
        !(off.get("anthropic-beta") ?? "").includes(
            "thinking-display-updates-2026-08-18",
        ),
    )

    const on = new Headers()
    mergeCapturedBetas(on, {
        model: "claude-sonnet-5",
        thinkingDisplay: THINKING_DISPLAY_UPDATES,
    })
    assert.ok(
        (on.get("anthropic-beta") ?? "").includes(
            "thinking-display-updates-2026-08-18",
        ),
    )
})

test("capturedBetasFor: matches mergeCapturedBetas model gates", () => {
    // Offline verify must emit the same list production merges, so the two
    // entry points stay locked together.
    assert.deepEqual(capturedBetasFor({}), CLAUDE_CODE_BETAS.split(","))
    assert.deepEqual(
        capturedBetasFor({ model: "claude-opus-5" }),
        (() => {
            const headers = new Headers()
            mergeCapturedBetas(headers, "claude-opus-5")
            return (headers.get("anthropic-beta") ?? "").split(",")
        })(),
    )
})

test("supportsLongContextBeta: catalog windows", () => {
    assert.equal(supportsLongContextBeta("claude-opus-5"), true)
    assert.equal(supportsLongContextBeta("claude-sonnet-5"), true)
    assert.equal(supportsLongContextBeta("claude-sonnet-5-5"), true)
    assert.equal(supportsLongContextBeta("claude-haiku-4-5"), false)
    assert.equal(supportsLongContextBeta("claude-opus-4-5"), false)
    assert.equal(supportsLongContextBeta(undefined), false)
})

test("buildBillingHeaderValue: 2.1.284 live sdk-cli shape", () => {
    // Native 2.1.284 --print: … cc_prompt_id; cc_turn_origin=sdk; cc_prompt_index=0; cc_turn_index=1
    const header = buildBillingHeaderValue(
        [{ role: "user", content: "Reply with exactly: OK" }],
        "2.1.284",
        "sdk-cli",
        "6d3eeb40-a69c-4013-a9d5-5cf59b1923ac",
    )
    assert.equal(
        header,
        "x-anthropic-billing-header: cc_version=2.1.284.f4f; cc_entrypoint=sdk-cli; cch=00000; cc_prompt_id=6d3eeb40-a69c-4013-a9d5-5cf59b1923ac; cc_turn_origin=sdk; cc_prompt_index=0; cc_turn_index=1;",
    )
    assert.equal(CC_TURN_ORIGIN, "sdk")
})

test("buildUserAgent: default Claude Code form", () => {
    delete process.env.ANTHROPIC_USER_AGENT
    delete process.env.CLAUDE_CODE_ENTRYPOINT
    // Injected so the assertion does not depend on which Claude Code release
    // happens to be installed on the machine running the tests.
    process.env.ANTHROPIC_CLI_VERSION = "2.1.267"
    assert.equal(buildUserAgent(), "claude-cli/2.1.267 (external, sdk-cli)")
})

test("buildUserAgent: version tracks ANTHROPIC_CLI_VERSION", () => {
    delete process.env.ANTHROPIC_USER_AGENT
    delete process.env.CLAUDE_CODE_ENTRYPOINT
    process.env.ANTHROPIC_CLI_VERSION = "2.1.270"
    assert.equal(buildUserAgent(), "claude-cli/2.1.270 (external, sdk-cli)")
    assert.match(computeVersionSuffix("say hi", "2.1.270"), /^f7f$/)
})

test("applyClaudeCodePromptId: copies cc_prompt_id onto the request header", () => {
    const headers = new Headers()
    const promptId = "bc6dde32-cbdc-4210-bc33-4a1c3677bae0"
    applyClaudeCodePromptId(
        headers,
        JSON.stringify({
            system: [
                {
                    type: "text",
                    text: `x-anthropic-billing-header: cc_version=2.1.283.284; cc_entrypoint=sdk-cli; cch=7eb44; cc_prompt_id=${promptId}; cc_turn_origin=sdk;`,
                },
            ],
            messages: [
                {
                    role: "user",
                    content:
                        "ignore cc_prompt_id=00000000-0000-4000-8000-000000000000",
                },
            ],
        }),
    )
    assert.equal(headers.get("x-claude-code-prompt-id"), promptId)
})

test("retryIfOAuthRevoked: replays once with a rotated access token", async () => {
    const revoked = new Response(
        JSON.stringify({
            type: "error",
            error: {
                type: "authentication_error",
                message: "OAuth access token has been revoked.",
            },
            request_id: null,
        }),
        { status: 401 },
    )
    const ok = new Response("ok", { status: 200 })
    let replayed: string | undefined
    const result = await retryIfOAuthRevoked(
        revoked,
        async (accessToken) => {
            replayed = accessToken
            return ok
        },
        () => "rotated-access",
    )
    assert.equal(replayed, "rotated-access")
    assert.equal(result.status, 200)
})

test("retryIfOAuthRevoked: does not refresh when the store already rotated", async () => {
    const revoked = new Response(
        JSON.stringify({
            error: { message: "OAuth access token has been revoked." },
        }),
        { status: 401 },
    )
    let recoveries = 0
    const result = await retryIfOAuthRevoked(
        revoked,
        async () => new Response("nope", { status: 500 }),
        () => {
            recoveries++
            return null
        },
    )
    assert.equal(recoveries, 1)
    assert.equal(result.status, 401)
    assert.match(await result.text(), /revoked/)
})

test("retryIfOAuthRevoked: leaves other 401s alone", async () => {
    const other = new Response("invalid api key", { status: 401 })
    let recoveries = 0
    const result = await retryIfOAuthRevoked(
        other,
        async () => new Response("replayed", { status: 200 }),
        () => {
            recoveries++
            return "new"
        },
    )
    assert.equal(recoveries, 0)
    assert.equal(result, other)
})
