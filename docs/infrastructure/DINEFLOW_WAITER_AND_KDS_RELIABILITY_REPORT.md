# DineFlow Waiter Operations & Kitchen Display System (KDS) Reliability Report

**Document Version**: 1.0 (Sprint 6 — Prompt 08)  
**Scope**: `KitchenDisplayPage.tsx`, `WaiterDashboardPage.tsx`, `AdminOrdersDispatchPage.tsx`, `useRealtimeTopic.ts`.

---

## 1. Operational Improvements Applied

### 1.1 Kitchen Display System (`KitchenDisplayPage.tsx`)
- **Isolated Leaf Timers (`ElapsedTimerBadge` + `React.memo` `KitchenTicketCard`)**: Removed root-level `setNowMs` 5-second interval that previously forced full-page re-renders across every column and ticket. Only the leaf timer badge updates every 5s, keeping large KDS queues smooth on low-power kitchen tablets.
- **Oldest-First SLA Ordering**: Each column (`Accepted Queue`, `Preparing`, `Ready for Pickup`) sorts tickets chronologically by `acceptedAt || createdAt` ascending so longest-waiting tickets stay pinned to the top, with amber (`≥ 12m`) and red (`≥ 20m`) SLA badges.
- **Explicit Reconnection & Last-Sync Visibility**: Displays live `Synced HH:MM:SS` timestamp, `KDS Live` / `Reconnecting…` / `Polling 10s` badge, and an inline amber banner during STOMP reconnects while triggering authoritative `kitchen-queue` refetch on restore.
- **Backend-Authoritative Transitions**: Per-ticket `inflightIds` lock prevents double-taps; failed backend transitions (e.g., `409 Conflict` when another chef or guest cancelled the order) surface an inline `ErrorState` without faking column moves.

### 1.2 Waiter Workspace (`WaiterDashboardPage.tsx`) & Manager Dispatch (`AdminOrdersDispatchPage.tsx`)
- **Operational Task Prioritization**: Sorts floor queue automatically by **`READY` (pickup now) → `PLACED` (new order) → `PREPARING`/`ACCEPTED` → `SERVED`**, oldest first within each group.
- **Assigned Tables Filter (`My Tables`)**: Added a `44px`-minimum touch-target tab showing orders explicitly assigned to the signed-in waiter alongside `All`, `Ready to Serve`, `New`, and `In Kitchen`.
- **Per-Order In-Flight Lock & Inline Rejection Surface**: Replaced single-mutation busy checks with per-order `inflightIds` tracking and inline `ErrorState` rendering when the backend rejects a concurrent or invalid transition, preserving last-known queue data on transient network failures.
- **Duplicate Assignment Guard (`AdminOrdersDispatchPage.tsx`)**: Blocks redundant reassignment of the already-assigned waiter before issuing an unnecessary API write.

---

## 2. Real-Time Synchronization Architecture
- Both KDS (`/topic/tenant/{tenantId}/branch/{branchId}/kitchen`) and Waiter (`/topic/tenant/{tenantId}/branch/{branchId}/waiter`) subscribe via `useRealtimeTopic.ts` with:
  - Bounded `500`-event FIFO deduplication.
  - Jittered exponential backoff (`1s → 12s`, `±20%`) + STOMP `ERROR` handling.
  - Mandatory authoritative API refetch (`qc.invalidateQueries`) on every reconnect plus background polling fallback (`10s` KDS / `15s` Waiter).
- Zero fake real-time events or mock order data exist in production bundles.
