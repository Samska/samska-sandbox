# SS-111: Sessions In PostgreSQL

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-111 ([#232](https://github.com/Samska/samska-sandbox/issues/232))
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Security](../SECURITY.md), [Threat Model](../THREAT-MODEL.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why server-side sessions in process memory make deploys visible to users.
- What changes when a session becomes stored, serialized data.

### Core — Know this for interviews

A session is state the server keeps for a browser cookie. Held in memory it dies with the process, so every deploy signs people out and the app cannot run on more than one instance. Putting it in the database makes the process stateless for sign-in. The cost is serialization (the signed-in principal must be Serializable and its class kept compatible), one extra query per request, and a table to expire and clean.

## Concepts explained

### Why Flyway owns the tables

Spring Session can create its own tables, but schema changes belong in versioned migrations so they are reviewed and ordered with the rest.

### Testing a restart

The test starts the real application, signs in, closes it, starts a second instance on the same database and reuses the same cookie jar.
