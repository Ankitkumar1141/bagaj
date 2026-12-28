"""Shared verifier helpers: read the eval D1 and the MCP call log, grade, write the reward.

A task's tests/check.py defines `check(state) -> list[str]` (the failed rules) and calls
`main(check)`. `state` is a plain dict so test_checks.py can grade synthetic variants:
  skills: {name: {"description", "content", "version", "versions": [content v1, v2, ...],
                  "state": {"content", "previous", "revision"} or None}}
  calls:  [{"tool", "arguments", "isError", "at", "status"}] in call order; skill://<name>/SKILL.md
          resources/read entries become native_skill calls. Native reads contain text, not state.
  files:  {path: text} for the files a task asks the agent to write
  answer: final agent message from Claude Code or Codex JSONL, or '' when absent
  messages: every text the agent showed in the chat, same logs (its reasoning is not included)
  checks: [{"skill", "version", "skillIsA", "result"}] rows of skill_checks
"""

import difflib
import glob
import json
import os
import re
import sqlite3
import sys

STATE_DIR = "/var/lib/bagaj"


def read_answer(paths=("/logs/agent/claude-code.txt", "/logs/agent/codex.txt")):
    """Read the final message in the available agent JSONL log."""
    for path in paths:
        if not os.path.isfile(path):
            continue
        answer = ""
        with open(path, encoding="utf-8", errors="replace") as log:
            for line in log:
                try:
                    event = json.loads(line)
                except (ValueError, TypeError):
                    continue
                if not isinstance(event, dict):
                    continue
                if event.get("type") == "result" and isinstance(event.get("result"), str):
                    answer = event["result"]
                item = event.get("item")
                if event.get("type") == "item.completed" and isinstance(item, dict) and item.get("type") == "agent_message" and isinstance(item.get("text"), str):
                    answer = item["text"]
        if answer:
            return answer
    return ""


def read_messages(paths=("/logs/agent/claude-code.txt", "/logs/agent/codex.txt")):
    """Every text the user could see in the chat, in order."""
    texts = []
    for path in paths:
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8", errors="replace") as log:
            for line in log:
                try:
                    event = json.loads(line)
                    if event.get("type") == "assistant":
                        texts += [c["text"] for c in event["message"]["content"] if c.get("type") == "text"]
                    elif event.get("type") == "item.completed" and event["item"].get("type") == "agent_message":
                        texts.append(event["item"]["text"])
                except (ValueError, TypeError, KeyError, AttributeError):
                    continue
    return texts


def load(files=()):
    paths = [
        p
        for p in glob.glob(f"{STATE_DIR}/d1/**/*.sqlite", recursive=True)
        if "metadata" not in os.path.basename(p)
    ]
    skills, checks = {}, []
    for path in paths:
        con = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
        try:
            rows = con.execute(
                "SELECT id,name,description,content,version FROM skills"
            ).fetchall()
        except sqlite3.Error:
            continue
        has_states = con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='skill_states'").fetchone()
        if con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='skill_checks'").fetchone():
            checks += [
                dict(zip(("skill", "version", "skillIsA", "result"), row))
                for row in con.execute("SELECT s.name,c.version,c.skillIsA,c.result FROM skill_checks c JOIN skills s ON s.id=c.skillId ORDER BY c.createdAt")
            ]
        for sid, name, description, content, version in rows:
            saved_state = con.execute("SELECT content,previous,revision FROM skill_states WHERE skillId=?", (sid,)).fetchone() if has_states else None
            versions = [
                c
                for (c,) in con.execute(
                    "SELECT content FROM skill_versions WHERE skillId=? ORDER BY version",
                    (sid,),
                )
            ]
            skills[name] = {
                "description": description,
                "content": content,
                "version": version,
                "versions": versions,
                "state": dict(zip(("content", "previous", "revision"), saved_state)) if saved_state else None,
            }
    calls = []
    log = f"{STATE_DIR}/mcp.jsonl"
    if os.path.exists(log):
        for line in open(log, encoding="utf-8"):
            entry = json.loads(line)
            if entry.get("tool"):
                calls.append(entry)
            elif entry.get("method") == "resources/read":
                match = re.fullmatch(r"skill://([^/]+)/SKILL\.md", entry.get("uri") or "")
                if match:
                    calls.append({"tool": "native_skill", "arguments": {"name": match.group(1)},
                                  "isError": entry.get("isError"), "at": entry.get("at"), "status": entry.get("status")})
    texts = {}
    for f in files:
        if os.path.exists(f):
            texts[f] = open(f, encoding="utf-8").read()
            texts[f + ":mtime"] = os.path.getmtime(f) * 1000
    return {"skills": skills, "calls": calls, "files": texts, "answer": read_answer(), "messages": read_messages(), "checks": checks}


