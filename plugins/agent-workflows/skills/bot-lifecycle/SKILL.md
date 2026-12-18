---
name: bot-lifecycle
description: >-
  Bot lifecycle: keep long-lived agents replaceable. Each bot is a thin shell (role and lane,
  permissions and hard guardrails, a brain entry point, its routines) over a persistent shared
  computer; every workflow, plan, decision, task and rule lives in the brain repo. Bots retire on
  deterministic triggers (end of a completed effort; a fixed cadence or a summarized chat as the
  backstop), pass a handover gate (nothing unmerged or unsaved), and are respawned fresh from a
  per-bot spec in the brain by the manager, or by the manager itself for its own replacement.
  Use when setting up or running a team of persistent bots or agents, when a bot's chat grows
  long or drifts, when asked to refresh, respawn, replace or retire a bot, or when writing bot
  profiles, bot specs or a manager brief. Triggers: bot lifecycle, replaceable bots, respawn,
  refresh bot, retire bot, fresh agent, clear context, thin profile, bot spec. Not for handing a
  single task between sessions (session-handoff), or for keeping context files small
  (context-hygiene).
---

# Bot lifecycle

Long-lived bots pile up chat history and stale assumptions, and they get less reliable over time. ICM is built the other way round: a fresh run loads only the context it needs from the brain, does one job, and writes decisions back. This skill keeps both: bots stay as the places people talk to, the permission boundaries and the owners of scheduled routines, while nothing they must remember lives in them.

## Architecture principle
- **Bots are replaceable shells.** A bot holds its role, its boundaries and its routines, and nothing else.
- **The computer is persistent.** Every bot on an account works on the same shared computer. Deleting or replacing a bot never touches installed tools, CLI logins or browser logins.
- **The brain is the single source of truth.** In an ICM brain repo, the folders hold the order and the files hold the memory. Workflows, plans, decisions, tasks and evolving rules live there, never in chat history or in a bot profile.

## What stays on the bot: the thin profile
A bot's profile holds exactly four things:
1. **Role and lane boundary.** Which work is its own, and where to send everything else. Given an out-of-lane request, it says so and names the bot or role that owns it, instead of doing it.
2. **Permissions and hard guardrails.** What it may read, write, send or approve, and what it must never do.
3. **Brain entry point.** The path of its `CONTEXT.md`, the first file it reads on every task.
4. **Routines.** Its scheduled or event-driven tasks. Each routine starts fresh and loads only the brain layer that run needs.

## What stays in the brain
Workflows, plans, decisions, tasks and evolving rules. When a bot learns something that should outlast the conversation, it writes it to the brain through a pull request. A rule that exists only in a chat is lost when the bot is replaced.

## The replaceability test
> If this bot were deleted today and a fresh bot were pointed at its `CONTEXT.md`, would the fresh bot pick up the work without missing anything?

Run it when a profile changes, when a new rule is agreed, and before every respawn. A "no" means a fact lives only in the bot: move it to the brain before anything else.

## Deterministic retirement triggers
A bot is a poor judge of its own drift, so retirement follows observable triggers, never a feeling that the chat is "getting long".

| Role type | Trigger | When |
|---|---|---|
| **Primary:** project or milestone roles (a setup, a campaign, a course, the manager's setup work) | **End of a completed effort** | Right after the effort's decisions and deliverables are merged into the brain. Never mid-effort. |
| **Backstop:** ongoing operations roles, or a long effort with no natural end | **Fixed cadence**, or **the chat context is summarized** | Every 2–4 weeks (set the number in the bot's spec), or as soon as the app summarizes the bot's chat, whichever comes first. A summary is a concrete sign that accumulated context is large. |

A manual "refresh yourself" or "respawn <bot>" from the owner is always allowed and still passes the handover gate.

## Handover gate
No bot retires while it has unmerged pull requests, in-flight tasks or unsaved decisions. Before retiring it:
1. Writes every decision, open task and status to the brain and opens or updates the pull request.
2. Waits until that pull request is merged. An open pull request is unsaved state to the next bot, which reads `main`.
3. Only then asks for the respawn.

## Canonical bot spec in the brain
Keep one spec file per bot, for example `team/bots/<role>.md`, and one `team/bots/manager.md` for the manager. The spec holds:
- the exact bot **name** and **sidebar section**;
- the **thin profile**, verbatim, as it should be given to the new bot;
- every **routine**, verbatim: name, schedule or trigger, and prompt;
- the bot's **role type** (primary or backstop) and, for a backstop, its cadence;
- the current **bot ID** in the roster.

The spec is what makes a respawn mechanical. If the spec and the live bot disagree, the spec wins once the difference is confirmed and saved.

## Respawn workflow

### A team bot
1. The bot (or the manager) checks the retirement trigger and the handover gate.
2. The **manager pauses** the old bot's routines, so the old and new bot never both run the same routine.
3. The manager **creates a fresh bot** from the spec: the same name, sidebar section and thin profile.
4. The manager **sends the new bot its routine definitions** from the spec; the new bot creates them on itself, because routines belong to the bot that runs them.
5. The new bot reads its `CONTEXT.md`, confirms it can find its work, and reports back.
6. The manager **updates the roster IDs** in the brain through a pull request.
7. The manager **asks the owner to delete the old bot** from the sidebar. Bots can create agents but not delete them, so this is the one manual step.

### The manager
The outgoing manager respawns itself:
1. It checks the handover gate, then **pauses its own routines**.
2. It **creates its replacement** from `team/bots/manager.md`.
3. It **hands the new manager its routine definitions** and a short handoff: open pull requests, in-flight work and anything waiting on the owner.
4. The new manager recreates its routines and **updates its own ID** in the roster.
5. The outgoing manager asks the owner to delete it.

If the manager was deleted first, **any other bot** can respawn it from `manager.md` with the same steps.

## Checks
- Every bot has a spec in the brain, and the profile matches it.
- Every bot's profile has only the four thin-profile items.
- The replaceability test passes for every bot.
- No respawn starts before the handover gate is clear.
- After a respawn, the new bot has every routine from its spec, the old bot's routines are paused, and the roster shows the new ID.
