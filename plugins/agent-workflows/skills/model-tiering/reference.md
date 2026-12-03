# Model tiering: reference

Facts from `https://code.claude.com/docs/en/advisor`, `/sub-agents` and `/settings-reference`, read on **2026-12-03** with Claude Code 2.1.335. The feature is marked experimental: behaviour, pricing and availability may change. Re-read the pages before relying on any line here.

## Turning the advisor on
| How | Scope |
|---|---|
| `/advisor` (picker), `/advisor opus`, `/advisor off` | saved to `advisorModel` in user settings |
| `"advisorModel": "opus"` | any settings file: user, project, local, managed |
| `claude --advisor opus` | one session; not listed in `claude --help` |
| `CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1` | off everywhere; settings and flag are ignored |

Values: the aliases `fable`, `opus`, `sonnet`, or a full model ID.

`--advisor` is absent from `claude --help` (docs, and confirmed on 2.1.335).

## Version floors
The docs give no single minimum version, only these:

| Needs | Claude Code |
|---|---|
| `/advisor` in `-p` mode, the Agent SDK, the desktop app, Remote Control | v2.1.260 |
| Claude Platform on AWS, Claude Models on Google Cloud | v2.1.300 |
| Haiku 5.5 as session model or advisor | v2.1.293 |
| Sonnet 5.5 advising Opus 4.7 or 4.8 | v2.1.287 |
| Fable 5.1 | v2.1.257 |
| Fable 5.2 | v2.1.321 |

## Availability
- Anthropic API, Claude Platform on AWS, Claude Models on Google Cloud: available. Amazon Bedrock, Google Cloud's Agent Platform, Microsoft Foundry: not available.
- An LLM gateway works only when it forwards the request intact to the Anthropic API.
- Outside Claude Platform on AWS and Claude Models on Google Cloud, the advisor needs a feature flag fetched from Anthropic; `DISABLE_TELEMETRY` blocks the fetch, so the advisor is missing.

## Pairing
The advisor must rank at or above the model that calls it. Rows that matter for this skill (the docs page has the full table):

| Calling model | Accepted advisors |
|---|---|
| Haiku 5.5, Sonnet 5 | Fable, Opus 4.7 or later, Sonnet 5 or later, Haiku 5.5 |
| Sonnet 5.5 | Fable, Opus 5 or later, Sonnet 5.5 |
| Opus 5, Opus 5.5 | Fable, Opus 5 or later |
| Fable 5.2 | Fable 5.2 |

Failure is quiet:
- Advisor ranks below the calling model: not attached; `/advisor` and a notice say so.
- The API refuses an attached pair: the request is resent without the advisor, silently, and the advisor stays off for that conversation until `/clear` or `/compact`.
- `--advisor` with an impossible pair exits at launch; a background session starts without the advisor instead.
- An `availableModels` allowlist that leaves the advisor out means it is never invoked.

## When it is consulted, and what it sees
- The model decides. It tends to consult before committing to an approach, when an error recurs and before declaring a task done, but the timing is model-driven, not rule-based. No setting forces or caps calls.
- Instructions change the frequency: ask for a consult in a prompt, or state when to consult in standing instructions.
- The advisor receives the full conversation, every tool call and result included.
- The session model generally follows the guidance, and says so when its own evidence contradicts a specific claim.
- Transcript lines: `Advising`, then `Reviewed`, `Advisor declined to advise on this request` or `Advisor unavailable (<code>)`.

## Cost
- Each consult is billed at the advisor's rates on top of the session's usage, and counts toward plan limits. A Fable advisor bills to usage credits on plans where Fable does.
- The advisor's read is **not cached**: every consult reprocesses the whole transcript. Cost per consult grows with session length.
- Turning the advisor on or off mid-session does not invalidate the session model's prompt cache.
- `/usage` session totals include advisor usage.

## Sub-agents
- Sub-agents inherit the configured advisor and apply the pairing check against their own model. A Haiku explorer can therefore call an Opus advisor; the templates tell explorers not to. That is an instruction, not a hard limit.
- No frontmatter field sets or removes the advisor per agent.
- Model order for a sub-agent: the `model` passed on the call, then the agent file's `model`, then `CLAUDE_CODE_SUBAGENT_MODEL`, then the parent's model. `CLAUDE_CODE_SUBAGENT_MODEL` with `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` overrides every agent file.
- The built-in Explore agent runs on the parent conversation's model (on Opus or Fable when the parent is Fable, depending on the connection). A project agent named `Explore` replaces it.
- `tools` is an allowlist, `disallowedTools` a denylist applied first. An agent that keeps Bash can change files whatever else is removed. Setting `memory` on an agent adds Read, Write and Edit back.
- Agent files: `.claude/agents/` (project), `~/.claude/agents/` (user), a plugin's `agents/`.

## Where the source post differs from the docs
The X post that prompted this skill is a fair summary with four things to correct:
1. "Opus only steps in at three moments" reads as a rule. It is a tendency; step 5 writes it down to make it more reliable.
2. The three Haiku agents (search, grep, docs) are the author's design, not Anthropic's. This skill uses two; splitting search from grep buys nothing.
3. It does not mention that each consult re-reads the transcript uncached, that explorers inherit the advisor, or that an unsupported pair fails silently.
4. "JEV" routing is not in Anthropic's documentation and was not verified. The skill's answer for model-free forks is code: decision-gates and bounded-loop.
