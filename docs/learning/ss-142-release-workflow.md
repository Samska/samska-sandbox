# SS-142: A Release Created From A Tag

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-142
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Releasing](../RELEASING.md), [GitHub](../GITHUB.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- How a workflow can start from a pushed tag, and what `workflow_dispatch` adds.
- Why a publishing job gets the smallest permission and fails before it publishes.
- What a dry run is and why it needs the same code path as the real run.

### Core — Know this for interviews

Automating a release removes a manual step that people get wrong, but only if the automation refuses to publish when something is off. This workflow reads the notes file for the tag, checks it, builds the body, and only then calls `gh release create`; every check happens before the publishing step, so a failure leaves nothing half published.

## Concepts explained

### Tag trigger and dry run

`on: push: tags: v*.*.*` starts the job when a tag is pushed. `workflow_dispatch` with `publish: false` runs the same steps up to the body, prints it, and stops, so the owner can read the text before a real tag exists. GitHub shows the manual button only for workflows on the default branch.

### Least privilege

The workflow starts with `permissions: {}` and gives the single job `contents: write`, which is what creating a release needs. There is no other secret. Actions are pinned by commit SHA, so a moved tag of a third-party action cannot change what runs.

### Guards

The tag name must match `vMAJOR.MINOR.PATCH`; the notes file must exist and have a title and a body; the text must not name an AI tool (a project rule); an existing release for the tag stops the job, because a published tag is never reused.

## Repository evidence

`.github/workflows/release.yml`, `scripts/strip-pr-attribution.py`, [Releasing](../RELEASING.md).

## Fix found at the first real dry run (v1.2.0)

The manual run first checked out `refs/tags/<tag>`, so a dry run before the tag existed failed at checkout (`couldn't find remote ref`), which defeated its purpose. A manual run now checks out the commit it was started on and reads the notes from there. A pushed tag still checks out the tagged commit. Lesson: a pre-release check must be run against the real state it is meant to guard, here a tag that does not exist yet, before it is trusted.
