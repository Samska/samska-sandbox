# GitHub Repository Controls

## Purpose

GitHub is part of the engineering laboratory. This document records repository
controls and the evidence available for them. Verification dates are stated
per control because repository settings, workflow files, and runtime checks do
not necessarily change on the same date.

## Configured Controls

| Control | Status | Verified state | Evidence |
| --- | --- | --- | --- |
| `main` protection mechanism | Enabled | Active `Main` ruleset targets the default branch (`main`). | API-verified 2026-09-19 |
| Pull requests | Enabled | Changes to `main` require a pull request. | API-verified 2026-09-19 |
| Required approvals | Enabled | The pull request rule requires zero approvals. | API-verified 2026-09-19 |
| Conversation resolution | Enabled | Pull request review threads must be resolved before merge. | API-verified 2026-09-19 |
| Force-push protection | Enabled | Non-fast-forward updates to `main` are blocked. | API-verified 2026-09-19 |
| Branch-deletion protection | Enabled | Deletion of `main` is blocked. | API-verified 2026-09-19 |
| Automatic merged-head branch deletion | Enabled | Merged pull request head branches are deleted automatically. | Owner/external verified 2026-09-19; not exposed by the agent GitHub read surface |
| Bypass policy | Enabled | No bypass actors are permitted. | Owner-verified, API-unverified; recorded 2026-08-30 |
| Squash merge | Enabled | Default method for task pull requests, including those into `staging`. | API-verified 2026-09-19 |
| Merge commit | Enabled (SS-156) | Used only for the release pull request from `staging` into `main`, so the two branches share history. | Owner setting, 2026-11-29 |
| Merge commits | Enabled | Merge commits are not allowed for pull requests to `main`. | API-verified 2026-09-19 |
| Rebase merge | Enabled | Rebase merges are not allowed for pull requests to `main`. | API-verified 2026-09-19 |
| Secret Protection / Secret Scanning | Enabled | Secret Scanning is enabled. | Owner-verified, API-unverified; recorded 2026-08-30 |
| Push Protection | Enabled | Push Protection is enabled. | Owner-verified, API-unverified; recorded 2026-08-30 |
| Private Vulnerability Reporting | Enabled | Private vulnerability reports can be submitted through GitHub. | API-verified 2026-08-30 |
| Security Advisories | Enabled | Available to maintainers for private vulnerability remediation and coordinated disclosure. | Owner-verified, API-unverified; recorded 2026-08-30 |
| GitHub Actions / CI | Configured | The `CI` workflow runs on pull request events (`opened`, `synchronize`, `reopened`, `edited`) targeting `main`, `staging` or a `release/**` branch with independent Repository validation, Backend, and Frontend jobs. Repository validation has `contents: read` and checks Markdown, local relative links, EditorConfig, the rendered Docker Compose configuration, and required pull request handoff headings; Backend and Frontend additionally have narrowly scoped `checks: write` for structured result Check Runs. | `.github/workflows/ci.yml`; runtime verification occurs on the PR that introduces or changes the workflow. |
| Release workflow | Configured (SS-142) | A pushed tag `vMAJOR.MINOR.PATCH` creates the GitHub Release from `docs/releases/<tag>.md` (first line is the title) and fails if the file is missing, the release exists, or the text names an AI tool. `workflow_dispatch` is a dry run unless "publish" is ticked. Only `GITHUB_TOKEN` with `contents: write`; actions pinned by SHA. | `.github/workflows/release.yml`; `workflow_dispatch` is available once it is on `main`. |
| Issue Forms | Configured | One generic Issue Form defines the canonical Issue Handoff ordered items, and blank issues are disabled; created issue bodies contain the submitted items in order, while the form's `markdown` introduction is display-only. | `.github/ISSUE_TEMPLATE/`; becomes effective on the default branch when merged. |
| CodeQL | Configured (SS-147) | GitHub-managed default setup analyzes GitHub Actions, Java/Kotlin and JavaScript/TypeScript on pull requests into the default branch (`main`), on pushes to it and weekly. A pull request into `staging` does not run it, so the `staging` to `main` promotion pull request is where a release's code is scanned. No separate CodeQL workflow is kept, to avoid a second configuration. Open alerts are read in the repository's Security tab, Code scanning; the code-scanning API is not readable from agent sessions (403), so the alert count is owner-verified: 0 open and 0 closed on `main` on 2026-11-29. | CodeQL checks observed on PR #37, 2026-09-19 and on later pull requests into `main`. Alert count owner-verified 2026-11-29 (0 open on `main`); the first scan of the v1.2.0 promotion pull request reported three findings, fixed before merge. |
| Dependabot | Configured | `.github/dependabot.yml` (SS-106) opens weekly update pull requests for Maven (`/backend`), npm (`/web`), Docker (`/backend`, `/web`), and GitHub Actions; minor and patch updates are grouped. Alerts and update pull requests are reviewed like any other change; none merges without the owner. Repository validation skips only the handoff heading check for pull requests authored by `dependabot[bot]`, because the bot writes its own body (SS-125). Earlier alert history (SS-040, SS-041, SS-059) is in the release notes and learning records. | Configuration added 2026-11-28; first runs observed after merge. |
| GitGuardian | Configured | GitGuardian Security Checks are active as a separate secret-related PR check. | Successful GitGuardian Security Checks observed on PR #37, 2026-09-19. |
| Releases | Configured | The first versioned release, `v0.1.0 — First Order`, is published (2026-10-15) from commit `23cebe2e08912d22f7364ad9f20198f9c92d2241` as a source-only release with GitHub-generated archives and no additional assets; the annotated `v0.1.0` tag peels to that commit. `v1.0.0 — Secured Public Demo` is published (2026-11-28) from commit `22ee15fb4d7474dabaafe678d0cbc6cc62e38963`, source-only. `v1.1.0 — Solid Ground` is published (2026-11-28) from commit `e5522e06cc131c74fdebb35929af27766bf91393`, source-only. `v1.2.0 — A Better Store` is published (2026-11-29) from commit `721dc27150ae44a04541b1e6d4b9e52395ae47d6`, source-only and marked latest; its annotated tag was pushed from the owner's PC and the `Release` workflow created the release. `v1.2.1 — Case Study and Foundations` is published (2026-11-29) from commit `f7a29839d89995b817cea4a79ae4aa422c55bb3f`, source-only, with its annotated tag pushed from the owner's PC and the `Release` workflow creating the release. `v1.3.0 — Performance and Visibility` is published (2026-12-06) from commit `7516651c866cd2142a6a305aa06d277c8c2e729b`, the merge commit of the release pull request, source-only, with its annotated tag pushed from the owner's PC. | API-verified 2026-11-28 |

