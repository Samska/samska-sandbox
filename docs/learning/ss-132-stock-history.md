# SS-132: Stock Adjustments With An Append-Only History

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-132
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Architecture](../ARCHITECTURE.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why a history row is written in the same transaction as the change.
- How a row lock makes an order and an adjustment take turns.
- Why a history table has no foreign keys.

### Core — Know this for interviews

A history that can disagree with the number it describes is worse than none. The stock row is locked with `SELECT ... FOR UPDATE`, the number and the history row are written in one transaction, and a database `CHECK` keeps the result from going negative. A concurrent test then proves the sum of the history equals the stock.

## Concepts explained

### Append-only

Rows are only ever inserted. A correction is a new row, so the list explains how the stock got where it is.

### Locking in a fixed order

`consume` visits Products in id order, so two Orders with several lines cannot deadlock. An adjustment locks one row.

### A history that outlives its subject

There are no foreign keys: the history of a deleted Product or account stays readable, and the actor's name is joined when the history is read.

### A setting in the database

The low-stock threshold lives in `store_settings` so the administrator can change it without a deploy. The server computes `lowStock` per Product, so the Market needs no copy of the number.

## Repository evidence

`JdbcInventory`, `V17__create_stock_movements.sql`, `StockController`, `InventoryApiTest`, `JdbcInventoryTest` (concurrency), `web/src/admin/AdminStock.tsx`, `web/e2e/admin-stock.spec.ts`.
