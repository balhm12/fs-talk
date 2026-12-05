"""Read-only Codex summary classifier prototype.

Input MUST be freshly retrieved from the authenticated GitHub API by a
trusted adapter for the approved repository and PR. This parser does not
authenticate transport, approve actions, or sign events. The observed
comment schema is not assumed to be a stable vendor API.
"""
import json
import re

BOT_ID = 199175422
APP_ID = 1144995
BOT_LOGIN = "chatgpt-codex-connector[bot]"
MARKER = "<!-- codex-pull-request-review-summary -->"
PATTERN = re.compile(r"<!-- codex-review-state:v1 (.*?) -->", re.DOTALL)

def classify(comment, *, repository, pr, expected_sha, current_sha):
    if repository != "balhm12/fs-talk" or type(pr) is not int or pr != 138:
        return "BLOCKED"
    if not isinstance(expected_sha, str) or not re.fullmatch(r"[0-9a-f]{40}", expected_sha):
        return "BLOCKED"
    if expected_sha != current_sha or not isinstance(comment, dict):
        return "BLOCKED"
    user = comment.get("user")
    app = comment.get("performed_via_github_app")
    if not isinstance(user, dict) or not isinstance(app, dict):
        return "BLOCKED"
    if (user.get("login"), user.get("id"), user.get("type"),
        app.get("id"), app.get("slug")) != (
        BOT_LOGIN, BOT_ID, "Bot", APP_ID, "chatgpt-codex-connector"):
        return "BLOCKED"
    body = comment.get("body")
    if not isinstance(body, str) or len(body)>65536 or not body.startswith(MARKER+"\n"):
        return "BLOCKED"
    matches = PATTERN.findall(body)
    if len(matches)!=1:
        return "BLOCKED"
    def unique(pairs):
        result={}
        for k,v in pairs:
            if k in result:
                raise ValueError("duplicate field")
            result[k]=v
        return result
    try:
        state=json.loads(matches[0],object_pairs_hook=unique)
    except (ValueError, RecursionError):
        return "BLOCKED"
    if not isinstance(state,dict):
        return "BLOCKED"
    review=state.get("code_review")
    if not isinstance(review,dict) or set(review)!={"commit_sha","has_any_findings","has_unresolved_findings","status"}:
        return "BLOCKED"
    if review["commit_sha"]!=expected_sha:
        return "BLOCKED"
    if review["status"] in ("pending","in_progress"):
        return "WAITING"
    if review["status"]!="completed":
        return "BLOCKED"
    any_findings=review["has_any_findings"]
    unresolved=review["has_unresolved_findings"]
    if type(any_findings) is not bool or type(unresolved) is not bool:
        return "BLOCKED"
    if unresolved and not any_findings:
        return "BLOCKED"
    if unresolved:
        return "CHANGES_REQUESTED"
    # Conservative: findings reported but no unresolved findings still
    # require a human decision; don't assume this means approval.
    if any_findings:
        return "BLOCKED"
    return "REVIEW_PASS"
