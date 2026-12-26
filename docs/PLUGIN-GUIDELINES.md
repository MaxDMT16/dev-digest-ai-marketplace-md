# Plugin guidelines

What a plugin in this marketplace must look like. For the steps to add one, see
[CONTRIBUTING.md](../CONTRIBUTING.md).

## Structure

```
plugins/my-plugin/
├── .claude-plugin/plugin.json   # required, the only file in this folder
├── README.md                    # required
├── skills/my-skill/SKILL.md
├── agents/my-agent.md
├── hooks/hooks.json
└── scripts/
```

Add only the folders you need.

- **One flat folder per plugin** in `plugins/`. Do not group plugins into subfolders; use `category` in
  the catalog entry.
- **Self-contained.** A plugin is installed as a separate copy, so it cannot read files outside its
  folder. Point to its own files with `${CLAUDE_PLUGIN_ROOT}`. That folder changes on every update; keep
  files that must survive in `${CLAUDE_PLUGIN_DATA}`.
- **README** says what the plugin does, how to use it, and what its hooks do, if it has any. Hooks run
  automatically in every project where the plugin is enabled.

## Manifest

`plugins/my-plugin/.claude-plugin/plugin.json`:

```json
{
  "name": "my-plugin",
  "version": "0.1.0",
  "description": "What it does and who it is for.",
  "author": { "name": "Your name or team" }
}
```

| Field | Rule |
| :- | :- |
| `name` | Required. Unique kebab-case name, the same in the folder, `plugin.json` and the catalog. |
| `version` | Required. [SemVer](RELEASES.md#choose-the-version), bumped with every change; otherwise users do not get the update. Do not set it in the catalog. |
| `description` | Required. What the plugin does and who it is for. |
| `author` | Required. The person or team to ask about the plugin. |
| `dependencies` | Only if the plugin needs other plugins, see below. |

Renaming breaks existing installs. If you must rename or remove a plugin, see
[Rename or remove a plugin](RELEASES.md#rename-or-remove-a-plugin).

## Dependencies

List the plugins yours needs in `plugin.json`. They are installed automatically:

```json
"dependencies": [
  "other-plugin",
  { "name": "third-plugin", "version": "^1.0.0" }
]
```

- Refer to a dependency's parts with the plugin name as a prefix, for example `other-plugin:some-skill`.
  `scripts/check-references.mjs` checks that the part exists and that its plugin is a declared dependency.
- A plain name accepts any version. Set a range if a breaking change in the dependency would break your
  plugin. Ranges rely on [release tags](RELEASES.md#release-a-plugin).
- Depend only on plugins from this marketplace. For another marketplace, the owner must first review it
  and add it to `allowCrossMarketplaceDependenciesOn` in `marketplace.json`.
- Do not create circular dependencies; CI rejects them.
- A plugin may contain only dependencies, which makes it a bundle that installs a whole set.
- If a script needs a command-line tool or a package, name it in the README and make the script fail with
  a clear message when it is missing.

## Skills and agents

- The `description` decides when Claude uses a skill. Say what it does **and** when to use it.
- Keep `SKILL.md` under 500 lines; move details to separate files next to it and link to them.
- Give an agent one job and only the tools it needs.
- In plugins, `hooks`, `mcpServers` and `permissionMode` in an agent's frontmatter are ignored. Put
  hooks in `hooks/hooks.json`.

## Catalog site

The [site](https://maxdmt16.github.io/dev-digest-ai-marketplace-md/) is built from the plugin files on every
push to `main`. Everything in a plugin's README, skills, agents and commands becomes public there.

- Set `keywords` in the plugin's entry in `marketplace.json`: lowercase, with hyphens between words. They do not
  need a version bump there.
- A skill, agent, command or hook gets a plugin keyword only if its own name or description mentions it. A skill
  can add its own in `metadata.tags` in its frontmatter.
- The build fails if a `README.md`, a name or a description is missing, or if `plugin.json` sets custom paths for
  `skills`, `agents`, `commands`, `hooks` or `mcpServers`. Use the default folders.
- "What's new" shows the first line of the commit that introduced a version, so make it readable.

To see your plugin on the site before you open a pull request, run `npm ci` and then `npm run dev` in `site/`.

Rules for permissions, secrets and scripts are in [SECURITY.md](SECURITY.md).
