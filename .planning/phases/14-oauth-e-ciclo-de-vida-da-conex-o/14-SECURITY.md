---
phase: "14"
slug: "oauth-e-ciclo-de-vida-da-conex-o"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-11-19"
---

# Phase 14 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Register authored at plan time in the five `14-0*-PLAN.md` `<threat_model>` blocks
> (register_authored_at_plan_time: true). Verified against the implementation AFTER the
> code-review fixes recorded in `14-REVIEW.md` / `14-REVIEW-FIX.md`.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Browser → Cloud Function | Bearer Firebase ID token; all handlers authenticated except the protocol callback | Private JSON with `no-store`; closed status enum / HTTPS auth URL only |
| Browser → Firestore | Default-deny client rules on all `sharepoint*` collections | No client credential reads |
| Cloud Function → Firestore | Admin SDK, keyed by verified `companyId` | Short-lived OAuth transactions; AES-256-GCM token envelopes; connection binding |
| Frontend → User | Badge/identity from backend only; unknown values neutral | Enum status, account email, persisted timestamp, generic reason |
| Developer → Package registry | Human trust decision (`blocking-human`) before installing a `SUS` package | `msal==1.39.0` legitimacy evidence only; no real credentials |
| Human checkpoint → Auto-mode | `blocking-human` cannot be auto-approved even with `auto_advance=true` | Approval recorded before any requirements mutation |
| Cloud Function → Microsoft identity platform | Isolated `msal_client.py`; MSAL owns HTTPS/state/PKCE/nonce | Client secret from Secret Manager; authority from verified tenant |
| Cloud Function → Microsoft Graph | Isolated `graph_client.py`, fixed host, explicit timeout | Access token as Bearer only; three-field profile projection |
| MSAL cache → Firestore envelope | Serialization crosses into AES-256-GCM before persistence | Encrypted cache never crosses to the browser |
| Microsoft → `sharepoint_oauth_callback` | Sole public `form_post` protocol exception | `code`/`state` in form body only; never in query string |
| Callback → Browser | Fixed `302 /settings` redirect | No query, fragment, token, code, state or secret |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-14-01 | Spoofing | `sharepoint_connection_status` | critical | mitigate | `@_authenticated` + Bearer/`AuthContext`; 401 via `private_error` | closed |
| T-14-02 | Information Disclosure | `responses.private_json` | high | mitigate | Immutable `PRIVATE_NO_STORE_HEADERS`; generic `ErrorKind` messages | closed |
| T-14-03 | Tampering | `test_endpoint_guards.py` | high | mitigate | AST guard: all handlers authenticated except sole `PUBLIC_ENDPOINTS` callback | closed |
| T-14-04 | Spoofing | `IntegrationsSection.tsx` | medium | mitigate | Closed enum allow-list + neutral `Status indisponível` fallback; no inferred positive status | closed |
| T-14-05 | Information Disclosure | `IntegrationsSection.tsx`, `.env.example` | high | mitigate | No `VITE_` credential; no browser storage; URL base is public only | closed |
| T-14-SC | Tampering | `msal` / `requirements.txt` (supply chain) | high | mitigate | `SUS` audit + `blocking-human` checkpoint + `depends_on: 14-02`; single pinned line; MSAL import isolated | closed |
| T-14-06 | Supply Chain | `requirements.txt` | high | mitigate | No dependency mutation in 14-02; only `msal==1.39.0` added in 14-03; no lockfile | closed |
| T-14-07 | Information Disclosure | Checkpoint instructions | low | accept | Checkpoint requests only public PyPI/GitHub/docs pages; no credential asked or shown | closed (accepted risk) |
| T-14-08 | Tampering | `msal_client.build_confidential_client` | critical | mitigate | Authority from `ms_tenant_id`, secret from `secret_provider`; no handler-supplied credential | closed |
| T-14-09 | Information Disclosure | `msal_client` logs | critical | mitigate | No logging of token/cache/nonce/claims; mock-only tests; allow-listed logging | closed |
| T-14-10 | Spoofing | `ms_allowed_tenant_ids` | high | mitigate | Comma-parsed allowlist required by `require_identifiers`; `tid` validated in callback | closed |
| T-14-11 | Elevation of Privilege | `SHAREPOINT_SCOPES` | high | mitigate | Exact D-05 tuple asserted by test; no directory/app-only scope | closed |
| T-14-12 | Denial of Service | `graph_client` HTTP | medium | mitigate | Explicit 10s timeout, bounded 3-field mapping, sanitized errors, no body echo | closed |
| T-14-13 | Spoofing | `sharepoint_oauth_start` | critical | mitigate | `_authenticated` supplies UID/companyId; identity never read from request body | closed |
| T-14-14 | Tampering | `state`/`nonce`/PKCE | critical | mitigate | SHA-256 hashes, MSAL-owned nonce, atomic transactional consume+delete, 600s expiry, claim comparison | closed |
| T-14-15 | Elevation of Privilege | Microsoft `tid` | critical | mitigate | `tid` validated against backend allowlist; Firebase `companyId`/UID authoritative | closed |
| T-14-16 | Information Disclosure | Callback redirect | high | mitigate | Fixed `Location: /settings`, no query/fragment; sanitized `private_error`; top-level error boundary | closed |
| T-14-17 | Tampering | Token cache | critical | mitigate | `encrypt_blob` AES-256-GCM, purpose `msal-cache-v1`, keyVersion from config; no filesystem/browser storage | closed |
| T-14-18 | Repudiation | Security logs | medium | mitigate | `LOG_ALLOWED_KEYS` allow-list + redaction; no code/state/nonce/token/claims/ciphertext | closed |
| T-14-19 | Spoofing | `sharepoint_disconnect` | critical | mitigate | `_authenticated`; identity from verified Firebase token; body credentials ignored | closed |
| T-14-20 | Information Disclosure | Status payload | high | mitigate | Enum + email + persisted timestamp + generic `reconnect_required`; no error strings | closed |
| T-14-21 | Tampering | `sharepointApi.ts` | high | mitigate | HTTPS/Microsoft-host validation; no query parsing; no browser persistence; `cache: no-store` | closed |
| T-14-22 | Denial of Service | Revoke call | medium | mitigate | Best-effort revoke with timeout before local cleanup; failure never blocks or leaks | closed |
| T-14-23 | Repudiation | `IntegrationsSection.tsx` | low | mitigate | Backend-owned visible status + neutral fallback; all seven states rendered (human-check skipped per directive) | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on (high) count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

