# Contributing a plugin

A plugin is the smallest unit people can install. You decide what that unit is: one skill, an agent,
a set of hooks, or a whole workflow. If someone would want one part without the rest, make it a
separate plugin and list it as a dependency.

## Add a plugin

1. Create a folder in `plugins/`. Only `plugin.json` goes inside `.claude-plugin/`; add only the other
   folders you need.

   ```
   plugins/my-plugin/
   ├── .claude-plugin/plugin.json
   ├── README.md
   ├── skills/my-skill/SKILL.md
   ├── agents/my-agent.md
   └── hooks/hooks.json
   ```

2. Describe it in `plugins/my-plugin/.claude-plugin/plugin.json`:

   ```json
   {
     "name": "my-plugin",
     "version": "0.1.0",
     "description": "What it does and who it is for.",
     "author": { "name": "Your name or team" }
   }
   ```

3. Write the skill in `plugins/my-plugin/skills/my-skill/SKILL.md`:

   ```markdown
   ---
   name: my-skill
   description: Summarizes meeting notes into decisions and action items. Use when the user shares meeting notes.
   ---

   Instructions for Claude go here.
   ```

4. Add an entry to `plugins` in `.claude-plugin/marketplace.json`:

   ```json
   {
     "name": "my-plugin",
     "source": "./plugins/my-plugin",
     "category": "productivity"
   }
   ```

5. Check it and try it in a real session:

   ```bash
   claude plugin validate --strict .
   claude plugin validate --strict plugins/my-plugin
   node scripts/check-marketplace.mjs
   claude --plugin-dir plugins/my-plugin
   ```

6. Open a pull request. CI runs the same checks and verifies that changed plugins have a new version.

## Rules

- **Unique, stable name.** Use kebab-case, the same in the folder, `plugin.json` and the catalog.
  Renaming breaks existing installs; if you must, add the old name to `renames` in `marketplace.json`.
- **Bump `version` in `plugin.json` with every change**, otherwise users do not get the update.
  Do not set `version` in the catalog.
- **Self-contained.** A plugin is installed as a separate copy, so it cannot read files outside its
  folder. Point to its own files with `${CLAUDE_PLUGIN_ROOT}`.
- **README** says what the plugin does, how to use it, and what its hooks do, if it has any. Hooks run
  automatically in every project where the plugin is enabled.
- **No secrets or personal data.** Check the license before copying someone else's work.

## Reuse another plugin

List it in `plugin.json`:

```json
"dependencies": ["other-plugin"]
```

- Refer to its parts with the plugin name as a prefix, for example `other-plugin:some-skill`.
- Do not create circular dependencies; CI rejects them.
- A plugin may contain only dependencies, which makes it a bundle that installs a whole set.
- To require a version range, use `{ "name": "other-plugin", "version": "^1.0.0" }`. This relies on
  release tags, created from the dependency's folder with `claude plugin tag --push`.

## Writing good skills and agents

- The `description` decides when Claude uses a skill. Say what it does **and** when to use it.
- Keep `SKILL.md` under 500 lines; move details to separate files next to it and link to them.
- Give an agent one job and only the tools it needs.
- In plugins, `hooks`, `mcpServers` and `permissionMode` in an agent's frontmatter are ignored. Put
  hooks in `hooks/hooks.json`.
