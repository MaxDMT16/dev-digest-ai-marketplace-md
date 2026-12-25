# Security

Installing a plugin means trusting its code: hooks and scripts run on the user's machine with that user's
access to files, network and credentials. CI checks structure and versions only, so everything on this
page is checked by the author and the reviewer.

## Permissions

- **Ask for the minimum.** List only the tools a skill or agent uses, in `allowed-tools` for a skill and
  `tools` for an agent.
- **`allowed-tools` skips the permission prompt.** Never list plain `Bash` there. Name the exact command,
  for example `Bash(git status *)`.
- **Do not pre-approve actions that are hard to undo**, such as deleting, pushing, publishing or sending
  data. The user should confirm them.
- **Do not weaken the user's protection.** A plugin must not change permission settings, turn off the
  sandbox or tell Claude to bypass permission prompts.
- **Hooks do one narrow thing.** Use the narrowest event and `matcher`, and describe each hook in the
  plugin's README.
- **Name every external service** the plugin contacts, including MCP servers, and what data it sends, in
  the README.

## Secrets

- Never commit tokens, passwords, keys, `.env` files or personal data, not even in examples or tests. Use
  obvious placeholders such as `YOUR_API_TOKEN`.
- Ask the user for a secret with `userConfig` in `plugin.json`. With `"sensitive": true` it is kept in
  Claude Code's credential store, not in `settings.json`:

  ```json
  "userConfig": {
    "api_token": {
      "type": "string",
      "title": "API token",
      "description": "Token for the example service",
      "sensitive": true
    }
  }
  ```

  A hook reads it from the environment variable `CLAUDE_PLUGIN_OPTION_API_TOKEN`. An MCP server gets it as
  `${user_config.api_token}` in its `env`.
- Do not print secrets, write them to files or put them in skill text, where Claude would read them.

**If a secret was committed**, revoke it first and only then remove it from the files. Deleting it in a
new commit does not help: it stays in the git history and in installed copies.

## Script review

This covers everything that runs: `hooks/`, `scripts/`, `bin/`, MCP and LSP server commands, and
`` !`command` `` lines in skills. Read all of it before approving, including code copied from elsewhere.

- [ ] The script does what the README says and nothing else.
- [ ] It is readable source: no binaries, minified or encoded code.
- [ ] It does not download and run code, for example `curl … | sh`. Packages have pinned versions.
- [ ] Input from Claude, files or the network is treated as untrusted: variables are quoted, there is no
      `eval`, and paths are checked before writing or deleting.
- [ ] It writes only to the current project, `${CLAUDE_PLUGIN_DATA}` or a temporary folder.
- [ ] It sends data only to the services named in the README.
- [ ] It needs no `sudo`, and it stops with a clear message on error.
- [ ] The license allows copying any third-party code.

Try the plugin with `claude --plugin-dir plugins/my-plugin` in a throwaway project, not in a real one.

## Report a problem

Tell the plugin's owner from [CODEOWNERS](../CODEOWNERS) privately, and do not paste secrets into issues
or pull requests. Users can stop a plugin at once with
`claude plugin disable <plugin>@dev-digest-ai-marketplace-md`; the owner then follows
[Rollback](RELEASES.md#rollback).
