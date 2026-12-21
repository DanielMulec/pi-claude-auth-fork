import assert from "node:assert/strict"
import { test } from "node:test"
import { augmentClaudeCodeModels } from "./models.ts"

interface FakeModel {
    id: string
    name: string
    provider: string
    cost: { input: number; output: number }
    compat: { supportsMidConvoEffort: boolean }
}

function anthropicCatalog(): FakeModel[] {
    return [
        {
            id: "claude-opus-5-5",
            name: "Claude Opus 5.5",
            provider: "anthropic",
            cost: { input: 4, output: 20 },
            compat: { supportsMidConvoEffort: true },
        },
        {
            id: "claude-sonnet-5-5",
            name: "Claude Sonnet 5.5",
            provider: "anthropic",
            cost: { input: 2, output: 10 },
            compat: { supportsMidConvoEffort: true },
        },
    ]
}

test("augmentClaudeCodeModels: adds Opus 5.6 and Sonnet 5.6 from 5.5 siblings", () => {
    const catalog = anthropicCatalog()
    const augmented = augmentClaudeCodeModels(catalog)

    assert.deepEqual(
        augmented.map((model) => model.id),
        [
            "claude-opus-5-5",
            "claude-sonnet-5-5",
            "claude-opus-5-6",
            "claude-sonnet-5-6",
        ],
    )
    const opus = augmented.find((model) => model.id === "claude-opus-5-6")
    const sonnet = augmented.find((model) => model.id === "claude-sonnet-5-6")
    assert.deepEqual(opus, {
        ...catalog[0],
        id: "claude-opus-5-6",
        name: "Claude Opus 5.6",
    })
    assert.deepEqual(sonnet, {
        ...catalog[1],
        id: "claude-sonnet-5-6",
        name: "Claude Sonnet 5.6",
    })
})

test("augmentClaudeCodeModels: does not mutate input and leaves existing 5.6 models alone", () => {
    const existing = {
        id: "claude-opus-5-6",
        name: "Native Catalog Opus 5.6",
        provider: "anthropic",
        cost: { input: 99, output: 99 },
        compat: { supportsMidConvoEffort: false },
    }
    const catalog = [...anthropicCatalog(), existing]
    const snapshot = structuredClone(catalog)

    const augmented = augmentClaudeCodeModels(catalog)

    assert.deepEqual(catalog, snapshot)
    const matches = augmented.filter((model) => model.id === "claude-opus-5-6")
    assert.equal(matches.length, 1)
    assert.equal(matches[0], existing)
    assert.ok(augmented.some((model) => model.id === "claude-sonnet-5-6"))
})

test("augmentClaudeCodeModels: no 5.5 base means no guessed model", () => {
    const catalog = [
        {
            id: "claude-sonnet-5",
            name: "Claude Sonnet 5",
            provider: "anthropic",
            cost: { input: 2, output: 10 },
            compat: { supportsMidConvoEffort: false },
        },
    ]
    assert.deepEqual(augmentClaudeCodeModels(catalog), catalog)
    assert.deepEqual(augmentClaudeCodeModels([]), [])
})
