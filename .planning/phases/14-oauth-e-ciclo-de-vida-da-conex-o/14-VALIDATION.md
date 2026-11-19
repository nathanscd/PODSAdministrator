---
phase: "14"
slug: "oauth-e-ciclo-de-vida-da-conex-o"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-11-18"
validated: "2026-11-19"
---

# Phase 14 — Validation Strategy (Validated)

> Contrato de validação Nyquist da Phase 14, reconstruído em 2026-11-19 a partir dos cinco planos (`14-01`…`14-05`), dos cinco summaries, de `REQUIREMENTS.md` (CONN-01…CONN-08), da seção *Validation Architecture* de `14-RESEARCH.md`, de `14-REVIEW.md`/`14-REVIEW-FIX.md` e dos arquivos de teste reais em `apis/sharepoint-functions/tests/`. Todos os comandos automatizados abaixo foram executados nesta auditoria. Nenhum teste novo foi gerado: não havia gap de bloco, pois todo requisito CONN-01…CONN-08 possui verificação automatizada mapeada e verde. Nenhum UAT manual foi executado, conforme diretriz explícita.

---

## Test Infrastructure

| Propriedade | Valor |
|-------------|-------|
| **Framework** | pytest + pytest-asyncio `[VERIFIED: apis/sharepoint-functions/requirements.txt:5-6]` |
| **Arquivo de config** | `apis/sharepoint-functions/pytest.ini` (`testpaths = tests`, `asyncio_mode = auto`) |
| **Runtime Python** | `backend\.venv\Scripts\python.exe` (Python 3.14.7) |
| **Comando rápido** | `$env:PYTHONDONTWRITEBYTECODE='1'; & "backend\.venv\Scripts\python.exe" -m pytest -q apis/sharepoint-functions/tests/test_oauth_transaction.py apis/sharepoint-functions/tests/test_oauth_callback.py apis/sharepoint-functions/tests/test_connection_status.py apis/sharepoint-functions/tests/test_disconnect.py apis/sharepoint-functions/tests/test_msal_client.py -p no:cacheprovider` |
| **Suíte completa** | `$env:PYTHONDONTWRITEBYTECODE='1'; & "backend\.venv\Scripts\python.exe" -m pytest -q apis/sharepoint-functions/tests -p no:cacheprovider` |
| **Sanidade frontend** | `npm run web:build` `[VERIFIED: package.json — executado nesta auditoria, ✓ built in 34.24s]` |
| **Resultado medido (2026-11-19)** | Backend: `217 passed, 1 skipped, 1 warning in 2.01s`; frontend: build OK (avisos pré-existentes de chunk size e `/grid-pattern.png`) |
| **Latência estimada** | ~2 s (backend) / ~34 s (build); limite de feedback < 90 s |

O `1 skipped` é o teste de regras do Firestore quando `FIRESTORE_EMULATOR_HOST` não está definido (env-gated, herdado da Phase 13). O `1 warning` é o deprecation do pytest-asyncio (`asyncio.get_event_loop_policy`), pré-existente.

---

## Frequência de Amostragem

- **A cada commit de tarefa:** suíte completa (comando acima); medido ~2 s, abaixo de 90 s.
- **A cada merge de wave:** suíte completa + `npm run web:build`; `npm run web:lint` quando houver mudança de frontend (bloqueado por dívida pré-existente — ver Manual-Only).
- **Gate da phase:** suíte completa verde antes de `/gsd-verify-work`; teste de replay com emulador obrigatório quando `FIRESTORE_EMULATOR_HOST` estiver configurado.
- **Nenhum modo watch:** nenhum `<automated>` usa `--watchAll` ou suíte E2E completa.

---

## Mapa Tarefa → Verificação (Per-Task)

