/**
 * Models Claude Code 2.1.354 added that older Pi catalogs do not ship yet.
 *
 * Registered through the OAuth `modifyModels` projection, which Pi runs after
 * merging its built-in and remote catalogs. That keeps Pi's provider code and
 * existing model metadata untouched: each new model is cloned from its 5.5
 * predecessor (same family, context window, effort map, compatibility flags,
 * and pricing), and skipped if a newer Pi catalog already provides it.
 */
export interface ClaudeModelLike {
    id: string
    name: string
}

interface MissingClaudeModel {
    id: string
    name: string
    baseId: string
}

const MISSING_CLAUDE_MODELS: readonly MissingClaudeModel[] = [
    {
        id: "claude-opus-5-6",
        name: "Claude Opus 5.6",
        baseId: "claude-opus-5-5",
    },
    {
        id: "claude-sonnet-5-6",
        name: "Claude Sonnet 5.6",
        baseId: "claude-sonnet-5-5",
    },
]

export function augmentClaudeCodeModels<T extends ClaudeModelLike>(
    models: T[],
): T[] {
    const known = new Set(models.map((model) => model.id))
    const additions: T[] = []
    for (const definition of MISSING_CLAUDE_MODELS) {
        if (known.has(definition.id)) continue
        const base = models.find((model) => model.id === definition.baseId)
        if (!base) continue
        additions.push({
            ...base,
            id: definition.id,
            name: definition.name,
        })
        known.add(definition.id)
    }
    return [...models, ...additions]
}
