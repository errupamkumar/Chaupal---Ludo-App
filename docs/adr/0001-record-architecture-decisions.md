# ADR-0001: Record architecture decisions

- Status: Accepted
- Date: 2026-10-01
- Requirements: Traceability (build prompt §4)

## Context

Chaupal will be built over many sessions and milestones. Decisions that are hard to reverse (data model, protocols, dependencies) must be recoverable later, by people and by agents that did not make them.

## Decision

Record every hard-to-reverse decision as a numbered Markdown ADR in `docs/adr/`, using [0000-template.md](0000-template.md). ADRs are immutable once accepted; a change of mind is a new ADR that supersedes the old one. Every new dependency is justified in one line in the ADR that introduces it.

## Consequences

- Reviewers can check a change against the ADR it relies on.
- `docs/adr/README.md` indexes all ADRs and must be updated with each new one.
