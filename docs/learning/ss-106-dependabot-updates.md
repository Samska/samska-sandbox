# SS-106: Automated Dependency Updates With Dependabot

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-106 ([#216](https://github.com/Samska/samska-sandbox/issues/216))
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [GitHub controls](../GITHUB.md), [Security](../SECURITY.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- What Dependabot alerts, security updates and version updates each do.
- Why grouping minor and patch updates keeps review manageable.

### Core — Know this for interviews

An alert says a dependency you use has a known vulnerability. A version update is a pull request that keeps dependencies current before one becomes a problem. Version updates are configured in `.github/dependabot.yml` per ecosystem and directory; this repository has four (Maven, npm, Docker, GitHub Actions).

## Concepts explained

### Grouping

Weekly pull requests grouped by ecosystem (minor and patch together) reduce noise. Major versions stay separate because they can break behavior and need real review.

### Why the CI trigger also covers `release/**`

Releases are assembled on a `release/x.y` branch, so pull requests into it need the same checks as pull requests into `main`.
