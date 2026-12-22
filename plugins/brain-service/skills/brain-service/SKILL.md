---
name: brain-service
description: >-
  Build and deploy an agent as a service whose brain is ICM and whose per-user memory lives in a
  database. Layers 0-3 (identity, routing, session stages, references) are files in git, reviewed
  by PR and shipped as a read-only, versioned bundle; Layer 4 is per-user state stored as belief
  rows in a database, readable only in that user's sessions (row-level security, per-user keys,
  pseudonymous IDs). The model reads the brain plus one user's beliefs, writes back only through
  validated tool calls, and is reached through a provider adapter so the AI vendor can change.
  Use when building a bot many people use, each with their own private progress or memory: a
  private teacher or tutor, a coach, an onboarding guide, a support or advisor bot; when deploying
  an ICM brain as a service; when moving Layer 4 from files to a database; when designing privacy,
  per-user isolation or provider independence for an agent product. Triggers: brain as a service,
  deploy ICM, tutor bot, teacher bot, coach bot, per-user memory, per-student progress, Layer 4 in a
  database, user state DB, provider-agnostic agent, swap AI provider, agent privacy, multi-tenant
  agent. Not for structuring a project repo's own context (layered-context) or keeping one
  long-lived internal agent replaceable (bot-lifecycle).
---

# Brain service

A **brain service** is one agent that many people talk to. It behaves the same for everyone because it runs from one brain, and it remembers each person separately because each person has their own state. The brain is ICM: plain files, reviewed like code. The per-person state is data: rows in a database, private to that person.

Example used throughout: a **private-teacher bot**. The brain holds the curriculum, the teaching method and the session stages. Each student has a record of their level, what they have mastered, their recurring mistakes and their next goal, and only their own sessions can read it.

## When to use / when not
- Use when the same agent serves many users and each user's memory must stay theirs: tutors, coaches, onboarding, support, advisors.
- Use **layered-context** to write the brain's files (it owns the layer rules, budgets and checks); this skill owns everything around them: the bundle, the database, the runtime, privacy and the provider adapter.
- One internal agent for one team (no per-user data) → **bot-lifecycle**, not this.
- A one-off prompt or a single skill does the job → ship that instead. A service is worth it when people come back and their history should shape the next session.

## The three parts

| Part | What it holds | Where | Who changes it |
|---|---|---|---|
| **Brain** (Layers 0-3) | who the agent is, how a session runs, the stage contracts, references (curriculum, method, voice) | git repo → versioned read-only bundle | you, through a reviewed PR |
| **User state** (Layer 4) | one user's current beliefs: level, mastered, misconceptions, goals, preferences; short session summaries | database, one user per row set | the agent, during that user's session, through validated tools |
| **Runtime** | auth, context assembly, tool validation, the provider adapter | your service | code, reviewed like any code |

## Rules (do not trade these away)
1. **The brain holds no user data.** Not names, not examples from real users, not "student X struggles with fractions". The bundle can be cached, logged and handed to any provider.
2. **One user per session.** A session's context is the brain plus exactly one user's beliefs. The user ID comes from the authenticated session, never from the model or the user's message.
3. **The model never touches the database.** It proposes changes through tool calls with a strict schema; the server checks them, fills in the user ID and writes. No SQL, no free-form writes, no read tools that take a user ID.
4. **Beliefs, not logs.** Layer 4 states what is true about the user now, one row per key, updated in place; the old value moves to history. Transcripts are optional, short-lived and never loaded wholesale.
5. **The brain changes only by review.** The agent cannot write to Layers 0-3. Lessons learned across users reach the brain only through a person: aggregated, anonymised, as a PR.
6. **The provider is a plug.** All model calls go through one adapter interface. Prompts, tools and data shapes are yours, not a vendor's.
7. **Privacy is enforced, not requested.** Row-level security, per-user encryption keys and pseudonymous IDs do the work; instructions in the brain are a second line, never the only one.

## Build it