## Deferred Controls

| Control | Status | Rationale |
| --- | --- | --- |
| Required status checks | Deferred | The active `Main` ruleset does not require named status checks. |
| Dependency Review | Deferred | Dependency-change automation is not configured. |
| GitHub Environments | Deferred | Deployment environments do not exist yet. |
| GitHub Container Registry | Deferred | Image distribution is not justified yet. |
| SBOM and artifact attestations | Deferred | Build and release outputs do not exist yet. |

## Configuration Rules

- The `CI` workflow keeps repository validation, backend, and frontend work as
  independent jobs within one workflow. A workflow groups automation; jobs run
  independently; steps execute within a job; and Check Runs expose job or
  structured test-result evidence in GitHub.
- Backend and frontend reporting reuses JUnit-compatible XML, publishes named
  Check Runs and Job Summaries, retains seven-day diagnostic artifacts, and
  preserves failed test-job results through an explicit final gate.
- GitHub exposes test evidence through Check Runs, annotations, Job Summaries,
  artifacts, and raw logs; it does not provide a dedicated Bamboo-style Tests
  tab.
- GitHub settings that cannot be represented in the repository must be checked
  manually and their evidence recorded here when enabled.
- Protected default-branch deletion and automatic merged-head branch deletion
  solve different problems: the `Main` ruleset protects `main`, while the
  cleanup setting removes completed short-lived pull request branches.
- Normal branch teardown still verifies remote and local cleanup after merge.
  Disposable branches from pull requests closed without merge require explicit
  remote and local cleanup.
- The Issue Form is the enforced issue-creation path, and the pull request
  template carries the canonical handoff headings. The form's `markdown`
  introduction is display-only and is not submitted, so the canonical
  requirement is the ordered Issue Handoff items, not a literal heading in the
  issue body. Repository validation checks pull request handoff headings only;
  API- or agent-created Issues are not CI-validated and must reproduce the
  canonical Issue Handoff items manually.
- No workflow, token, secret, or control should be represented as active solely
  because it is desired.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for contribution expectations and
[SECURITY.md](../SECURITY.md) for vulnerability reporting.

## Pull Request Attribution Cleanup (SS-109)

Tooling that creates pull requests can add a tool attribution header or a
"Generated by" footer, which the project forbids. The workflow
`.github/workflows/strip-pr-attribution.yml` runs on `pull_request`
(opened, edited, reopened) and removes those lines with
`scripts/strip-pr-attribution.py`. It checks out only the `scripts/` folder, passes the body through an environment variable, and
only has `pull-requests: write`. A body that is already clean is not edited, so
the workflow cannot loop. It uses `pull_request`, not `pull_request_target`, because GitHub runs
the latter only from the default branch and it would not run for
pull requests into `staging` (SS-114).
