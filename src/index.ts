import type {
    ExtensionAPI,
    ExtensionContext,
    ProviderConfig,
} from "@earendil-works/pi-coding-agent"
import {
    forceRefreshActiveCredentials,
    getCachedCredentials,
    getCredentialsForSync,
    initAccounts,
    loadPersistedAccountSource,
    refreshAccountsList,
    saveAccountSource,
    setActiveAccountSource,
    syncAuthJson,
    type ClaudeCredentials,
} from "./credentials.ts"
import { recordAuthEvent } from "./auth-audit.ts"
import { readAllClaudeAccounts, type ClaudeAccount } from "./keychain.ts"
import { initLogger, log } from "./logger.ts"
import {
    buildUserAgent,
    installClaudeCodeFetchPatch,
    setActiveSessionId,
} from "./signing.ts"
import {
    discoverClaudeCodeIdentity,
    injectBillingHeader,
} from "./transforms.ts"
import { augmentClaudeCodeModels } from "./models.ts"

export {
    getCachedCredentials,
    syncAuthJson,
    refreshAccountsList,
    type ClaudeCredentials,
} from "./credentials.ts"
export { readAllClaudeAccounts, type ClaudeAccount } from "./keychain.ts"

// Derive the OAuth types from the official ProviderConfig so the extension
// stays fully typed without importing @earendil-works/pi-ai directly.
type OAuthConfig = NonNullable<ProviderConfig["oauth"]>
type OAuthCreds = Awaited<ReturnType<OAuthConfig["refreshToken"]>>
type LoginCallbacks = Parameters<OAuthConfig["login"]>[0]

const PROVIDER_ID = "anthropic"
const PROVIDER_LABEL = "Claude Code (subscription)"
const SYNC_INTERVAL = 5 * 60 * 1000 // 5 minutes

function toOAuthCreds(creds: ClaudeCredentials): OAuthCreds {
    return {
        access: creds.accessToken,
        refresh: creds.refreshToken,
        expires: creds.expiresAt,
    }
}

/**
 * Inject the active Claude Code credentials into pi's in-memory AuthStorage.
 *
 * pi builds its AuthStorage at startup, before extensions load, so writing
 * auth.json on disk alone is not picked up for the current session (and an
 * existing ANTHROPIC_API_KEY env var would shadow it). Setting the credential
 * directly on the live AuthStorage makes pi use the Claude Code OAuth token
 * immediately — and AuthStorage persists it to auth.json too.
 *
 * pi >= 0.83 removed `ModelRegistry.authStorage` (auth now lives in
 * ModelRuntime, which extensions cannot write), so this is feature-detected:
 * older pi keeps same-session injection, newer pi relies on the auth.json
 * seeding done at extension init (picked up on the next pi start) or on
 * `/login` (extension-provided `oauth.login`, works in-session).
 */
interface LegacyAuthStorage {
    set(provider: string, credential: OAuthCreds & { type: "oauth" }): void
}

function applyCredential(ctx: ExtensionContext): boolean {
    const creds = getCachedCredentials()
    if (!creds) return false

    const credential = {
        type: "oauth" as const,
        access: creds.accessToken,
        refresh: creds.refreshToken,
        expires: creds.expiresAt,
    }

    const registry = ctx.modelRegistry as unknown as {
        authStorage?: LegacyAuthStorage
    }
    if (!registry.authStorage) {
        log("credential_injection_skipped", {
            reason:
                "ModelRegistry.authStorage removed in pi >= 0.83; auth.json " +
                "seeding covers the next session, /login covers this one",
        })
        return false
    }

    try {
        registry.authStorage.set(PROVIDER_ID, credential)
        log("credential_applied", { provider: PROVIDER_ID })
        return true
    } catch (err) {
        log("credential_apply_error", {
            error: err instanceof Error ? err.message : String(err),
        })
        return false
    }
}

