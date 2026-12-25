# Plugin marketplace

This repository is a catalog of independent Claude Code plugins, not an application.

- `.claude-plugin/marketplace.json`: the catalog. Every plugin folder needs an entry here.
- `plugins/<name>/`: one flat folder per plugin. Do not group plugins into subfolders; use `category`
  in the catalog entry.

Read [CONTRIBUTING.md](CONTRIBUTING.md) before adding or changing a plugin and follow its rules.
In particular, bump `version` in `plugin.json` whenever a plugin changes, and run
`claude plugin validate --strict` on both the repository root and the plugin.
