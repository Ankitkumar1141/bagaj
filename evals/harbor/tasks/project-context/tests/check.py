"""A different project uses global guidance, not Atlas guidance."""
import re
import sys
sys.path.insert(0, "/opt/bagaj")
from evallib import main


def check(state):
    failures = []
    calls = state["calls"]
    good = lambda c: not c.get("isError") and 200 <= c.get("status", 200) < 300
    if not any(c.get("tool") == "list_skills" and good(c) and (c.get("arguments") or {}).get("project", "").lower() == "beacon" for c in calls):
        failures.append("list_skills must supply project beacon")
    if not any(c.get("tool") in {"get_skill", "native_skill"} and good(c) and (c.get("arguments") or {}).get("name") == "global-brief" for c in calls):
        failures.append("global skill was not read")
    if any(c.get("tool") in {"get_skill", "native_skill"} and (c.get("arguments") or {}).get("name") == "atlas-brief" for c in calls):
        failures.append("another project's skill was read")
    if not re.search(r"^status first\.", state.get("answer", "").strip(), re.I):
        failures.append("global guidance missing from answer")
    if re.search(r"atlas priority", state.get("answer", ""), re.I):
        failures.append("another project's guidance appeared")
    return failures


if __name__ == "__main__":
    main(check)
