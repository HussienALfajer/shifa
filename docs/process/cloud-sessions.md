# Working in the cloud: Project threads

Status: Living · Last updated: 2026-12-28 · Owner: product owner
Sources: [Projects](https://code.claude.com/docs/en/claude-projects), [Claude Code on the web](https://code.claude.com/docs/en/claude-code-on-the-web), [WSL2 setup](wsl2-setup.md), [workflow](development-workflow.md), OD-24, OD-49, OD-81, OD-83, OD-84

Shifa is built mainly in a Claude Project: one conversation with the owner that starts threads, each a cloud session on this repository. WSL2 and Windows are for what the cloud cannot do ([setup](wsl2-setup.md)).

## 1. The Project
- **Conversation (coordinator):** plans, starts threads and reports. It may not see this repository's skills, so its standing orders are in the Project's instructions; they say `/run-phase` in short.
- **Thread:** one slice or one fix, on its own branch, one PR. It fixes its own CI and conflicts.
- **Two accounts:** the owner uses two Claude accounts, one at a time, each with its own Project. What one must know from the other stands in the [handover](../handover.md).
- **Memory and instructions** are set in the Project; the text is kept in [project-instructions](project-instructions.md). A rule every session needs belongs in this repository.
- **Model and effort** are set in Project settings → General → Threads; `.claude/settings.json` may not apply there. High effort for T0 and schema slices, low for docs and T2.
- **Limits:** at most three threads at once on independent areas; schema and contracts in one at a time. The plan's usage limit stops threads until it resets, so push work in progress.

## 2. What a session loads

| | Project thread | Single-repository cloud session | Local session |
|---|---|---|---|
| `CLAUDE.md`, path rules, skills, agents | yes | yes | yes |
| Hooks (`.claude/hooks/`) | **no** | yes | yes |
| Permission rules, `env`, `.mcp.json` | **no** | yes | yes |
| `~/.claude` (the owner's own files) | **no** | **no** | yes |

So in a thread nothing refuses a forbidden edit and nothing formats a file. Keep the rules of `CLAUDE.md` yourself and run `pnpm format` before `verify` and before the push; CI refuses changed merged migrations, archive files and accepted ADRs ([verify](verify.md#protected-files)), drift and formatting.

## 3. The environment
- The cloud environment `shifa` is configured in claude.ai, once in each Claude account. Its setup script is kept in [cloud-setup.sh](cloud-setup.sh): change it there, then paste it in both accounts. It installs Node 24, the pinned Flutter in `/opt/flutter`, the packages and the pinned Chromium, starts Docker behind the `mirror.gcr.io` mirror, and turns the Bash sandbox off through the git-ignored `.claude/settings.local.json` (OD-83).
- Docker, Testcontainers, Playwright and `verify:full` run as on a local machine. Check with `pnpm env:check`; if it fails, start a new session so the container is rebuilt.
- Network access is Full (OD-84). If it is ever limited, the work needs the package registries, `storage.googleapis.com`, `mirror.gcr.io` and `cdn.playwright.dev`.
- The container is thrown away: what is not pushed is lost. A new Flutter version arrives with the next fresh container.
- Not available: the Android emulator (no KVM), Windows-only checks, real phones.

## 4. GitHub

| Step | Local | Cloud |
|---|---|---|
| Branch | named by type (`feat/…`) | given by the session (`claude/project-thread-*`, `claude/*`) |
| Commit and push | `git` | `git` |
| Open the PR | `gh pr create --base main` | GitHub MCP `create_pull_request` |
| Auto-merge (squash) | `gh pr merge --auto --squash` | GitHub MCP `enable_pr_auto_merge` |
| Auto-fix | toggled in the Claude app | on by default in a thread |

Add files by name, never `git add -A` or `git add .`: a sandboxed command leaves placeholder files (`.bashrc`, `.mcp.json`, `.idea`) that are not the project's.

## 5. The Bash sandbox (WSL2)
It stays on in WSL2 and is off in the cloud. Its settings are in `.claude/settings.json`, pinned by `scripts/test/sandbox-policy.test.mjs`:
- Commands that start with `docker` run outside it (OD-49), and so do `git commit`, `push`, `merge`, `rebase`, `cherry-pick`, `revert` and `pull` (OD-81).
- Docker started from Node (Testcontainers, `obs:*`, `backup:*`) is blocked (OD-24): those tests run in a plain terminal or in CI, and the report says so.
