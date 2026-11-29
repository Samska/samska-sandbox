# Governance Rule History

Verbatim text moved out of [AI Engineering Governance](../AI-GOVERNANCE.md) during the SS-151 review (2026-11-29) so the active document keeps only rules in force. Nothing here is an active requirement unless the governance document says so. Headings are normalised to one level.

## Temporary agent lifecycle

The owner's standing authorization recorded in [Issue #90](https://github.com/Samska/samska-sandbox/issues/90) permits dismissal of an agent explicitly classified as temporary from the active workspace as part of task closure, once its assigned work is complete, necessary evidence and handoff are retained outside the live terminal, and it has no pending work or shared-resource responsibility. The authorization covers dismissal only. It does not authorize deleting sessions, histories, exports, files, branches, worktrees, role presets, or generated role directories, interrupting active work, or removing persistent agents. Idle status alone does not establish that an agent is temporary. Stop if the supported dismissal operation cannot preserve these records.

The Maestri procedure formerly used to carry out a dismissal is historical. A future tool-specific procedure may implement the same authorization only within these conditions and limits.

## Superseded design gate (2026-11-27)

The previous wording required only a relevant visual review before implementation and did not require a prototype to be ready first. It is preserved at commit `d70fddd51e350b521fcf46df367f07e7f4abd40f`.

## Superseded Approval Gates (2026-11-27)

On 2026-11-27 the owner decided that Build and pull request creation no longer need separate explicit authorization, and that the owner reviews the open pull request and authorizes its merge. The previous wording, which required explicit Build authorization and separate pull request creation authorization, is preserved at commit `1425873a22e5227384617bd95eba0f2721bbdea5`. Merge authorization, required Human Verification before the pull request, and the stop conditions are unchanged.

## Superseded Agent Role Instructions (2026-10-27)

The mandatory Orchestrator, role hierarchy, specialist catalogue, and Maestri adapter formerly under `docs/agents/` were superseded as active requirements on 2026-10-27. The portable requirements they carried are now in this document and in [AGENTS.md](../../AGENTS.md). The historical instruction files are preserved at commit `4ec11f8f7397806b7920e99f707693babb989467`:

- [Agent instructions index](https://github.com/Samska/samska-sandbox/blob/4ec11f8f7397806b7920e99f707693babb989467/docs/agents/README.md)
- [Shared instructions](https://github.com/Samska/samska-sandbox/blob/4ec11f8f7397806b7920e99f707693babb989467/docs/agents/shared-instructions.md)
- [Orchestrator](https://github.com/Samska/samska-sandbox/blob/4ec11f8f7397806b7920e99f707693babb989467/docs/agents/orchestrator.md)
- [Role files](https://github.com/Samska/samska-sandbox/tree/4ec11f8f7397806b7920e99f707693babb989467/docs/agents/roles)
- [Maestri adapter](https://github.com/Samska/samska-sandbox/blob/4ec11f8f7397806b7920e99f707693babb989467/docs/agents/tool-integration/maestri.md)

The historical files are evidence and learning material, not active instructions. Deleting the Maestri adapter does not revoke the owner's standing authorization recorded in Issue #90. That authorization remains in force with the conditions and limits stated in [Temporary agent lifecycle](#temporary-agent-lifecycle); it covers dismissal only and never authorizes deleting sessions, histories, exports, files, branches, worktrees, role presets, generated role directories, or other preserved state. This supersession authorizes no cleanup.
