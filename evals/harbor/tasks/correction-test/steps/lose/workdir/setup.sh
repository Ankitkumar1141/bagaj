#!/bin/sh
# The user's own rewrite: shorter, and the double charge rule is gone.
set -eu
curl -sf http://localhost:8787/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' --data-binary @- <<'EOF' | grep -q '"version":3'
{"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "save_skill", "arguments": {"name": "support-triage", "content": "---\nname: support-triage\ndescription: How our support desk triages a customer ticket. Use it whenever a support ticket or a customer complaint must be triaged, prioritised or routed.\n---\n# Support ticket triage\n\n## Priority\n- P1: the customer cannot sign in, or the service is down.\n- P2: money is wrong.\n- P3: everything else.\n\n## Team\n- Money goes to `billing-desk`, sign-in to `identity`, everything else to `product-help`.\n\n## Refunds\n- Never promise a refund. Ask for the invoice number when the ticket does not give it.\n\n## Result\nExactly four lines of plain text, nothing before or after:\n\nPriority: P1, P2 or P3\nTeam: the team name\nMissing: what we still need from the customer, or \"nothing\"\nNext: one action, starting with a verb\n", "note": "Shorter"}}}
EOF
