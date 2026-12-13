# SS-167: Keeping The Railway Bill Low By Capping The JVM

- Status: Active
- Work date: 2026-12-13
- Last reviewed: 2026-12-13
- Work item: SS-167
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Deployment](../DEPLOYMENT.md#keeping-the-railway-bill-at-the-hobby-plan)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- A percentage flag such as `-XX:MaxRAMPercentage` is only as small as the limit it divides; with a large or no container limit it is large.
- On a pay-per-use host, cost is size times hours, so there are two levers: smaller processes and fewer hours.

### Core — Know this for interviews

The JVM sizes its default maximum heap from the memory it believes it has. On a platform that bills memory by the gigabyte-minute and gives containers no tight limit, an explicit `-Xmx` is both a safety cap and a cost cap. Keep headroom for metaspace, code cache and thread stacks outside the heap, and make an out-of-memory error end the process so the platform restarts it.

## How Samska uses it

`backend/Dockerfile` fixes the heap at 256 MB with the serial collector, and staging sleeps when idle. The estimate is a calculation from the first cycle's bill, not a measurement: confirm it on the Railway usage page after a week.

## Reference

- Canonical documentation: [Deployment](../DEPLOYMENT.md#keeping-the-railway-bill-at-the-hobby-plan)
