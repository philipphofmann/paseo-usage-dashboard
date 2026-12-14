# Usage dashboard for Paseo

A Paseo plugin that shows limits, balances, availability and OpenCode spend for the AI providers on one host. See OVERVIEW.md for what each card shows and where the data comes from.

## Install

```bash
paseo plugin install github:philipphofmann/paseo-usage-dashboard
```

For local development, clone the repository, run `pnpm install`, and install the folder by path.

```bash
paseo plugin install /absolute/path/to/paseo-usage-dashboard
```

After a change, run `pnpm typecheck` and then `paseo plugin reload usage-dashboard`.

## Scope

The plugin is written for one setup. It expects the DeepSeek and SAIA keys in the OpenCode auth file, and it has cards for an optional model status feed and a local Ollama server. It was built on macOS with Paseo 0.21.3.
