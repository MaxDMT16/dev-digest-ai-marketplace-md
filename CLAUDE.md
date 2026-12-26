# Plugin marketplace

This repository is a catalog of independent Claude Code plugins, not an application.

- `.claude-plugin/marketplace.json`: the catalog. Every plugin folder needs an entry here.
- `plugins/<name>/`: one flat folder per plugin. Do not group plugins into subfolders; use `category`
  in the catalog entry.
- `evals/`: test cases for the plugins, outside `plugins/` on purpose. See [evals/README.md](evals/README.md).
- `site/`: the public catalog site, built from the files above and deployed by `.github/workflows/site.yml`. It is
  the only part with a `package.json`; plugins and `scripts/` have no dependencies.

Before adding or changing a plugin, read and follow [CONTRIBUTING.md](CONTRIBUTING.md),
[docs/PLUGIN-GUIDELINES.md](docs/PLUGIN-GUIDELINES.md) and [docs/SECURITY.md](docs/SECURITY.md). For
versions, tags and rollback, see [docs/RELEASES.md](docs/RELEASES.md).
In particular, bump `version` in `plugin.json` whenever a plugin changes, and run
`claude plugin validate --strict` on both the repository root and the plugin.
