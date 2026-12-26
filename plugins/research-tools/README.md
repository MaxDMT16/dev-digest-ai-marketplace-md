# research-tools

Adds the agent `research-tools:researcher`. It answers one question about the current project, the web, or both,
and returns a report where every claim has a source. If it finds nothing, it says so and lists where it looked. If the
request is unclear, it asks first; as a subagent it returns `NEEDS CLARIFICATION` with its questions.

Ask Claude, for example: "Use the researcher to find where we validate uploads".

- **Read-only:** it has no tools to change files or run commands.
- **Web:** search queries and page requests go to the web search and fetch tools of Claude Code. The agent is told
  to run about five searches and five page requests at most.
  Search queries and URLs may include terms taken from your project.
- No hooks and no scripts.
