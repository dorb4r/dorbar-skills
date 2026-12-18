---
name: bot-lifecycle
description: >-
  Bot lifecycle: keep any long-lived agent replaceable, solo or one of several, on any platform.
  The agent is a thin shell (role and scope, permissions and hard guardrails, a brain entry
  point, its routines); durable state (workflows, plans, decisions, tasks, evolving rules) lives
  in the brain, never in chat history or profiles. The agent retires on deterministic triggers
  (end of a completed effort; a fixed cadence or a summarized chat as the backstop), passes a
  handover gate (nothing unmerged or unsaved), and restarts fresh from its spec in the brain by
  one of three modes: solo self-restart, manager-led respawn in a team, or a manual restart by
  the owner. Use when setting up or running long-lived agents or bots, when an agent's chat
  grows long or drifts, when asked to refresh, respawn, restart, replace or retire an agent, or
  when writing agent profiles, agent specs or a manager brief. Triggers: bot lifecycle, agent
  lifecycle, replaceable agents, respawn, restart agent, refresh bot, retire bot, fresh agent,
  clear context, thin profile, agent spec. Not for handing a single task between sessions
  (session-handoff), or for keeping context files small (context-hygiene).
---

# Bot lifecycle

A long-lived agent piles up chat history and stale assumptions, and gets less reliable over time. ICM is built the other way round: a fresh run loads only the context it needs from the brain, does one job, and writes decisions back. This skill keeps the convenience of a long-lived agent while making it disposable: the agent holds its role, its boundaries and its routines, and nothing it must remember lives in it.

It applies to **any long-lived agent**: a single agent working alone, or one of several. It does not assume a team, and it does not assume the platform can create or restart agents.

## Architecture principle
- **Agents are replaceable shells.** An agent holds its role, its boundaries and its routines, and nothing else.
- **The brain is the single source of truth.** In an ICM brain repo, the folders hold the order and the files hold the memory. Workflows, plans, decisions, tasks and evolving rules live there, never in chat history or in an agent's profile.
- **The computer may be persistent.** Where the platform runs agents on a persistent shared computer, installed tools, CLI logins and browser logins survive replacing an agent. Where it does not, list what must be set up again in the agent's spec.

## What stays on the agent: the thin profile
An agent's profile holds exactly four things:
1. **Role and scope, with its boundaries.** Which work is its own, and where everything else belongs. Given an out-of-scope request, it says so and points to where that work belongs, instead of doing it.
2. **Permissions and hard guardrails.** What it may read, write, send or approve, and what it must never do.
3. **Brain entry point.** The path of its `CONTEXT.md`, the first file it reads on every task.
4. **Routines.** Its scheduled or event-driven tasks. Each routine starts fresh and loads only the brain layer that run needs.

## What stays in the brain
Workflows, plans, decisions, tasks and evolving rules. When an agent learns something that should outlast the conversation, it writes it to the brain through a pull request. A rule that exists only in a chat is lost when the agent is replaced.

## The replaceability test
> If this agent were deleted today and a fresh one were pointed at its `CONTEXT.md`, would the fresh agent pick up the work without missing anything?

Run it when a profile changes, when a new rule is agreed, and before every restart. A "no" means a fact lives only in the agent: move it to the brain before anything else.

## Deterministic retirement triggers
An agent is a poor judge of its own drift, so retirement follows observable triggers, never a feeling that the chat is "getting long".

| Role type | Trigger | When |
|---|---|---|
| **Primary:** work made of efforts or milestones (a setup, a project, a campaign) | **End of a completed effort** | Right after the effort's decisions and deliverables are merged into the brain. Never mid-effort. |
| **Backstop:** ongoing operations, or a long effort with no natural end | **Fixed cadence**, or **the chat context is summarized** | Every 2–4 weeks (set the number in the agent's spec), or as soon as the platform summarizes the agent's chat, whichever comes first. A summary is a concrete sign that accumulated context is large. |

A manual "restart yourself" or "refresh" from the owner is always allowed and still passes the handover gate.

## Handover gate
No agent retires while it has unmerged pull requests, in-flight tasks or unsaved decisions. Before retiring it:
1. Writes every decision, open task and status to the brain and opens or updates the pull request.
2. Waits until that pull request is merged. An open pull request is unsaved state to the next agent, which reads `main`.
3. Only then starts the restart.

## Canonical agent spec in the brain
Keep one spec file per agent in the brain, for example `agents/<name>.md` or `bots/<role>.md`. The spec holds:
- the agent's exact **name** (and, where the platform has them, its sidebar section);
- the **thin profile**, verbatim, as it should be given to the fresh agent;
- every **routine**, verbatim: name, schedule or trigger, and prompt;
- the agent's **role type** (primary or backstop) and, for a backstop, its cadence;
- the **restart mode** (see below);
- the current **agent ID**, if the platform uses IDs.

The spec is what makes a restart mechanical. If the spec and the live agent disagree, the spec wins once the difference is confirmed and saved. A template is in [reference.md](reference.md).

## Restart modes
Pick the mode that matches the setup, and record it in the spec.

### 1. Solo self-restart (the agent can create a replacement)
1. The agent checks the retirement trigger and passes the handover gate.
2. It **pauses its own routines**, so the old and new agent never both run the same routine.
3. It **creates a fresh agent** from its spec: the same name and thin profile.
4. It **sends the new agent its routine definitions** and a short handoff. The new agent creates the routines on itself, because routines belong to the agent that runs them.
5. The new agent reads its `CONTEXT.md`, confirms it can find its work, and updates its ID in the spec if IDs are tracked.
6. The old agent **asks the owner to delete or retire it**. Where only the owner can delete an agent, this is the one manual step.

### 2. Manager-led team respawn (optional: a team where a manager can create agents)
1. The agent or the manager checks the trigger and the handover gate.
2. The **manager pauses** the old agent's routines.
3. The manager **creates a fresh agent** from its spec.
4. The manager **sends the new agent its routine definitions**; the new agent creates them on itself.
5. The new agent reads its `CONTEXT.md`, confirms it can find its work, and reports back.
6. The manager **updates the roster IDs** in the brain through a pull request.
7. The manager **asks the owner to delete the old agent**.

The manager restarts **itself** with solo self-restart (mode 1). If the manager was deleted first, another agent the owner authorizes for this can respawn it from the manager's spec.

### 3. Manual restart (the setup cannot create other agents)
1. The agent checks the trigger and passes the handover gate.
2. It **pauses its own routines**.
3. It gives the owner a **restart packet**: the path to its spec in the brain (profile, routines, `CONTEXT.md`), and the steps to take. The owner clears the agent's context if the platform allows it, or creates a fresh agent from the spec and deletes the old one, then recreates the routines from the spec.
4. Whoever restarts the agent records the restart in the spec.

## Checks
- Every agent has a spec in the brain, and its profile matches the spec.
- Every profile holds only the four thin-profile items.
- The replaceability test passes for every agent.
- No restart starts before the handover gate is clear.
- After a restart, the fresh agent has every routine from its spec, the old routines are paused or gone, and any tracked ID is updated.