| Task ID | Plano | Wave | Requisito | Comportamento seguro | Tipo | Comando automatizado | Arquivo de teste | Status |
|---------|-------|------|-----------|----------------------|------|----------------------|------------------|--------|
| 14-01-01 | 01 | 1 | CONN-01, CONN-06 | Status somente do backend; enum fechado; guard AST com callback reservado | unit/behavioral | `pytest -q tests/test_connection_status.py tests/test_endpoint_guards.py tests/test_no_temp_persistence.py` + `npm run web:build` | `test_connection_status.py`, `test_endpoint_guards.py`, `test_no_temp_persistence.py` | ✅ green |
| 14-01-02 | 01 | 1 | CONN-01 | URL pública tipada; fallback neutro quando não configurada | build | `npm run web:build; if ($?) { npm run web:lint }` | `apps/web/src/vite-env.d.ts`, `.env.example` | ✅ green (build) / ⚠️ lint env-gated |
| 14-02-01 | 02 | 1 | — (gate) | Evidência de auditoria de legitimidade do `msal==1.39.0` validada sem mutar arquivo | static assert | `python -c "… assert '## Package Legitimacy Audit' in t and 'msal==1.39.0' in t and 'SUS' in t"` | `14-RESEARCH.md` | ✅ green |
| 14-02-02 | 02 | 1 | — (gate) | Checkpoint `blocking-human` aprovado por humano (nunca auto-aprovado) | human | — (decisão humana registrada no summary) | `14-02-SUMMARY.md` | ✔ aprovado por humano |
| 14-03-01 | 03 | 2 | CONN-02, CONN-05, CONN-08 | Identificadores OAuth fail-closed; redirect HTTPS exato; escopo não ampliado | unit | `pytest -q tests/test_config_secrets.py tests/test_no_temp_persistence.py` | `test_config_secrets.py`, `test_no_temp_persistence.py` | ✅ green |
| 14-03-02 | 03 | 2 | CONN-05 | MSAL isolado; escopo exato; cache serializável; import isolado | unit | `pytest -q tests/test_msal_client.py tests/test_no_temp_persistence.py` | `test_msal_client.py` | ✅ green |
| 14-03-03 | 03 | 2 | CONN-05, CONN-08 | Graph Bearer-only, timeout, erro sanitizado; revoke best-effort | unit + build | `pytest -q tests/test_msal_client.py tests/test_no_temp_persistence.py tests/test_endpoint_guards.py` + `npm run web:build` | `test_msal_client.py`, `test_endpoint_guards.py` | ✅ green |
| 14-04-01 | 04 | 3 | CONN-02, CONN-03 | Start autenticado; URL HTTPS Microsoft; transação UID/tenant/expiração/PKCE | unit | `pytest -q tests/test_oauth_transaction.py tests/test_endpoint_guards.py tests/test_no_temp_persistence.py` | `test_oauth_transaction.py` | ✅ green |
| 14-04-02 | 04 | 3 | CONN-03, CONN-04 | Consumo atômico antes da redenção; state/nonce/tipo/UID/tenant/expiração/replay recusados | unit | `pytest -q tests/test_oauth_callback.py tests/test_endpoint_guards.py tests/test_no_temp_persistence.py` | `test_oauth_callback.py` | ✅ green |
| 14-04-03 | 04 | 3 | CONN-04, CONN-05, CONN-08 | Redenção, perfil mínimo, fallback 403 por claims, cache AES-256-GCM, redirect limpo | unit + build | `pytest -q tests/test_oauth_callback.py tests/test_msal_client.py tests/test_no_temp_persistence.py` + `npm run web:build` | `test_oauth_callback.py`, `test_msal_client.py` | ✅ green |
| 14-05-01 | 05 | 4 | CONN-06, CONN-08 | Status real via `acquire_token_silent`; falhas conhecidas → `problems`; erro desconhecido neutro | unit | `pytest -q tests/test_connection_status.py tests/test_endpoint_guards.py tests/test_no_temp_persistence.py` | `test_connection_status.py` | ✅ green |
| 14-05-02 | 05 | 4 | CONN-07 | Desconexão apaga envelope, marca `disconnected`, preserva documentos/autoria; revoke não-bloqueante | unit | `pytest -q tests/test_disconnect.py tests/test_endpoint_guards.py tests/test_no_temp_persistence.py` | `test_disconnect.py` | ✅ green |
| 14-05-03 | 05 | 4 | CONN-01, CONN-06 | Card com 7 estados, copy aprovado, AlertDialog/sonner, serviço credential-blind | build + checklist manual | `npm run web:build; if ($?) { npm run web:lint }` | `IntegrationsSection.tsx`, `sharepointApi.ts` | ✅ green (build) / ⚠️ visual manual |

*Legenda: ✅ green · ⚠️ flaky / env-gated / manual-only · ✔ concluído por humano.*

---

## Mapa Requisito → Teste (Nyquist Cross-Reference)

