---
name: model-tiering
description: >-
  Model tiering for Claude Code: run the session on a mid-tier model (Sonnet), send read-only
  exploration to cheap sub-agents (Haiku), and keep a top-tier model (Opus) on call as the
  advisor for three moments: before a plan locks, when the same error shows twice, and before
  calling a task done. Sets `model` and `advisorModel` in project settings, installs two
  read-only explorer sub-agents and one rule in the entry file, then proves the setup in a
  fresh session. Use when setting up or tuning Claude Code in a project, when asked about the
  advisor, `--advisor`, `/advisor`, `advisorModel`, mixing Sonnet / Haiku / Opus, cheaper
  sessions, or spending less on the top model without losing its judgement. Triggers: model
  tiering, advisor, cheaper model, model mix, Haiku sub-agents, token cost, usage limits. Not
  for routing repeated pick-one decisions (decision-gates), fanning work out to parallel workers
  (parallel-branches), or choosing models in an API application (claude-api).
---

# Model tiering

Most turns in a coding session are routine: read a file, make the edit, run the test. A few are **big calls**: which approach, why the same failure keeps coming back, is this really done. Tiering pays the top model's rate only for the big calls.

| Tier | Runs on | Does |
|---|---|---|
| Session | Sonnet | holds the conversation, edits code, runs commands |
| Explorers | Haiku sub-agents, read-only | map the repo, find call sites, read docs; return conclusions |
| Advisor | Opus, on call | reads the whole transcript when consulted and returns guidance |

The advisor is an experimental Claude Code feature. Facts this skill relies on, and the date they were checked, are in [reference.md](reference.md). **Read the current docs page (`https://code.claude.com/docs/en/advisor`) before step 2**; when it disagrees with reference.md, the page wins and reference.md gets updated.

## When it fits, and when not
Fits long, multi-step work on a subscription or the Anthropic API, where the session would otherwise run on the top model throughout.

Skip it, and say why, when:
- **The work is short.** A quick fix has no big calls; the advisor adds cost and nothing else.
- **The session must run on the top tier** (for example Fable). The advisor has to rank at or above the session model, so a lower advisor is not attached. Either keep the top model with no advisor, or drop the session a tier.
- **The provider is Amazon Bedrock, Google Cloud's Agent Platform or Microsoft Foundry**: the advisor is unavailable.
- **`DISABLE_TELEMETRY` is set** on a subscription or the Anthropic API: the advisor depends on a fetched feature flag that the variable blocks. Claude Platform on AWS and Claude Models on Google Cloud are not affected.
- **Sessions run very long without compaction.** Every consult re-reads the full transcript at the advisor's rate, uncached. Three consults on a huge transcript can cost more than they save.

## Procedure

