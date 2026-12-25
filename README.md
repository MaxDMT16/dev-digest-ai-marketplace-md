# dev-digest-ai-marketplace-md

A shared marketplace of Claude Code plugins for any team and any stack.
Each plugin is a small unit you can install on its own.

## Install

The repository is private: you need read access to it and working GitHub credentials for `git`, over SSH or
through `gh auth login` and `gh auth setup-git`.

Add the marketplace once:

```bash
claude plugin marketplace add MaxDMT16/dev-digest-ai-marketplace-md
```

Then install what you need. Dependencies are installed automatically:

```bash
claude plugin install <plugin>@dev-digest-ai-marketplace-md
```

Get the latest versions:

```bash
claude plugin marketplace update dev-digest-ai-marketplace-md
claude plugin update <plugin>@dev-digest-ai-marketplace-md
```

## Plugins

None yet. The catalog lives in
[`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json); you can also browse it with
`/plugin` in Claude Code.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md). Contributions are welcome from every role, not only engineers.

- [Plugin guidelines](docs/PLUGIN-GUIDELINES.md): plugin structure, manifest and dependencies
- [Security](docs/SECURITY.md): permissions, secrets and script review
- [Releases](docs/RELEASES.md): versions, tags, updates and rollback