| Requisito | Comportamento verificado | Testes automatizados (arquivo :: teste) | Comando | Status |
|-----------|--------------------------|------------------------------------------|---------|--------|
| CONN-01 | Card substitui placeholder na aba Integrações; nome/descrição/ícone/switch; nenhum status inferido no cliente | `IntegrationsSection.tsx` + `npm run web:build` (sem framework de teste de componente) | `npm run web:build` | ✅ green (build) / ⚠️ visual manual |
| CONN-02 | Start autenticado devolve `authorizationUrl` HTTPS da Microsoft, sem segredo/state/cache | `test_oauth_transaction.py::test_start_flow_returns_https_microsoft_authorization_url`, `::test_start_endpoint_returns_only_authorization_url`, `::test_non_https_authorization_url_is_refused`, `::test_start_endpoint_requires_firebase_bearer`; `test_config_secrets.py::test_invalid_redirect_uri_fails_closed`; `test_msal_client.py::test_initiate_flow_uses_exact_redirect_and_form_post` | `pytest -q tests/test_oauth_transaction.py tests/test_config_secrets.py tests/test_msal_client.py` | ✅ green |
| CONN-03 | Transação com UID, `companyId`, hashes de state/nonce, PKCE, `expiresAt`, `status=pending`; consumo atômico e exclusão; TTL | `test_oauth_transaction.py::test_transaction_binds_uid_tenant_hashes_expiry_pkce_and_pending`; `test_oauth_callback.py::test_transaction_is_consumed_before_redemption`, `::test_abandoned_transactions_have_a_firestore_ttl_policy` | `pytest -q tests/test_oauth_transaction.py tests/test_oauth_callback.py` | ✅ green |
| CONN-04 | `state` adulterado/desconhecido, expiração, replay, nonce, `tid` fora da allowlist, divergência UID/company, código ausente e query string recusados sem credencial | `test_oauth_callback.py::test_tampered_state_is_refused_without_redeeming`, `::test_unknown_state_is_refused`, `::test_expired_transaction_is_refused`, `::test_replayed_transaction_is_refused`, `::test_nonce_mismatch_is_refused_without_persisting`, `::test_unallowed_microsoft_tenant_is_refused`, `::test_uid_mismatch_against_existing_connection_is_refused_without_writes`, `::test_company_mismatch_against_existing_connection_is_refused`, `::test_code_or_state_missing_is_refused`, `::test_query_string_parameters_are_rejected`, `::test_callback_endpoint_is_public_post_only` | `pytest -q tests/test_oauth_callback.py` | ✅ green |
| CONN-05 | Redenção MSAL, perfil mínimo via Graph (fallback 403 por claims), vínculo ao UID, cache cifrado `msal-cache-v1` | `test_oauth_callback.py::test_encrypted_cache_and_connection_are_persisted_without_last_sync`, `::test_graph_403_falls_back_to_id_token_email`, `::test_graph_transport_error_is_refused_without_credential`; `test_msal_client.py::test_redeem_returns_tokens_and_serialized_cache`, `::test_get_me_requests_exact_endpoint_with_bearer_and_timeout`, `::test_cache_round_trip_uses_serializable_cache` | `pytest -q tests/test_oauth_callback.py tests/test_msal_client.py` | ✅ green |
| CONN-06 | Enum fechado (`disabled`/`disconnected`/`connected`/`syncing`/`problems`), identidade/timestamp somente do backend, fallback neutro | `test_connection_status.py::test_connection_status_no_record_returns_disabled`, `::test_connection_status_connected_with_valid_silent_token`, `::test_connection_status_syncing_is_read_through`, `::test_connection_status_unknown_persisted_status_is_problems`, `::test_connection_status_missing_sync_timestamp_stays_absent`, `::test_connection_status_store_failure_returns_neutral_problems` + build | `pytest -q tests/test_connection_status.py` + `npm run web:build` | ✅ green (backend) / ⚠️ visual manual |
| CONN-07 | Desconexão remove envelope/marca `disconnected`, preserva documentos e autoria; revoke falho não bloqueia nem vaza | `test_disconnect.py::test_disconnect_removes_envelope_and_marks_disconnected`, `::test_disconnect_revokes_before_local_cleanup`, `::test_disconnect_revocation_failure_does_not_block_or_leak`, `::test_disconnect_without_silent_token_still_cleans_up` | `pytest -q tests/test_disconnect.py` | ✅ green |
| CONN-08 | Refresh revogado/expirado/consent → `problems` + `reconnect_required`, sem trocar identidade; cache renovado persistido; erros desconhecidos neutros | `test_connection_status.py::test_connection_status_token_failure_persists_problems` (parametrizado), `::test_connection_status_unknown_token_error_never_leaks_details`, `::test_connection_status_persists_refreshed_cache_with_original_key_version`; `test_msal_client.py::test_acquire_token_silent_returns_error_without_logging`, `::test_revoke_failure_is_best_effort_and_sanitized`; `test_disconnect.py` | `pytest -q tests/test_connection_status.py tests/test_msal_client.py tests/test_disconnect.py` | ✅ green |

