# Design: catalog site for the marketplace

Date: 2026-12-26
Status: design approved by the owner on 2026-12-26; this document is waiting for review

## Goal

A public website where people find a plugin, skill, agent, command, hook or MCP server from this marketplace
and copy the command that installs it. GitHub Actions builds the search index and the site and deploys them
to GitHub Pages. There is no backend.

Decisions made by the owner:

- The repository becomes public and the site is published on GitHub Pages.
- The interface is in English. The layout and look follow the two sample screens (home and catalog).

Non-goals: installing from the browser, accounts, ratings, usage statistics, a category filter (every plugin
has the same category today), a changelog file for plugins, an index of the reference files next to a skill.

## Structure

```
site/
├── package.json, package-lock.json, vite.config.ts, tsconfig.json, index.html
├── scripts/          # index builder, run by Node
├── src/
│   ├── catalog/      # item types, search, filters, URL state: plain TypeScript, no React
│   ├── pages/        # Home, Catalog, Details, Updates
│   ├── components/   # header, search dialog, card, filters, copy button, theme toggle
│   └── generated/    # catalog.json, not committed
└── test fixtures and tests next to the code
.github/workflows/site.yml
```

- Vite, React and TypeScript. All dependencies belong to `site/`; the root and `plugins/` stay without a
  `package.json`.
- The builder is TypeScript run directly by Node (22.18 or later), so it shares the item types with the site.
- The app downloads `catalog.json` as a file with a content hash in its name. A cached page therefore never
  gets an index from another build.

## Index builder

Reads the repository, writes `site/src/generated/catalog.json`, and changes nothing else.

### Sources

| Item | Source | Name and description |
| :- | :- | :- |
| Plugin | `marketplace.json` entry and `plugin.json`; body from `README.md` | `plugin.json` |
| Skill | `skills/*/SKILL.md` | frontmatter |
| Agent | `agents/*.md` | frontmatter |
| Command | `commands/*.md` | file name; description from frontmatter |
| Hook | `hooks/hooks.json`, one item per matcher group | event and matcher, e.g. `PreToolUse (Write\|Edit)`; the file's `description`, else the plugin's |
| MCP server | `.mcp.json`, or an inline `mcpServers` object in `plugin.json` | server name; the plugin's description |

For MCP servers the index contains only the name and the transport type. It never contains `env`, `headers`,
arguments or URLs, because these can hold secrets.

### Item

Every item has: `id`, `type`, `name`, `plugin`, `description`, `author`, `keywords`, `version`, `updated`,
`sourceUrl` and `html`. A component takes `author`, `version` and `updated` from its plugin. A plugin also has
`dependencies` (name and range) and the ids of its components.

`id` is `<type>/<plugin>` for a plugin and `<type>/<plugin>/<name>` for a component. If two hook groups in one
plugin get the same name, the second and later ones get a number at the end.

The top level of the file holds the marketplace name, the `owner/repo` slug, the items and the updates. The
slug comes from `GITHUB_REPOSITORY`, or from the `origin` remote when run locally.

### Keywords

A plugin's keywords are the union of `keywords` in its catalog entry and in its `plugin.json`. The first ones
go into `marketplace.json`, because that needs no version bump:

| Plugin | Keywords |
| :- | :- |
| `engineering-paved-path` | `typescript`, `react`, `nextjs`, `fastify`, `postgresql`, `architecture`, `testing`, `security`, `best-practices` |
| `research-tools` | `research`, `web-search`, `documentation`, `read-only` |
| `architecture-review` | `architecture`, `code-review`, `read-only` |
| `sdd-engineering` | `spec-driven-development`, `planning`, `workflow`, `verification`, `retro` |

A component does not take all of its plugin's keywords, otherwise the `react` filter would show the PostgreSQL
skill. It gets a plugin keyword only if its own name or description contains that keyword as whole words,
ignoring case, dots and hyphens (`nextjs` matches "Next.js"). It also gets the tags from `metadata.tags` in its
frontmatter.

### Updates

An update is the first commit where a plugin's `plugin.json` has a given `version`. It has the plugin, the
version, the commit date and the first line of the commit message. The list is sorted from newest to oldest. A
plugin's `updated` is the date of its current version. A version that is not committed yet has no update and
its `updated` is empty.

### Markdown

Rendered to HTML at build time. Raw HTML is escaped and unsafe link schemes such as `javascript:` are not
turned into links. Relative links point to the file on GitHub, on `main`; relative images point to the raw
file. Frontmatter is not shown.

### Errors

The builder collects all problems, prints each with its file path, and exits with code 1. It writes no index in
that case. Problems are:

- invalid JSON or YAML;
- a missing `README.md`, or a missing or empty name or description where the table above requires one;
- two items with the same id;
- a plugin whose source is not a folder in `plugins/`;
- component paths set in `plugin.json` (`skills`, `agents`, `commands`, `hooks`, or `mcpServers` as a path),
  which the builder does not support and must not skip silently;
- a shallow git clone, where update dates would be wrong.

## Site

Routes use the URL hash, so direct links work on GitHub Pages without server rules.

