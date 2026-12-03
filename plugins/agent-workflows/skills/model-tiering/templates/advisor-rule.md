# Advisor rule: text to copy

Use one version. Each moment is written in one file only.

## Plain repo: a section for the entry file (AGENTS.md or CLAUDE.md)

    ## Advisor
    When an advisor is attached, consult it at three moments and no others:
    - before committing to a plan that touches more than one file;
    - when the same error or failing check appears a second time;
    - before reporting a task as done.

    State what the advisor changed, or that it changed nothing. When its guidance contradicts
    evidence you have, say so and show the evidence. Send read-only exploration (where is X, who
    calls Y, what does the API accept) to the `scout` and `docs` sub-agents.

## Layered-context, Minimal shape: three lines under `## Rules` in AGENTS.md

    - Consult the advisor only: before a multi-file plan locks, on the second identical failure, before reporting done. Say what it changed.
    - Advisor guidance that contradicts a context file: quote both and stop.
    - Read-only exploration goes to the `scout` and `docs` sub-agents.

## Layered-context, Pipeline shape: one line in each owning stage contract

Plan stage, before its Check:

    - Before writing the plan's final version, consult the advisor; record what it changed in the plan file.

A stage whose Check may be retried:

    - On the second failed attempt with the same failure, consult the advisor before the next attempt.

Delivery stage, before its Check:

    - Before the Check, consult the advisor; fold any lasting guidance into `references/decisions.md` with provenance.

The advisor is never the Check itself.