Notas de rastreabilidade:

- Os 8 Wave 0 test files planejados existem e estão verdes: `test_oauth_transaction.py`, `test_oauth_callback.py`, `test_connection_status.py`, `test_disconnect.py`, `test_msal_client.py`, `test_endpoint_guards.py`, `test_config_secrets.py`, `conftest.py`. O baseline da research (`133 passed`) cresceu para `217 passed` após as cinco plans e os fixes de `14-REVIEW-FIX.md`.
- `14-REVIEW.md` encontrou 1 finding crítico (CR-01: nonce do MSAL sobrescrito, quebrando todo login real) + 5 warnings. Todos os 6 findings in-scope foram corrigidos em commits atômicos (`14-REVIEW-FIX.md`), incluindo teste de contrato offline com o `msal` real que impede regressão dos fakes. IN-01 (info) foi coberto pelas mesmas alterações. Nenhum finding de review permanece sem teste automatizado correspondente.
- O fallback de `accountEmail` quando o Graph responde 403 **não amplia escopo**: D-05 permanece soberano — sem `User.Read`, sem escopo de diretório e sem app-only. `test_scope_constant_is_not_widened()` protege isso.
- O callback é a única exceção pública ao guard AST (`PUBLIC_ENDPOINTS`); `test_endpoint_guards.py` e `test_callback_endpoint_is_public_post_only` protegem a exceção única.
- `msal==1.39.0` entrou na cadeia somente após o `checkpoint:human-verify` do plano 14-02, aprovado explicitamente pelo operador (14-02-SUMMARY.md).
- Nenhum valor de conexão é gravado em `localStorage`, `sessionStorage`, IndexedDB, Cache API, service worker ou arquivo; `test_no_temp_persistence.py` protege a invariante.

---

## Wave 0 Requirements

- [x] `apis/sharepoint-functions/tests/test_oauth_transaction.py` — CONN-02/03
- [x] `apis/sharepoint-functions/tests/test_oauth_callback.py` — CONN-02/04/05
- [x] `apis/sharepoint-functions/tests/test_connection_status.py` — CONN-06/08
- [x] `apis/sharepoint-functions/tests/test_disconnect.py` — CONN-07
- [x] `apis/sharepoint-functions/tests/test_msal_client.py` — CONN-04/05/08 (mocks + contrato MSAL offline)
- [x] `apis/sharepoint-functions/tests/test_endpoint_guards.py` — único callback público
- [x] `apis/sharepoint-functions/tests/test_config_secrets.py`, `tests/conftest.py` — identificadores não secretos
- [x] `apis/sharepoint-functions/tests/test_firestore_rules.py` — exclusão de transação + TTL (fix WR-05)
- [x] `apps/web/src/services/sharepointApi.ts` + `IntegrationsSection.tsx` — CONN-01/02/06/07
- [x] `msal==1.39.0` — aprovado em 14-02, declarado em 14-03

---

## Nyquist Audit Trail (2026-11-19 — State B reconstruction)

| Etapa | Resultado |
|-------|-----------|
| Estado detectado | Sem VALIDATION.md auditado (o arquivo existente era um draft de planejamento, `status: planned`); 5 summaries presentes → State B |
| Artefatos lidos | 5 PLANs, 5 SUMMARYs, REQUIREMENTS.md (CONN-01..08), 14-RESEARCH.md §Validation Architecture, 14-REVIEW.md, 14-REVIEW-FIX.md, deferred-items.md, arquivos de teste reais |
| Gap analysis | 0 gaps de bloco: todo CONN-01..08 possui comando automatizado e teste mapeados; 6 requisitos totalmente automatizados, 2 (CONN-01, CONN-06) com sub-comportamento visual manual-only por ausência de framework de teste de componente |
| Comandos executados | Suíte completa: `217 passed, 1 skipped, 1 warning in 2.01s`; `npm run web:build`: ✓ built in 34.24s |
| Testes novos gerados | Nenhum (sem gap de bloco, conforme diretriz) |
| UAT manual executado | Nenhum (conforme diretriz explícita) |
| Arquivos de implementação modificados | Nenhum |
| Arquivos não relacionados modificados | Nenhum por esta auditoria (dirty tree preexistente preservada) |