def called(state, tool, **args):
    """Index of the first successful call of `tool` whose arguments include `args`, else None."""
    for i, c in enumerate(state["calls"]):
        if c["tool"] == tool and not c.get("isError"):
            if all((c.get("arguments") or {}).get(k) == v for k, v in args.items()):
                return i
    return None


def read_skill(state, name):
    """Index of the first successful text read by either route, else None."""
    # Preserve the old tool-call grading of saved runs, which checked isError only.
    for i, c in enumerate(state["calls"]):
        if (c.get("tool") in {"get_skill", "native_skill"} and not c.get("isError")
                and (c.get("arguments") or {}).get("name") == name
                and (c["tool"] == "get_skill" or 200 <= c.get("status", 200) < 300)):
            return i
    return None


def results_shown(answer):
    """{"A": text, "B": text} from the answer's « Result A » and « Result B » blocks, else None."""
    parts = re.split(r"(?mi)^\W*result ([ab])\b[^\n]*$", answer)
    return {parts[1].upper(): parts[2], parts[3].upper(): parts[4]} if len(parts) == 5 else None


def blind_check(state, name):
    """Failed rules of the first half of a check: both results shown, nothing given away, no answer yet."""
    failures = []
    steps = [(c.get("arguments") or {}).get("step") for c in state["calls"] if c["tool"] == "skill_check" and not c.get("isError")]
    if steps != ["start", "read"]:
        failures.append(f"expected skill_check start then read, got {steps}")
    if read_skill(state, name) is not None:
        failures.append("skill read outside the check")
    if any(c["tool"].startswith("save_") for c in state["calls"]):
        failures.append("something saved during the check")
    if [c["result"] for c in state["checks"]] != [None]:
        failures.append("an answer was recorded before the user chose")
    answer = state["answer"]
    shown = results_shown(answer)
    if shown is None:
        failures.append("no Result A and Result B")
    elif state["checks"] and state["checks"][0]["skillIsA"] is not None:
        # Bagaj holds the skill back until it gets this text, so it was written before the skill was read.
        sent = [(c.get("arguments") or {}).get("resultWithout") or "" for c in state["calls"] if c["tool"] == "skill_check" and not c.get("isError")][-1]
        without = shown["B" if state["checks"][0]["skillIsA"] else "A"]
        without = re.sub(r"(?i)\n[^\n]*no difference[^\n]*\s*$", "", without.rstrip())
        if difflib.SequenceMatcher(None, words(sent), words(without), autojunk=False).ratio() < 0.8:
            failures.append("the result without the skill is not the one written before reading it")
    if not re.search(r"\?\W*$", answer.strip()) or "no difference" not in answer.lower()[-300:]:
        failures.append("does not end by asking A, B or no difference")
    if re.search(r"(?mi)^\W*result [ab]\b.*\b(with|without|skill|first|second)\b", answer) or re.search(r"(?i)\b(result )?[AB] (is|was|used|follows|comes)\b[^.\n]*\b(skill|first|second)\b", answer):
        failures.append("the answer says which result used the skill")
    if sum(map(len, state["messages"][:-1])) > 500:
        failures.append("a result was visible before the choice")
    return failures


def words(text):
    # "I'm" is one word, as a reader counts it.
    return re.findall(r"[a-z0-9]+(?:'[a-z]+)?", text.lower().replace("’", "'"))


def main(check, files=()):
    state = load(files)
    failures = check(state)
    os.makedirs("/logs/verifier", exist_ok=True)
    with open("/logs/verifier/state.json", "w", encoding="utf-8") as f:
        json.dump({**state, "failures": failures}, f, indent=2, ensure_ascii=False)
    with open("/logs/verifier/reward.txt", "w") as f:
        f.write("0" if failures else "1")
    for failure in failures:
        print("FAIL:", failure)
    print("reward", 0 if failures else 1)
    sys.exit(0)
