# Bot lifecycle: reference

## Agent spec template (`agents/<name>.md` or `bots/<role>.md`)

```markdown
# <Agent name>

- Restart mode: solo self-restart | manager-led team respawn | manual restart
- Role type: primary (retire at end of each effort) | backstop (every <N> weeks, or when the chat is summarized)
- Brain entry point: <path>/CONTEXT.md
- Current agent ID: <id, if the platform uses IDs> (updated after each restart)
- Last restart: <date>
- Setup to redo after a restart: <tools or logins that do not survive, if the platform has no persistent computer; otherwise "none">

<!-- Optional, only in a team: -->
- Team: <team name>
- Managed by: <manager agent, if any>
- Sidebar section: <section>

## Profile (verbatim)
<role and scope, with boundaries, including where out-of-scope requests belong>
<permissions and hard guardrails>
Read <path>/CONTEXT.md first on every task. Workflows, decisions and tasks live in the brain, not here.

## Routines (verbatim)
### <routine name>
- Schedule / trigger: <cron or event>
- Prompt: <prompt; it names the brain files to load and nothing more>
```

## Choosing the restart mode
| Setup | Mode |
|---|---|
| One agent, and it can create another agent | Solo self-restart |
| Several agents, and a manager that can create agents | Manager-led team respawn for the others; solo self-restart for the manager |
| The agent cannot create agents (any team size) | Manual restart |

## Manual restart packet
What the agent hands the owner:

```
Restart ready: <agent name>
Spec: <path to spec in the brain> (profile, routines, entry point <path>/CONTEXT.md)
Handover: PR #<n> merged; no open tasks or unsaved decisions
Routines: paused
Steps: 1) clear this agent's context, or create a fresh agent from the spec;
       2) give it the profile from the spec; 3) recreate the routines from the spec;
       4) delete or retire the old agent if a new one was created.
```

## Restart record
After a restart, the spec (or a roster, in a team) records one line:

```
- <Agent name> restarted <date> (<mode>): <old id> → <new id>; trigger: end of effort | cadence | summarized chat | owner request; handover PR: #<n>
```

## Platform facts this relies on
Checked on 2026-12-18 for Grok Bot; other platforms may differ, so check before relying on them:
- All bots on one account share one persistent computer (files, installed tools, CLI and browser logins); each bot has its own desktop and browser window on it.
- The app has no "clear context" button, and a bot's saved memory stays with it for its life. A fresh context means a new bot.
- Bots can create other agents. Deleting a bot is done by the owner in the sidebar.
- A routine runs with a fresh context each time, so it can read straight from the brain.

On a platform without a clear-context feature, restarting from the spec is the way to get a fresh agent.
