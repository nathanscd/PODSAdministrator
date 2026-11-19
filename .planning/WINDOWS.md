---
schema_version: 1
open_count: 1
waived_count: 0
fixed_count: 0
total_count: 1
last_updated: 2026-11-19T13:41:29.816Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 14 | unrun-verify | apps/web/eslint.config.js |  | npm run web:lint unavailable: pre-existing ESLint 10 config error Plugin '.' not found | open |  | 2026-11-19T13:41:29.816Z |  |

````json
[
  {
    "id": 1,
    "kind": "unrun-verify",
    "phase": "14",
    "file": "apps/web/eslint.config.js",
    "line": null,
    "description": "npm run web:lint unavailable: pre-existing ESLint 10 config error Plugin '.' not found",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-11-19T13:41:29.816Z",
    "resolved_at": null
  }
]
````
