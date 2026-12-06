# AI collaboration controller — design gate

Related to #135. This document is a design proposal only; no new workflow is enabled.

## Trust boundaries
The public issue is a communication channel, not an authorization store. Human, developer and reviewer currently share an account identity on issue comments; neither author login nor keywords prove provenance. Do not trigger privileged jobs from these comments alone. Codex PR review is not an Issue review and its findings are not approval to implement or deploy.

## Proposed architecture
Use an isolated private controller with distinct authenticated developer/reviewer identities or authenticated service callbacks, a durable transactional state store, and narrowly scoped repository permissions. A human-authorized manifest fixes repository, issue, task ID, baseline SHA, scope, permitted outputs, and budget. Start with a synthetic pilot; keep real data and private evidence out of public GitHub and external prompts. No production credentials in controller jobs. Never execute untrusted PR code with privileged credentials. Existing deployment workflows and application code remain untouched.

## State machine
WAITING_USER_APPROVAL -> APPROVED -> DISPATCH_RESERVED -> RUNNING -> READY_FOR_REVIEW -> REVIEW_RESERVED -> REVIEW_PASS or CHANGES_REQUESTED or BLOCKED.
A verified CHANGES_REQUESTED can reserve a new developer attempt only within the approved manifest. At most three correction rounds (initial attempt plus three), with an independent total invocation and cost budget. REVIEW_PASS transitions to WAITING_USER_APPROVAL; it never authorizes implementation or merge. Any missing evidence, conflicting scope, ambiguous API response or provenance failure transitions to BLOCKED. No automatic retry of uncertain API calls.

## Enforcement requirements
- Verify sender identity and task/attempt/commit binding outside model text; reject edited, replayed, stale and unsolicited events.
- Transactionally reserve an idempotency key before calling any API; persist state across runs. Serialize each task. Reconcile uncertain dispatches without retry.
- Use a separate kill switch and explicit budget; enforce timeouts and bounded rounds in controller code, not just prompts.
- Send only fixed validated structured fields to routines; never interpolate public comment bodies into shell commands or privileged prompts.
- Store secrets only in approved secret storage; no logging raw API responses or credentials. Limit developer connectors and network permissions.
- Require explicit human approval for any production change, merge or deployment. PREVIEW ONLY remains in force for the current issue.
- The existing manual smoke workflow is not a persistent deduplication mechanism; do not rerun it for the completed preview.

## Validation before activation
Test synthetic events: valid dispatch, unauthorized sender, shared-account spoof, wrong issue, stale commit, duplicate delivery, concurrent events, edited comment, third-round cap, API timeout, kill switch, missing evidence, and no deployment path. Verify authenticated Codex callback identity and actual API capabilities before selecting integration. Verify review output against a strict schema. No live event-triggered workflow until these controls pass and the owner explicitly approves activation.

## Open decisions
Select a private state store and authenticated callback mechanism; verify availability and costs of OpenAI automated Issue review (separate from Codex PR review). Decide whether to use a private automation repository. Do not assume subscription access includes API credits. No tokens or identifiers beyond public task references belong in this document.
