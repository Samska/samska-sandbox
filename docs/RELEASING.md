# Releasing

## Purpose

Concise guidance for preparing, approving, and publishing a Samska Sandbox product release. Execution tracking belongs in GitHub Issues and the [Samska Sandbox Project](https://github.com/users/Samska/projects/1); this document describes the durable process and its boundaries.

## Versioning Model

- Samska Sandbox uses Semantic Versioning at the product level. There is one product version; work-item (SS) identifiers and product versions are independent, and an identifier is allocated only when its Issue is created.
- Releases are milestone-based rather than Issue-based, and Git tags use `vMAJOR.MINOR.PATCH`.
- Versions below `1.0.0` were evolving, pre-stable product milestones (`v0.1.0 — First Order` was the first). `v1.0.0` is the first stable version, and the current release is `v1.2.1`.
- Build metadata is not the product release: the backend (`backend/pom.xml`) and the private frontend package (`web/package.json`) carry the product version number (`1.2.1` as of the v1.2.1 preparation), updated by hand when a release is prepared. The Git tag and the GitHub Release remain the evidence that a release exists.
- A release is prepared in a normal short-lived branch and pull request, and published only after separate owner approval. Preparation never creates a tag or a GitHub Release.

## Release Readiness

- The exact release candidate is a full commit SHA on `main`; the preparation pull request and its merge complete first.
- CI passes on the exact final preparation pull request head. That evidence applies to the reviewed head; it is not presented as checks executed on the merged squash commit, which the final candidate gate verifies separately.
- Release evidence keeps three things distinct: the preparation pull request's CI result on its exact final head, the historical SS-039 verification for the merged implementation, and the final candidate verification on the resulting `main` SHA.
- Release notes exist at `docs/releases/vX.Y.Z.md` with status "prepared; awaiting publication".
- Current dependency alerts are reviewed with fresh evidence and recorded: advisory, affected resolved version and path, application-runtime exposure versus developer/CI exposure, exploit conditions, available fix, and release relevance. A source-only release does not remove dependency risk: the tagged source archive contains the committed lockfile, so installing dependencies from it reproduces the same resolved versions until the lockfile is updated. Remediation or acceptance of a material risk is an owner decision, and release preparation does not change dependencies.
- Deliberate limitations are preserved accurately and never presented as resolved: synthetic data only and no payment, no authentication or authorization, no hosting or persistence, process-local state that is lost on restart, and no automated browser end-to-end suite.
- Housekeeping is finished before the tag, not after it:
  - **Issues.** Every Issue delivered in the release is closed with a comment naming its pull request. Pull requests merged into `staging` do not trigger automatic closing, because `staging` is not the default branch, so this is done by hand when the release pull request is prepared.
  - **Version.** `backend/pom.xml` and `web/package.json` (with the two root entries of `web/package-lock.json`) are set to the release version in the preparation pull request, and the README and `docs/GITHUB.md` release references are updated.
  - **Dependabot.** Open Dependabot pull requests are triaged: safe updates are merged through `staging` ahead of the release, major or failing ones are closed with a reason or scheduled in their own Issue, and none is left open without a decision.
  - **README and social preview.** The README (capabilities, stack, architecture diagram, screenshots, run and test commands) is checked against the release. If the version line or the screenshot changed, edit `docs/images/social-preview.html` and render `social-preview.png` (1280 by 640 pixels, under 1 MB) with `node scripts/render-social-preview.mjs`, then the owner uploads it under repository Settings, General, Social preview (GitHub has no API for it).

## Yearly And Per-Release Reviews

Each year, and after any release that changes who can do what or where data lives, review three things and record the date in each document: the [threat model](THREAT-MODEL.md) (its review log), the dependency-risk review in [Security](SECURITY.md#dependency-risk-review-ss-154), and [AI Engineering Governance](AI-GOVERNANCE.md). Findings that need code become Issues; findings that are documentation are fixed in the same pull request.

## Release Notes And Release Body

- `docs/releases/vX.Y.Z.md` is the canonical release notes file on the default branch. Its status block and preparation-only statements describe the preparation state and must not be published.
- The GitHub Release body is a separate, publication-ready text derived from the durable sections of the release notes (delivered capabilities, journey, verification, limitations, build metadata, dependency review) with all preparation-status text omitted. It is written in published tense and never claims that the tag or release does not exist.
- The exact published body is prepared and recorded when publication is authorized; it may add the final candidate SHA and the verification identifiers recorded during the gate.
- The tag points at a commit whose `docs/releases/vX.Y.Z.md` still contains preparation-status text. The tagged file remains a historical preparation snapshot and is not edited; the post-publication reconciliation updates the default branch to the published state, so the default branch and the tag differ by that documentation change. This is expected and does not invalidate the tag.

## Final Candidate Gate

Performed after the authorized squash merge of the preparation pull request, before any tag exists:

1. Record the full resulting `main` SHA.
2. Verify tree equivalence to the approved pull request head (for example, `git diff --quiet <approved-head> <main-sha>` reports no differences) and record the result; stop on material divergence.
3. Perform and record the planned final candidate verification on that exact `main` SHA. Checks executed on the pull request head are evidence for the reviewed head only and are not represented as checks executed on the squash commit.
4. Stop for owner approval of that exact SHA. One explicit publication authorization may then cover the routine tag, release, and verification sequence; stop if the candidate diverges materially.

## Publication Sequence

Documented for the approved release; publication follows the final candidate gate and explicit owner authorization.

1. The owner authorizes merging the preparation pull request; record the resulting full `main` SHA and complete the final candidate gate.
2. The owner approves the exact full commit SHA for the tag (the publication authorization).
3. Create an annotated, immutable tag `vX.Y.Z` targeting that SHA, and push the tag.
4. The `Release` workflow (SS-142) creates the GitHub Release for the pushed tag: a normal milestone release (not marked prerelease) whose title is the first line of `docs/releases/vX.Y.Z.md` and whose body is the rest of that file, source-only with GitHub-generated source archives, and no binary, package, or container assets. It fails, publishing nothing, if the notes file is missing or empty, if the release already exists, or if the text mentions an AI tool. Before the tag, the owner can run it from the Actions tab with `workflow_dispatch` (a dry run unless "publish" is ticked) to see the exact body; GitHub only offers that button once the workflow is on `main`, the first real dry run happened with the v1.2 release, where it exposed and fixed a checkout of a tag that did not exist yet (SS-142 learning record).
5. Verify the tag, the release, and the rendered notes. A published tag is immutable: never move or reuse it. If a release is wrong, document the correction and publish a new version.
6. Realign `staging` with `main` as described below.
7. Reconcile documentation after publication as described below.

The workflow uses only `GITHUB_TOKEN` with `contents: write`, pins its actions by commit SHA and attaches no artifact. No SBOM or artifact attestation exists or is planned by this guidance.

## Realigning Staging After The Tag

The repository allows only squash merges, so each release adds a new commit to `main` that `staging` does not have. Without a realignment `staging` reports itself many commits ahead and some behind `main` even though the content is the same, and a `main` into `staging` pull request would only add yet another merge commit. After the tag exists, the owner or an agent resets `staging` to the `main` commit:

1. `git fetch origin main staging`.
2. Confirm `git diff --quiet origin/main origin/staging` reports no difference. If `staging` holds content that is not in `main`, stop and report it; do not reset.
3. `git push origin origin/main:refs/heads/staging --force-with-lease=staging:<current staging SHA>`. The lease makes the push fail if someone pushed to `staging` in the meantime.
4. Verify that `staging` and `main` point to the same commit; the Railway staging environment redeploys from it.

`staging` is never deleted; the ruleset "Staging (no delete)" blocks deletion only, so this reset is allowed. Cloud agent sessions may be refused this force-push; then the owner runs the commands from a terminal.

## Post-Publication Documentation Reconciliation

After publication, update the release notes status, the `README.md` milestone and next-work wording, `docs/ROADMAP.md`, `docs/GITHUB.md`, `PROJECT_HANDOFF.md`, and the related learning record to the published state. Until that change lands, documentation must continue to describe the release as prepared and awaiting publication. Documentation must never describe a release as published before the tag and GitHub Release exist. The tagged `docs/releases/vX.Y.Z.md` remains a historical preparation snapshot; only the default branch is reconciled.

## Related Documentation

- [Roadmap](ROADMAP.md) for release and milestone direction.
- [GitHub controls](GITHUB.md) for repository release capabilities and their verification status.
- [AI engineering governance](AI-GOVERNANCE.md) for approval and evidence rules.
- Release notes live under `docs/releases/`.