| Route | Page |
| :- | :- |
| `#/` | Home |
| `#/catalog?q=&type=&keyword=&author=&sort=` | Catalog |
| `#/item/<id>` | Details |
| `#/updates` | Updates |

An unknown route or item shows a "Not found" page with a link to the catalog.

### Header

Logo, marketplace name, search field, ⌘K button (Ctrl K outside macOS), theme button and GitHub link. Its
content is aligned with the page content; in the sample it is shifted to the left.

### Home

- Hero with the title "Find the right plugin and install it with one copy-paste" and a large search field.
- The seven most used keywords; a click opens the catalog with that filter.
- One counter per type, linked to the filtered catalog. The numbers use the normal text colour; in the sample
  they are black on dark.
- "What's new": the four latest updates and a link to all of them.

### Catalog

- **Type** and **author**: one value each. A second click on the active value clears it.
- **Keywords**: several values; an item must have all of them.
- Filters and search work together. "Reset" clears everything, including the search text.
- Types with no items are hidden here and on the home page. The numbers next to filters are totals for the
  whole catalog and do not change with other filters, as in the sample.
- **Sort**: relevance, name, recently updated. Without search text, relevance means plugins first, then the
  other types in the sidebar order, each by name.
- A card shows type, version, name, description (up to three lines), up to three keywords, author, "Copy
  install" and "Open".
- With no results, the page says so and offers "Reset".
- The state is in the URL. Typing replaces the current history entry; choosing a filter adds a new one.

### Details

Type, name, version, author, updated date, description, keywords, install command with a copy button, rendered
body and a link to the source on GitHub. A plugin also shows its components, grouped by type, and its
dependencies. A component links to its plugin and says that installing it installs the whole plugin. Hooks and
MCP servers have no body.

### Search

- MiniSearch in the browser, with prefix and fuzzy matching, over name, keywords, description, type and body
  text, with weight in that order. Common words such as "for" and "the" are ignored. An item that matches any
  of the words is found; items that match more rank higher.
- Enter in the home or header field opens the catalog with the text. On the catalog page the header field
  filters while typing.
- ⌘K opens a dialog with the eight best results; arrow keys, Enter and Escape work.

### Install command

```bash
claude plugin install <plugin> --marketplace MaxDMT16/dev-digest-ai-marketplace-md
```

It also adds the marketplace if needed. A skill, agent, command, hook or MCP server uses the command of its
plugin. The button shows "Copied" for two seconds, or "Copy failed" if the browser refuses.

### Look and accessibility

- Colours, type colours, spacing and cards follow the sample. A light theme uses the same tokens. The first
  visit follows the system theme; the choice is then saved in the browser.
- IBM Plex Sans and IBM Plex Mono are served from the site itself. The site makes no requests to other hosts.
- Usable from 360 px wide. On narrow screens the filters open from a button.
- Everything works with a keyboard, has visible focus and at least WCAG AA contrast.
- While the index loads the page shows a loading state; if it fails, a message with "Try again".

## GitHub Actions

`.github/workflows/site.yml` runs on pull requests, on pushes to `main` and by hand.

1. **build**: check out the full history, `npm ci`, type check, tests, build the index, build the site. On
   `main` it also uploads the site for Pages. Permission: `contents: read`.
2. **deploy**: only on `main`, after build. Permissions: `pages: write` and `id-token: write`. Uses the
   `github-pages` environment, and only one deployment runs at a time.

`validate.yml` does not change.

## Other changes

- `marketplace.json`: the keywords above.
- `README.md`: remove the note about the private repository, link to the site, show the one-step install.
- `CONTRIBUTING.md` and `docs/PLUGIN-GUIDELINES.md`: how to set keywords, and that the site fails to build when
  a name or description is missing.
- `CLAUDE.md`: one line about `site/`.
- `.gitignore`: `node_modules`, the build output and the generated index.

## Testing

- **Builder**: unit tests on a small marketplace in a temporary git repository. They cover every item type,
  keyword rules, updates from history, link rewriting, HTML escaping, no MCP secrets in the output, and every
  error above.
- **Catalog logic**: unit tests for search, filters, sorting and URL state.
- **Components**: tests for the filters, the copy button (success and failure) and the search dialog keyboard.
- **Real data**: the build on this repository must contain 4 plugins, 17 skills, 7 agents and 1 hook. This is
  checked once by hand, not by a test, because the numbers change with each plugin.
- **Browser**: the built site is checked at desktop and phone width, in both themes, against the samples.

## Release steps for the owner

In this order, because Pages is not available for a private repository on a free plan:

1. Review what becomes public: the whole git history, including the commit email address and a local path with
   the username. A pattern search found no common API tokens or private keys, but it was not a full secret scan.
2. Make the repository public.
3. In Settings → Pages, set the source to "GitHub Actions".
4. Merge the pull request. The site appears at `https://maxdmt16.github.io/dev-digest-ai-marketplace-md/`.

If the merge happens before steps 2 and 3, only the deploy job fails; run the workflow by hand afterwards.
