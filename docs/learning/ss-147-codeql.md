# SS-147: CodeQL results and how to run it

## What changed

Documentation only. CodeQL was already active through GitHub's default setup. This record states where it runs, where its results are read and what is done with an alert.

## What I learned

- Default setup scans pull requests into the default branch, pushes to it and a weekly schedule. A pull request into `staging` is not scanned, so the promotion pull request into `main` is the gate for a release.
- The code-scanning alert list is not readable with the API token agent sessions use (HTTP 403), so the open-alert count is read by the owner in the Security tab. The documentation says so instead of claiming a number.
- A second, hand-written CodeQL workflow would duplicate the managed setup and could disagree with it, so none was added.

## Decisions

No new workflow or dependency. Triage rule recorded in [SECURITY.md](../SECURITY.md): fix real findings in a named pull request, dismiss false positives with a written reason, raise any open alert on a release candidate with the owner before tagging.

## Result

The owner confirmed 0 open alerts on `main` (2026-11-29). Because pull requests into `staging` are not scanned, the first scan of v1.2 code was the promotion pull request, which reported three findings. They were small and were fixed in that pull request: use a regular expression without overlapping groups, and look a view up in a fixed list of names instead of indexing by user input. Lesson: scanning only at the promotion means findings arrive in one batch at the end of a release.