---

## Verificações Manuais (fora do escopo automatizado)

| Comportamento | Requisito / Decisão | Por que é manual | Instruções / destino |
|---------------|---------------------|------------------|----------------------|
| Inspeção visual dos estados do card (loading, erro, disabled, disconnected, connected, syncing, problems) | CONN-01, CONN-06, CONN-08 (A6) | Não há framework de teste de componente no frontend; human-check dos planos foi intencionalmente não executado | Checklist manual no navegador após configurar `VITE_SHAREPOINT_FUNCTIONS_URL`; verificar badge/timestamp/copy e ausência de identidade inferida |
| UAT humano do login Microsoft ao vivo (round-trip, consent, redirect `form_post`) | CONN-02, CONN-04, CONN-05; D-18 | Requer tenant real e interação de navegador; nenhuma credencial real nesta phase | Registrar app registration, executar um login real e confirmar que nenhum `code`/`state`/token aparece na URL ou no storage |
| Registro exato do `redirect_uri` no app registration Azure | D-03, D-16 | Exige portal Azure e decisão humana | Registrar byte-for-byte `https://southamerica-east1-podsadministrator.cloudfunctions.net/sharepoint_oauth_callback` (documentado em `.env.example`) |
| Regras Firestore no emulador, contenção transacional e TTL | CONN-03, CONN-04 | `FIRESTORE_EMULATOR_HOST` ausente no ambiente padrão (1 teste skipped) | `firebase emulators:exec --only firestore "..."` (Java 21 + Firebase CLI 15.36.0) e publicar a política TTL de `firestore.indexes.json` |
| Conta MSAL para verificação de silent refresh | WR-02 (residual) | MSAL 1.39.0 faz no-op com `account=None` | Fornecer conta em ambiente de teste e observar reescrita do envelope quando o cache muda |
| Revogação programática (`revokeSignInSessions`) | D-10 | Permissão/consent Graph desconhecidos | Melhor esforço: confirmar que falha nunca bloqueia a limpeza local nem expõe detalhes (já coberto por `test_disconnect_revocation_failure_does_not_block_or_leak`) |
| Headers privados no endpoint deployado | SEC-05 (herdado da Phase 13) | Dependem do runtime em produção | `curl -i` no endpoint real na Phase 18 |
| UAT humano da Phase 13 (5 itens) | D-18 | Adiado por decisão explícita do usuário | Retomar com `/gsd-verify-work 13`; permanece como dependência verificacional do milestone |
| `npm run web:lint` | dívida pré-existente | ESLint 10.0.0 falha ao carregar `apps/web/eslint.config.js` (`TypeError: Plugin "." not found`) antes de analisar arquivos; config não foi tocada por esta phase | Registrado em `deferred-items.md`; `npm run web:build` passa. Fora do escopo da Phase 14. |

**Nada nesta phase é autoaprovado por julgamento humano. UAT manual permanece fora do escopo e adiado por D-18.**

---

## Checklist de Validação

- [x] `workflow.nyquist_validation: true` em `.planning/config.json`.
- [x] Todo `<task>` dos planos 14-01…14-05 possui `<automated>` (exceto o `checkpoint:human-verify`, que égate humano por design, e o human-check visual, não executado por diretriz).
- [x] Nenhum `<automated>` usa modo watch ou suíte E2E completa; latência medida ~2 s (backend) e ~34 s (build), abaixo de 90 s.
- [x] Wave 0 cobre todas as referências MISSING do draft de planejamento.
- [x] Cada requisito CONN-01…CONN-08 possui comando automatizado e teste mapeados, executados e verdes.
- [x] Findings do code review (CR-01, WR-01..WR-05, IN-01) corrigidos com testes automatizados de regressão (`14-REVIEW-FIX.md`).
- [x] UAT humano (D-18) e verificações visuais registradas como manuais/adiadas, nunca autoaprovadas.
- [x] `nyquist_compliant: true` definido no frontmatter (padrão Phase 13: requisitos com comando automatizado mapeado; itens manuais documentados).
- [x] Suíte completa verde e build frontend verde, medidos nesta auditoria.

**Approval:** validated 2026-11-19 — reconstrução auditada a partir dos artefatos da phase; itens manual-only documentados acima; nenhum UAT manual executado, conforme diretriz explícita.
