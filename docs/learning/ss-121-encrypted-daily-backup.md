# SS-121: An Encrypted Daily Backup With A Restore Check

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-121
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Operations Runbook](../OPERATIONS.md#automatic-daily-backup), [Testing](../TESTING.md#database-backup-ss-121)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why a backup counts only once a restore of it has worked.
- Why public-key encryption suits an unattended backup.

### Core — Know this for interviews

A backup is a claim that data can be recovered, and only a restore proves it. The workflow therefore restores every dump into an empty throwaway database before it keeps the dump. Encryption uses a public key: the automation holds only the key that locks, so a leak of the pipeline's secrets cannot open past backups; the private key stays with the owner and is needed only on restore day.

## Concepts explained

### Where to keep the copy

A copy on the same platform as the database fails with it. GitHub Actions artifacts are free, outside Railway and expire after at most 90 days. In a public repository other signed-in users can download artifacts, so the file must be encrypted before upload.

### Recovery point and tooling limits

A daily schedule loses up to a day of data (the recovery point). `pg_dump` must be at least as new as the server, so the job installs the PostgreSQL 18 client.

### Testing the script

The CI job runs the script against a throwaway server, decrypts with the right key, compares row counts, and checks that a wrong key, a private key as recipient, an unreachable source, a dirty verification database and a missing migration history all fail without leaving an output file.

## Repository evidence

`scripts/backup-database.sh`, `scripts/backup-database-test.sh`, `scripts/setup-database-backup.ps1`, `.github/workflows/database-backup.yml`.