1. **Brief and data classes.** Write who the users are (minors? which countries?), what the agent may remember, what it must never store, and who may see what. Mark each data item: identity, learning state, content the user typed, payment. Minors or health or finance data raise every later step (consent, retention, and whether each provider's terms allow the use at all, which a DPA does not settle). Unknowns go to the owner; for a real interview hand off to **grilling**.
2. **Write the brain** with **layered-context**, Pipeline shape, minus its per-run parts: no `runs/` folder, no `NN_check.md` files and no fold-in step, because per-user state lives in the database (step 4). Stages are the session's steps, for the teacher: `01_diagnose → 02_teach → 03_practice → 04_check → 05_update`. Each stage contract names the belief kinds it reads and the tools it may call. References hold curriculum, method, common mistakes, voice and the safety rules. Run its budget and walk tests.
3. **Build the bundle.** A CI step turns the brain repo into one artifact: the files, a manifest (version, git SHA, content hash, per-file token counts) and nothing else. The service loads a bundle by version; every session row records which version ran. Rollback = point at the previous version. See `reference.md` → Bundle.
4. **Model Layer 4** in the database: `users` (pseudonymous ID only), `beliefs` (current, one row per key), `belief_history`, `sessions`, and identity kept apart. Turn on row-level security; encrypt belief values and summaries with a per-user key. See `reference.md` → Schema.
5. **Assemble context per turn**: bundle (cacheable prefix) + the stage contract in play + that user's beliefs rendered as a short block (aim for 20-40 lines; budget it like a Layer 3 file) + the recent turns. See `reference.md` → Session flow.
6. **Define the write-back tools**: `update_belief`, `retire_belief`, `end_session(summary)`, plus read-only content tools over the brain. The server validates kind, key, size and stage permission, attaches the user ID and writes. Reject anything else and log it. See `reference.md` → Tools.
7. **Write the provider adapter**: one interface (messages + tools in, text + tool calls + usage out) and one implementation per vendor. Choose plans with no training on your data and the shortest retention offered; get a data-processing agreement. See `reference.md` → Adapter.
8. **Lock down privacy**: per-user keys (delete the key to erase the user, backups included), pseudonymous IDs in everything sent to the provider, no user content in logs or traces, retention limits per data class, an export and a delete path the user can trigger. State the limit plainly in the privacy notice: what a user types reaches the model provider, because the model must read the conversation to help. See `reference.md` → Threat model.
9. **Close the improvement loop**: a periodic job aggregates anonymised signals (which misconceptions are common, which stages stall); a person turns them into a brain PR. Never let the agent edit the brain from a session.
10. **Prove it** before real users (all must pass; prompts in `reference.md` → Tests): isolation (user A cannot reach B's data by any message), injection (a user cannot make the agent change the brain, reveal its rules verbatim when that is forbidden, or write outside the allowed kinds), provider swap (same test conversation passes on a second vendor), erase (after deletion nothing about the user is readable), budget (assembled context stays under its limit for a user with a long history).

## Hosting choices
- **Self-built** (default when privacy and provider choice are hard requirements): the three parts above on your own stack; this skill is written for it.
- **A hosted ICM workspace platform**, for example EdubaWare (taught in the Clief Notes community): upload the brain as a zip template, open one workspace or workbench per learner, link them to a teacher workspace, close seats at the end of a course. It maps cleanly (template = brain version, workbench = Layer 4) and is fast to pilot. Before relying on it, get written answers to: which models run it and whether you can bring your own key or vendor; who can read a learner's workbench (admins, the linked teacher, the platform); where data is stored, how long, and how it is deleted; whether there is an API for your own front end. Its Layer 4 is files, so the database rules above become questions to the platform.

## Done when
- The brain repo passes layered-context's checks and builds a bundle with a manifest.
- Every session row names its bundle version; rollback has been tried once.
- The five tests in step 10 pass and are in CI.
- A one-page data map says, for each data class: where it lives, who can read it, how long it is kept, how it is deleted.

Supporting detail: **`reference.md`** (brain layout, bundle manifest, schema with row-level security, belief rendering, tool contracts, adapter interface, session flow, threat model, tests).

The brain side draws on Jake Van Clief's ICM method (via layered-context). The hosted-option notes draw on the EdubaWare guides and Jeff's tutorials in the Clief Notes community (build outside and deploy inside, templates versus workbenches, the cohort-course pattern), restated in our own words. The database, privacy and provider-adapter design is this skill's own and is not taught there.
