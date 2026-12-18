# Bot lifecycle: reference

## Bot spec template (`team/bots/<role>.md`)

```markdown
# <Bot name>

- Sidebar section: <section>
- Role type: primary (retire at end of each effort) | backstop (every <N> weeks, or when the chat is summarized)
- Brain entry point: <path>/CONTEXT.md
- Current bot ID: <id> (updated by the manager after each respawn)
- Last respawn: <date>

## Profile (verbatim)
<role and lane boundary, including where out-of-lane requests go>
<permissions and hard guardrails>
Read <path>/CONTEXT.md first on every task. Workflows, decisions and tasks live in the brain, not here.

## Routines (verbatim)
### <routine name>
- Schedule / trigger: <cron or event>
- Prompt: <prompt; it names the brain files to load and nothing more>
```

## Respawn record
After a respawn, the roster (or the spec) records one line:

```
- <Bot name> respawned <date>: <old id> → <new id>; trigger: end of effort | cadence | summarized chat | owner request; handover PR: #<n>
```

## Platform facts this relies on
Checked on 2026-12-18 for Grok Bot:
- All bots on one account share one persistent computer (files, installed tools, CLI and browser logins); each bot has its own desktop and browser window on it.
- The app has no "clear context" button, and a bot's saved memory stays with it for its life. A fresh context means a new bot.
- Bots can create other agents. Deleting a bot is done by the owner in the sidebar.
- A routine runs with a fresh context each time, so it can read straight from the brain.

Until a clear-context feature exists, respawning from the spec is the way to get a fresh bot.
