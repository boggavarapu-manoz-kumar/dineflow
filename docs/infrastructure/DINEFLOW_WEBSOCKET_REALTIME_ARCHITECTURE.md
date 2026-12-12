# DineFlow Real-Time WebSocket, STOMP & Multi-Replica Event Delivery Architecture

**Document Version**: 1.0 (Sprint 6 — Prompt 07)  
**Scope**: `WebSocketConfig`, `WebSocketAuthChannelInterceptor`, `WebSocketConnectionTracker`, `RealtimeOutboxEvent`, `OutboxRelayService`, `RealtimeEventDistributor`, `RedisRealtimeSubscriber`, and frontend `useRealtimeTopic.ts`.

---

## 1. WebSocket / STOMP Architecture

- **Endpoint**: `/ws` (native WebSocket with STOMP 1.2 framing; explicit `setAllowedOriginPatterns` from `dineflow.cors.allowed-origins`).
- **Transport Bounds** (`WebSocketConfig`):
  - Max inbound frame size: `64 KB`
  - Per-session send buffer limit: `512 KB`
  - Send timeout: `15 seconds`
  - Server heartbeats: `10s / 10s` via dedicated `ws-heartbeat-` scheduler thread.
- **Connection Cap** (`WebSocketConnectionTracker`): Max `10` concurrent WebSocket sessions per principal (`MAX_CONNECTIONS_PER_PRINCIPAL`), automatically cleaned up on `SessionDisconnectEvent` and tracked via `dineflow_realtime_ws_connections_total{event="connect|disconnect"}`.

---

## 2. Authentication & Authorization Security Review

1. **Token Delivery**: Short-lived JWT access token is sent in the STOMP `CONNECT` native header (`Authorization: Bearer <token>`). **Refresh tokens (`__Host-DineFlow-RT`) are NEVER exposed in WebSocket URLs or query parameters.**
2. **Server-Side Claims Only**: `tenantId`, `branchId`, `userId`, `role`, `type`, and `permissions` are extracted exclusively from the verified JWT signature — client-supplied tenant or branch IDs in payloads are never trusted.
3. **Default-Deny `SUBSCRIBE` Authorization** (`WebSocketAuthChannelInterceptor`):
   - `/topic/tenant/{tenantId}/branch/{branchId}/kitchen`: `STAFF` only, matching tenant & branch, requires `KITCHEN_STAFF`, admin role, or `KITCHEN_*`/`ORDER_*` authority.
   - `/topic/tenant/{tenantId}/branch/{branchId}/waiter`: `STAFF` only, matching tenant & branch, requires `WAITER`, admin role, or `WAITER_*`/`ORDER_*` authority.
   - `/topic/tenant/{tenantId}/branch/{branchId}/payments`: `STAFF` only, matching tenant & branch, requires `CASHIER`, admin role, or `PAYMENT_*`/`BILL_*`/`REFUND_*` authority.
   - `/topic/tenant/{tenantId}/orders/{orderId}`: Matching tenant + verified DB ownership (`OrderOwnershipVerifier`) for `GUEST` (`order.customerSessionId == principal.userId`) or branch match for `STAFF`.
   - `/topic/tenant/{tenantId}/sessions/{sessionId}`: `GUEST` only, matching tenant AND `principal.userId == sessionId`.
   - Any other topic (including `/topic/platform/*` for hotel staff) → **`AccessDeniedException`**.
4. **Client `STOMP SEND` Blocked**: All client-originated `SEND` frames are unconditionally rejected (`AccessDeniedException`) so clients cannot spoof operational events.

---

## 3. Event Contract

Every server-pushed event follows the `RealtimeEvent` envelope (containing zero customer PII, zero secrets, and zero raw provider payloads):

```json
{
  "eventId": "uuid",
  "eventType": "ORDER_PLACED | ORDER_ACCEPTED | ORDER_PREPARING | ORDER_READY | ORDER_SERVED | ORDER_CANCELLED | PAYMENT_SETTLED | REFUND_EXECUTED",
  "eventVersion": "1.0",
  "tenantId": "uuid",
  "branchId": "uuid",
  "channel": "kitchen | waiter | payments | order | session",
  "entityId": "uuid",
  "sequenceNumber": 1,
  "occurredAt": "2026-12-12T16:50:00Z",
  "payload": {}
}
```

---

## 4. Connection & Message Reliability

WebSockets are treated strictly as a **low-latency notification channel**, never as a durable queue:

1. **Transactional Outbox (`realtime_outbox_events`)**: Critical order/payment/refund events are persisted in the **exact same PostgreSQL transaction** as the business state change. If the business TX rolls back, zero outbox rows exist.
2. **Asynchronous Relay & Retry (`OutboxRelayService`)**: Relays pending rows outside DB transactions with exponential backoff (`10s → 300s`, max 5 retries) → `DEAD_LETTER`, plus a ShedLock-guarded recovery sweep every `15s` and 7-day nightly pruning.
3. **Frontend Recovery (`useRealtimeTopic.ts`)**:
   - Bounded LRU-style deduplication set (`MAX_SEEN_EVENTS = 500`) prevents duplicate UI updates and unbounded memory growth on long-running KDS tablets.
   - Jittered exponential backoff (`1s → 12s`, `±20%` jitter) avoids reconnect thundering herds on server restart.
   - STOMP `ERROR` frame handling closes stale/expired sessions cleanly.
   - **Authoritative State Refetch on Reconnect**: Every reconnect invokes `onReconnect()`, which triggers TanStack Query invalidation (`invalidateQueries`) on KDS, Waiter Dashboard, Customer Order Tracking, and Notification Center so any events missed during disconnection or server restart are recovered authoritatively from PostgreSQL.

---

## 5. Multi-Instance Scaling Plan

- **Current Production Architecture (Up to ~10 Replicas / Thousands of Concurrent Connections)**:
  - Each Spring Boot replica runs an in-memory SimpleBroker for its locally connected WebSocket clients.
  - `dineflow.realtime.fanout=redis` publishes every committed outbox event to Redis Pub/Sub channel `dineflow:realtime:events` (`RealtimeEventDistributor` → `RedisRealtimeSubscriber`), fanning out to all replicas in `< 5ms`.
  - Edge Nginx (`deploy/nginx/dineflow.conf`) proxies `/ws` with HTTP/1.1 `Upgrade`, `proxy_buffering off`, and `3600s` read timeout. Because WebSocket connections are long-lived TCP upgrades, sticky sessions are not required for HTTP REST calls and reconnects seamlessly land on any healthy replica.
- **When to Graduate to an External STOMP Broker (RabbitMQ / ActiveMQ Artemis)**:
  - Only justified if horizontal scale exceeds ~10,000+ concurrent WebSocket connections or requires broker-side durable queues / topic-level backpressure metrics.
