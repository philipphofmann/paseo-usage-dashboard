Usage dashboard shows limits, balances, availability and spend for the AI providers on one Paseo host. It adds a Usage row to the sidebar footer, a Usage screen, and an "Open usage dashboard" entry in the Command Center.

## What the screen shows

- A status chip for each enabled provider, from Paseo's provider snapshot.
- Subscription windows for Claude and Antigravity, read from Paseo's built-in usage reports with `paseo usage ls --json`.
- The DeepSeek balance from `GET https://api.deepseek.com/user/balance`.
- The SAIA request limits for 10 seconds, one hour and one day. SAIA sends them only as headers of a chat completion, so each reading costs one request. The plugin reads them only when you press Check limits or refresh the SAIA card in Paseo's Usage view.
- Model health for the last 30 days from an optional status feed that you name in a local config file.
- The local Ollama server and its models.
- OpenCode spend for 7 and 30 days, parsed from `opencode stats --days N --models`.

The DeepSeek balance and the SAIA limits are also registered as native usage sources, so they appear in Paseo's Usage view and in `paseo usage ls`.

## Setup

The plugin reads the DeepSeek and SAIA keys from `~/.local/share/opencode/auth.json` on every fetch. It needs the `opencode` and `paseo` binaries on the daemon host. For the model health card, write `{"modelStatus": {"label": "My provider", "url": "https://provider.example/v1/status"}}` to `~/.config/paseo-usage-dashboard/config.json`. Without that file the card is hidden. It was written for macOS and Paseo 0.21.3.

## Data and limits

Keys stay on the daemon and go only to their own vendor. The plugin writes no files. RAI has no quota API. Copilot quota and Claude cost estimates are not shown.
