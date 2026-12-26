# Releases

Each plugin has its own version and its own releases. The marketplace itself has no version: what is on
`main` is what users get.

## Choose the version

Use [SemVer](https://semver.org), `MAJOR.MINOR.PATCH`, in `plugin.json`:

| Bump | When | Example |
| :- | :- | :- |
| MAJOR | Existing use breaks | A skill is renamed or removed, a new required setting |
| MINOR | Something new, existing use still works | A new skill, agent or optional setting |
| PATCH | A fix with no new features | Clearer instructions, a bug fix, a README change |

Start at `0.1.0`, or at `1.0.0` if other plugins depend on yours with a range such as `^1.0.0`. Before `1.0.0`, bump MINOR for breaking changes. Treat a new hook or a wider permission
as at least MINOR and mention it in the pull request.

## Release a plugin

1. In the pull request, change `version` in `plugin.json` together with the plugin. CI rejects a changed
   plugin with an old version.
2. After the merge, tag the release from an up-to-date `main`:

   ```bash
   git switch main && git pull
   claude plugin tag plugins/my-plugin --dry-run
   claude plugin tag plugins/my-plugin --push
   ```

The tag is named `<plugin>--v<version>`, for example `my-plugin--v1.2.0`. Tag every release: version ranges
in `dependencies` and rollback rely on tags. Never move or reuse a tag; release a new version instead.

## Update

Users get a new version only when `version` has changed:

```bash
claude plugin marketplace update dev-digest-ai-marketplace-md
claude plugin update <plugin>@dev-digest-ai-marketplace-md
```

Then restart Claude Code or run `/reload-plugins`. Auto-update is off by default for this marketplace;
each user can turn it on in `/plugin`, under **Marketplaces**.

## Rollback

### For everyone

Release the last good content again under a **new, higher** version. For example, if `1.2.0` is broken and
`1.1.0` was good, release `1.2.1`:

1. On a new branch, restore the plugin from the good tag:

   ```bash
   git fetch --tags
   git restore --source=my-plugin--v1.1.0 --staged --worktree plugins/my-plugin
   ```

2. Set `version` in `plugin.json` to `1.2.1`.
3. Open a pull request, merge it and tag it as a normal release.
4. Ask users to [update](#update).

Do not go back to the old version number. Version ranges pick the highest matching tag, so plugins that
depend on this one would still get the broken `1.2.0`.

### For one user, right away

Turn the plugin off until the fix is out:

```bash
claude plugin disable <plugin>@dev-digest-ai-marketplace-md
```

If you need the old version meanwhile, add the marketplace at the good tag:

```bash
claude plugin marketplace remove dev-digest-ai-marketplace-md
claude plugin marketplace add MaxDMT16/dev-digest-ai-marketplace-md#my-plugin--v1.1.0
claude plugin install my-plugin@dev-digest-ai-marketplace-md
```

Removing the marketplace **uninstalls all its plugins and deletes their saved settings**, so reinstall the
ones you need. The tag also holds every plugin at that point in time. To return to the latest versions,
repeat the commands without `#my-plugin--v1.1.0`.

## Rename or remove a plugin

Add the old name to `renames` in `marketplace.json`, so that existing installs are migrated. Use the new
name, or `null` if the plugin is gone:

```json
"renames": {
  "old-name": "new-name",
  "removed-plugin": null
}
```

Keep old entries in `renames` forever.
