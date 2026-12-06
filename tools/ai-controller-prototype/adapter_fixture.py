"""Offline API contract adapter. Deliberately has no network transport.
A future private service must implement authenticated transport, durable
session binding, cost limits, and independently verified result provenance.
Never convert public issue text into an authenticated event.
"""
import re

class UncertainDispatch(Exception):
    """Stop and reconcile; never automatically retry."""

def prepare_request(*, repository, issue, task_id, baseline, attempt, scope):
    if repository != "fixture/repo" or type(issue) is not int or issue != 1:
        raise ValueError("synthetic pilot only")
    if scope != "PREVIEW ONLY" or type(attempt) is not int or not 0 <= attempt <= 3:
        raise ValueError("invalid scope or attempt")
    if not isinstance(task_id,str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}",task_id):
        raise ValueError("invalid task id")
    if not isinstance(baseline,str) or not re.fullmatch(r"[0-9a-f]{40}",baseline):
        raise ValueError("invalid baseline")
    return {"text": (
        "Synthetic offline pilot. No real repository, production data, network, "
        "commits, pushes, PRs, merge or deployment. "
        f"Task {task_id}; baseline {baseline}; attempt {attempt}; PREVIEW ONLY."
    )}

def parse_receipt(status, body):
    # A valid receipt establishes acceptance, not execution completion.
    if type(status) is not int or not 200 <= status < 300 or type(body) is not dict:
        raise UncertainDispatch("dispatch not confirmed")
    session = body.get("claude_code_session_id")
    if body.get("type") != "routine_fire" or not isinstance(session,str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,256}",session):
        raise UncertainDispatch("unexpected receipt")
    return session

def simulate_dispatch(controller, *, dispatch_event, receipt_event_id, transport):
    """Local fixture only; transport is an injected mock, not an HTTP client."""
    if dispatch_event.get("kind") != "dispatch" or dispatch_event.get("principal") != "controller":
        raise ValueError("invalid dispatch fixture")
    body = prepare_request(repository="fixture/repo", issue=1,
        task_id=dispatch_event["task_id"], baseline=dispatch_event["baseline"],
        attempt=dispatch_event["attempt"], scope="PREVIEW ONLY")
    reserved = controller.event(**dispatch_event)
    if reserved != "DISPATCH_RESERVED":
        return reserved, None
    try:
        status, response = transport(body)
        session = parse_receipt(status,response)
    except Exception:
        controller.event(**dict(dispatch_event,event_id=receipt_event_id,
                                kind="uncertain",principal="controller"))
        return "BLOCKED", None
    # Fixture acceptance only. Session binding must be persisted atomically
    # before live acceptance; this prototype intentionally does not do so.
    result = controller.event(**dict(dispatch_event,event_id=receipt_event_id,
                                     kind="accepted",principal="developer"))
    return result, session