**Verification summary (ASVS L1 grep-depth, deepened across all entry points):**
- `msal` supply-chain checkpoint — `14-RESEARCH.md:172-184` (`## Package Legitimacy Audit`, `msal==1.39.0`=`SUS`), `14-02-PLAN.md:72` (`gate="blocking-human"`), `14-02-SUMMARY.md:37,85-100` (explicit operator approval), `requirements.txt:5` (single pinned line), `main.py` has no outbound imports (`test_endpoint_guards.py:109-120`).
- Single-use OAuth transaction — `oauth.py:401-427` (state, MSAL-owned nonce hash, 600s expiry, PKCE flow in Firestore), `oauth.py:139-163` (atomic consume + delete in `firestore.transactional`), `oauth.py:519-557`; tests `test_oauth_callback.py:249,354,382,407,418`; TTL `firestore.indexes.json:60-66`.
- Public callback exception — `main.py:27` (`PUBLIC_ENDPOINTS`), `main.py:355-376` (sole public handler + WR-01 error boundary), `test_endpoint_guards.py:37-106`.
- No-store / sanitized responses — `responses.py:20-27,95-139`, `oauth.py:461-488`, `test_connection_status.py:444`, `test_logging_redaction.py`.
- Encrypted Firestore cache — `oauth.py:602-633`, `crypto.py:112-168` (AES-256-GCM + AAD binding), `firestore.rules:122-124` (default-deny), `test_crypto.py:53`, `test_oauth_callback.py:281`.
- No browser / temp persistence — `sharepointApi.ts:54-92,109-148`, `test_no_temp_persistence.py:71-99`, `vite-env.d.ts:3-14`, `.env.example:24,30,32-44`.
- Safe disconnect — `oauth.py:328-381`, `main.py:324-345`, `test_disconnect.py:210-328`.
- No identity substitution — `oauth.py:536-549,615-631` (Firebase UID authoritative; MS identity from verified claims), `oauth.py:302-315` (status failure mutates only `status`), `test_oauth_callback.py:443,460`, `test_connection_status.py:318`.
- Automated corroboration after fixes: `pytest -q apis/sharepoint-functions/tests` → **217 passed, 1 skipped** (no manual UAT performed).

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-14-01 | T-14-07 | The package-legitimacy checkpoint instructs the human to inspect only public PyPI (`msal/1.39.0`), the official AzureAD GitHub repo and public MSAL docs. No Microsoft credential, client secret or token is requested, displayed or persisted in the checkpoint; exposure surface is confined to public documentation pages. Severity low. | Operator (in-session approval, `14-02-SUMMARY.md`) | 2026-11-19 |

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-11-19 | 24 | 24 | 0 | gsd-security-auditor (/gsd-secure-phase, State B, post-code-review-fix verification) |

**Residual human verification (non-blocking — not declared threat mitigations, no manual UAT performed):**
1. Supply one MSAL account for silent refresh: `acquire_token_silent(..., account=None)` is a documented no-op in 1.39.0; `_persist_refreshed_cache()` writes back only when MSAL actually returns a mutated cache (WR-02).
2. Deploy the Firestore TTL policy (`firebase deploy --only firestore:indexes`) for abandoned `sharepointOAuthTransactions` (WR-05); the repo config is present, deployment is operational.
3. Register the exact callback URL `https://southamerica-east1-podsadministrator.cloudfunctions.net/sharepoint_oauth_callback` in the Microsoft Entra app registration (WR-04).
4. One live OAuth login / end-of-phase UI human-check of the seven card states remains outstanding by explicit user directive (D-18, D4 in `14-05-SUMMARY.md`); no token, cache, code or state was observed in browser storage because manual UAT was not run.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-11-19