/**
 * pi-claude-auth extension.
 *
 * Reads your existing Claude Code OAuth credentials (macOS Keychain or
 * `~/.claude/.credentials.json`) and makes pi authenticate as Claude Code with
 * no separate login:
 *
 * - Injects the credentials into pi's live AuthStorage on every session start
 *   (pi < 0.83; on pi ≥ 0.83 auth.json seeding covers the next session and
 *   `/login` the current one)
 *   (and seeds auth.json) so they take priority over any ANTHROPIC_API_KEY.
 * - Overrides the `anthropic` provider's OAuth lifecycle: refresh goes through
 *   Anthropic's OAuth endpoint (with Claude CLI fallback) and rotated tokens
 *   are written back to the Keychain / credentials file. Multiple accounts are
 *   selectable via `/login`.
 * - Overrides the user-agent to the full Claude Code form and injects the
 *   Claude Code billing header, so requests bill against the Claude Pro/Max
 *   subscription plan rather than pay-as-you-go API credits or extra usage.
 *
 * pi's built-in Anthropic provider supplies the remaining Claude Code fidelity
 * (identity prompt, beta flags, tool naming) for OAuth tokens.
 */
const extension = async (pi: ExtensionAPI): Promise<void> => {
    initLogger()
    installClaudeCodeFetchPatch(injectBillingHeader)
    const identity = discoverClaudeCodeIdentity()

    let accounts: ClaudeAccount[] = []
    try {
        accounts = readAllClaudeAccounts()
    } catch (err) {
        // A throw while reading storage must not disable request shaping: an
        // unshaped request is billed as third-party (see below).
        const error = err instanceof Error ? err.message : String(err)
        log("extension_init_error", { error })
        console.warn(
            "pi-claude-auth: Failed to read Claude Code credentials:",
            error,
        )
        accounts = []
    }

    initAccounts(accounts)

    const persistedSource = loadPersistedAccountSource()
    const defaultAccount =
        accounts.find((a) => a.source === persistedSource) ?? accounts[0]

    if (!defaultAccount) {
        // Shaping below must still run. When no credential carries an access
        // token, pi authenticates with whatever OAuth login it already holds,
        // and the *same* body is accepted when it carries the Claude Code
        // billing header and rejected as third-party when it does not. Bailing
        // out here turned an empty credential store into a 400 outage, not a
        // harmless degradation.
        log("extension_init_no_accounts", {
            reason: "no credential carries an access token",
        })
        recordAuthEvent("shaping_without_credentials")
        console.warn(
            "pi-claude-auth: No usable Claude Code credentials found in the " +
                "Keychain or ~/.claude/.credentials.json. Requests keep their " +
                "Claude Code shape, but run `claude` and log in to restore the " +
                "shared credential.",
        )
    } else {
        setActiveAccountSource(defaultAccount.source)

        log("extension_init", {
            accountCount: accounts.length,
            sources: accounts.map((a) => a.source),
            activeSource: defaultAccount.source,
        })

        // Seed auth.json so pi uses the Claude Code credentials with zero login.
        const initialCreds = getCachedCredentials()
        if (initialCreds) {
            syncAuthJson(initialCreds)
        } else {
            console.warn(
                "pi-claude-auth: Claude credentials are expired and could not be refreshed. Run `claude` to re-authenticate.",
            )
        }

        // Keep auth.json synced with current credentials (no refresh triggered).
        const syncTimer = setInterval(() => {
            try {
                const creds = getCredentialsForSync()
                if (creds) syncAuthJson(creds)
            } catch {
                // Non-fatal
            }
        }, SYNC_INTERVAL)
        syncTimer.unref()
    }

    const oauth: OAuthConfig = {
        name: PROVIDER_LABEL,

        async login(callbacks: LoginCallbacks): Promise<OAuthCreds> {
            const latestAccounts = refreshAccountsList()
            if (latestAccounts.length === 0) {
                throw new Error(
                    "No Claude Code credentials found. Run `claude` to authenticate first.",
                )
            }

            const currentSource =
                loadPersistedAccountSource() ?? defaultAccount?.source
            let chosen =
                latestAccounts.find((a) => a.source === currentSource) ??
                latestAccounts[0]

            // Offer an account picker when multiple Claude Code accounts exist.
            if (latestAccounts.length > 1 && callbacks.onSelect) {
                const picked = await callbacks.onSelect({
                    message: "Select which Claude Code account to use:",
                    options: latestAccounts.map((a) => ({
                        id: a.source,
                        label:
                            a.source === currentSource
                                ? `${a.label} (active)`
                                : a.label,
                    })),
                })
                if (picked) {
                    chosen =
                        latestAccounts.find((a) => a.source === picked) ??
                        chosen
                }
            }

            setActiveAccountSource(chosen.source)
            saveAccountSource(chosen.source)

            const creds = getCachedCredentials() ?? chosen.credentials
            syncAuthJson(creds)
            log("login", { source: chosen.source, label: chosen.label })
            return toOAuthCreds(creds)
        },

        async refreshToken(credentials: OAuthCreds): Promise<OAuthCreds> {
            const fresh = forceRefreshActiveCredentials()
            if (fresh) {
                // No syncAuthJson here: pi calls this hook while holding its
                // auth.json lock and persists the returned credentials itself.
                return toOAuthCreds(fresh)
            }
            log("refresh_token_fallback", {
                reason: "force refresh returned null",
            })
            // Return the supplied credentials unchanged so pi can surface a
            // clear auth error rather than crashing.
            return credentials
        },

        getApiKey(credentials: OAuthCreds): string {
            const latest = getCachedCredentials()
            return latest?.accessToken ?? credentials.access
        },

        // Pi 1.10's catalog predates Opus 5.6 / Sonnet 5.6. Project them from
        // their 5.5 siblings so they work through Pi's existing Anthropic
        // provider without patching core Pi; a future catalog that already
        // lists them is left untouched.
        modifyModels(models) {
            return augmentClaudeCodeModels(models)
        },
    }

    // Override the user-agent to the full Claude Code form
    // (`claude-cli/<version> (external, <entrypoint>)`). pi sends a bare
    // `claude-cli/<version>`, which Anthropic's plan-billing validation does
    // not accept — without this the request bills against extra usage instead
    // of the subscription plan.
    //
    // The Claude Code beta set is deliberately NOT declared here. pi-ai treats
    // a configured `anthropic-beta` header as a full replacement for its own
    // derived list, so pinning the captured set here deleted the betas pi adds
    // from a model's compat flags and broke per-message effort on
    // claude-fable-5-1 / claude-opus-5. The captured set is merged additively at
    // fetch time instead — see `mergeCapturedBetas` in ./signing.ts.
    //
    // Registered only with a Claude Code credential behind it: the billing
    // header below is what keeps plan routing working without one, and it only
    // fires for OAuth-shaped requests, so a user whose only login is an
    // Anthropic API key keeps pi's own identity untouched.
    if (defaultAccount) {
        pi.registerProvider(PROVIDER_ID, {
            oauth,
            headers: {
                "user-agent": buildUserAgent(),
                "x-app": "cli",
            },
        })
    }

    // Inject the live credential into pi's AuthStorage on every session start.
    // This is what makes pi actually use the Claude Code OAuth token (and
    // therefore enter Claude Code stealth mode) instead of falling back to an
    // ANTHROPIC_API_KEY env var or reporting "No API key found".
    pi.on("session_start", async (_event, ctx) => {
        setActiveSessionId(ctx.sessionManager.getSessionId())
        applyCredential(ctx)
    })

    // Inject the Claude Code billing header so requests bill against the
    // Claude Pro/Max subscription rather than pay-as-you-go API credits.
    // pi's built-in Anthropic provider supplies the identity, betas, and
    // user-agent for OAuth tokens but not this header.
    pi.on("before_provider_request", (event, ctx) => {
        try {
            const sessionId = ctx.sessionManager.getSessionId()
            setActiveSessionId(sessionId)
            const updated = injectBillingHeader(
                event.payload,
                sessionId,
                identity,
            )
            if (updated) {
                log("billing_header_injected", {})
                return updated
            }
        } catch (err) {
            log("billing_header_error", {
                error: err instanceof Error ? err.message : String(err),
            })
        }
        return undefined
    })

    log("provider_registered", { provider: PROVIDER_ID })
}

export const ClaudeAuthExtension = extension
export default extension