### 1. Record the starting point
Read `~/.claude/settings.json`, `.claude/settings.json` and `.claude/settings.local.json` for `model`, `advisorModel` and `availableModels`; check the environment for `ANTHROPIC_MODEL`, `CLAUDE_CODE_SUBAGENT_MODEL`, `CLAUDE_CODE_SUBAGENT_MODEL_FORCE` (with it set, the explorers' `model: haiku` is ignored), `DISABLE_TELEMETRY` and `CLAUDE_CODE_DISABLE_ADVISOR_TOOL`; list `.claude/agents/` and `~/.claude/agents/`; run `claude --version` and compare it with the version floors in [reference.md](reference.md#version-floors).
**Done when** the owner has seen the current session model, advisor, sub-agent models and any blocker from the list above, in one short table.

### 2. Choose the pairing
Default: session `sonnet`, advisor `opus`, explorers `haiku`. Check the pair against the pairing table on the docs page; an unsupported pair is dropped silently, so a wrong guess looks like success. Use aliases, not full model IDs, so the setup follows new releases.
Ask the owner one question: **shared or personal?** Shared goes in `.claude/settings.json` and changes the model for everyone who opens the repo; personal goes in `.claude/settings.local.json`.
**Done when** the pair is on the docs table and the scope is chosen.

### 3. Write the settings
Add to the chosen file, keeping every other key:
```json
{ "model": "sonnet", "advisorModel": "opus" }
```
An exported `ANTHROPIC_MODEL` overrides `model`; tell the owner if one is set. For a single trial session with no file change: `claude --model sonnet --advisor opus`.
**Done when** the file parses and holds both keys.

### 4. Install the explorers
Copy [templates/agents/scout.md](templates/agents/scout.md) and [templates/agents/docs.md](templates/agents/docs.md) to `.claude/agents/`. Both set `model: haiku` and an allowlist without Bash, Write or Edit: a sub-agent that keeps Bash can still change files. Adjust the bodies to the repo (its map, its docs sources), keep them short.
Why not rely on the built-in Explore agent: it runs on the session's model, so it is no cheaper than the session. If the repo already has explorer agents, set their `model` instead of adding these.
**Done when** `/agents` lists both, each on Haiku, neither with a write-capable tool.

### 5. Add the consult rule
The model decides when to consult; the three moments are a tendency, not a guarantee. Writing them down makes the timing more reliable. [templates/advisor-rule.md](templates/advisor-rule.md) holds two versions:
- **Plain repo:** the full section goes in the entry file (`AGENTS.md`, or `CLAUDE.md` when that is the entry file).
- **Layered-context workspace:** follow [In a layered-context workspace](#in-a-layered-context-workspace) below.

**Done when** every moment and the delegation line are written down, no two files that load together repeat one, and the context guards still exit 0 where the repo has them.

### 6. Prove it in a fresh session
Start a new session in the repo and check, in order:
1. The launch notice says the advisor is on, and `/advisor` prints the chosen advisor. A notice that the advisor was not attached means the pairing failed: back to step 2.
2. Ask for a small plan on a real task. The transcript shows an `Advising` line, then `Reviewed`. `Advisor unavailable (<code>)` or `declined` is a fail to report, not to retry around.
3. Ask where something is implemented. The work goes to `scout`, and the session receives a conclusion with `path:line` references.
4. `/usage` shows advisor usage for the session.
5. In a layered-context workspace, rerun its **walk test** with the fresh agent on the new session model. Routing that was clear enough for a stronger model can be too vague for this one; a wrong answer or a wandering read is fixed in the routing file, not by raising the model.

**Done when** every check that applies holds. Report each as pass or fail with what was seen; never report the setup working from the settings file alone.

### 7. Review after a week of real use
Compare `/usage` before and after. Too many consults: narrow the rule ("only for plans touching more than one module"). Advice arriving too late: add a moment ("before any schema change"). Explorers returning thin answers: raise only that agent to `sonnet`. Remove the setup if it did not save anything.
**Done when** the owner has decided keep, tune or remove, and the entry-file rule matches the decision.

## In a layered-context workspace
A repo laid out with the **layered-context** skill (an `AGENTS.md` entry file, a `CONTEXT.md` router, stage contracts, `references/`, `runs/`) already separates the big calls into stages. Tiering follows that layout:

- **Where the rule lives.** *Minimal* shape (no `stages/`): the three-line version goes under `## Rules` in `AGENTS.md`. *Pipeline* shape: no consult moment goes in `AGENTS.md`; each moment is one line in the contract that owns it, and `AGENTS.md` keeps only the two lines that apply in every stage (advice against a context file, and exploration going to `scout` and `docs`). Without the second, the session can pick the built-in Explore agent, which runs on the session's model. "Before a plan locks" goes in the plan stage, "before reporting done" in the delivery stage, and "same failure twice" in each stage whose Check may be retried (with **bounded-loop**, on the second failed attempt). The moment then loads only where it applies.
- **The advisor is never a stage's Check.** It writes no `NN_check.md`, its timing is the model's choice, and an unsupported pairing drops it without a word. It informs the work before the Check; the Check stays a command, a reviewer sub-agent or a person.
- **Advice is not a belief.** Guidance exists only in the transcript. When it contradicts a context file, the disagreement rule applies: quote both and stop. Advice that should outlast the run is folded into `references/decisions.md` at delivery, in belief format, with provenance naming the run.
- **Small loads keep consults cheap.** Each consult re-reads the transcript, so a step that stays inside its load budget and starts in a fresh session per stage (carried by **session-handoff**) is what keeps the advisor affordable. A consult late in a long session is the first thing to cut.
- **Explorer files are unbudgeted context.** The context guards do not measure `.claude/agents/*.md`. Keep each body a few lines that point at the router and `map/`; a fact about the repo has its home in `references/`, not in an agent file.
- **After a tier change, check the pruning.** **context-hygiene** removes instructions the current model follows unprompted. Those were judged against the old session model; when the walk test in step 6 fails on the new one, restore the missing line.

## The fourth tier: no model at all
Some forks need no thinker: which pile, retry or stop, pass or fail. Those belong in code. A repeated pick-one, yes/no or rating becomes a decision file with **decision-gates**; a retry budget becomes a stop rule with **bounded-loop**. Do that before buying or wiring any routing product.

Draws on Anthropic's Claude Code advisor documentation and on a setup shared by @xsmryze on X, checked against the docs and restated in our own words.
