# Bagaj ChatGPT plugin package

Source of the package uploaded to the OpenAI plugin dashboard (platform.openai.com/plugins).

- `plugin.json`: listing, 5 positive and 3 negative review cases, release notes, fr-FR translation.
- `mcp.json`: the remote MCP server `https://bagaj.io/mcp`, OAuth with dynamic client registration.
- `assets/`: square 512 px icon.

Build the ZIP with `npm run plugin:zip` (writes `dist-plugin/bagaj-<version>.zip` after checking field limits and the absence of credentials). Bump `version` for every new upload.

Reviewer credentials never go in the package: they are entered in the dashboard's Review details form. The review account holds one `my-voice` skill at version 1; the review cases add versions to it.

The walkthrough video (`review.demo_recording_url`) is in the public R2 bucket `bagaj-media`. Film it again when a review prompt or the shown behaviour changes.

Before a submission:

1. In the dashboard's MCP tab, click « Rescan » after every deployment that changes a tool, and clear the findings. Results vary from one scan to the next: read each finding, and do not rescan once the list is empty.
2. In ChatGPT, « Refresh tools », then run the 8 cases. A save must show no « Suspicious Instruction »: ChatGPT's tool texts are in `worker/chatgpt.ts`.
3. Reset the review account to `my-voice` version 1.

The domain challenge for the dashboard is served at `/.well-known/openai-apps-challenge` from the `OPENAI_APPS_CHALLENGE` Worker secret.
