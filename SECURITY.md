# Security and privacy review policy

This is a public repository. Never include credentials, real customer or employee records, operational screenshots or confidential metrics in public comments, commits, logs, artifacts or review prompts. Use synthetic fixtures in isolated test environments; do not access production databases or messaging integrations in automated tests.

Review changes for authentication and authorization regressions, server-side permission enforcement, data leakage, unsafe input handling, external data transfers, and secret handling. Do not alter production credentials, access rules, or deployment workflows without explicit human authorization.

For automation, use minimal permissions and narrowly scoped secrets. Never execute untrusted PR code with privileged credentials. Validate event provenance and approved task scope outside model-generated text, avoid shell interpolation of event content, deduplicate persistently, cap review/fix loops at three, stop on ambiguous outcomes, and require human approval for merge and deployment. Keep sensitive details out of public logs and comments.

Report suspected security issues privately to the repository owner using an approved channel; do not post exploit details or sensitive evidence in a public issue. If a private channel is unavailable, report only that private review is required.

## Independent review gate for security-sensitive changes

Changes to authentication, authorization, database rules, encryption and key handling, server/API code (Apps Script) or deployment and automation settings are security-sensitive (criteria: `.github/security-review.json`). For such pull requests the `security-review` commit status passes only when an independent Codex review exists for the PR's final head commit, is completed, and has no unresolved findings; tests run in `PR 검사`. Ordinary UI changes pass immediately. Gate code runs from the default branch and never executes pull request code. Procedure, branch protection settings and the Silmari key revocation and rotation runbook: `docs/security-review.md`.
