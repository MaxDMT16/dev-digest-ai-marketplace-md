# Contributing a plugin

A plugin is the smallest unit people can install. You decide what that unit is: one skill, an agent,
a set of hooks, or a whole workflow. If someone would want one part without the rest, make it a
separate plugin and list it as a dependency.

Read these before you start:

- [Plugin guidelines](docs/PLUGIN-GUIDELINES.md): structure, manifest and dependencies.
- [Security](docs/SECURITY.md): permissions, secrets and script review.
- [Releases](docs/RELEASES.md): versions, tags, updates and rollback.

## Add a plugin

1. Create a folder `plugins/my-plugin/` with the
   [required structure](docs/PLUGIN-GUIDELINES.md#structure).

2. Describe the plugin in `plugins/my-plugin/.claude-plugin/plugin.json`, see
   [Manifest](docs/PLUGIN-GUIDELINES.md#manifest), and write its `README.md`.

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
     "category": "productivity",
     "keywords": ["meetings", "notes"]
   }
   ```

   The [catalog site](https://maxdmt16.github.io/dev-digest-ai-marketplace-md/) uses
   [`keywords`](docs/PLUGIN-GUIDELINES.md#catalog-site) as filters.

5. Check it and try it in a real session:

   ```bash
   claude plugin validate --strict .
   claude plugin validate --strict plugins/my-plugin
   node scripts/check-marketplace.mjs
   node scripts/check-references.mjs
   claude --plugin-dir plugins/my-plugin
   ```

6. Optionally, add yourself as the plugin's owner in [CODEOWNERS](CODEOWNERS).

7. Open a pull request. CI runs the same checks, verifies that changed plugins have a new version and builds
   the catalog site.
   The reviewer goes through the [script review](docs/SECURITY.md#script-review) list.

8. After the merge, [tag the release](docs/RELEASES.md#release-a-plugin).

## Change a plugin

Bump `version` in its `plugin.json` with every change, then follow steps 5, 7 and 8.
