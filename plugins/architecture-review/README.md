# architecture-review

Adds the agent `architecture-review:architecture-reviewer`. It checks a diff against `docs/architecture.md` in the
root of your project and returns findings with the rule each one breaks.

Ask Claude, for example: "Review the architecture of my changes".

## Describe your architecture

Create `docs/architecture.md` with short, numbered, checkable rules. For example:

    1. Handlers call the store directly. There is no service layer.
    2. The web app never imports from the API. Shared types live in `packages/contracts`.

The agent applies only what the file says. Without the file it says so and falls back to the rules in `AGENTS.md` or
`CLAUDE.md`, then to a short general list such as circular dependencies.

The agent is read-only. The plugin has no hooks or scripts and contacts no services.
