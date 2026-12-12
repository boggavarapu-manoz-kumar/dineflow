import { useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '@/lib/api/client';
import { sessionStore } from '@/lib/auth/session';

export type ConnectionState = 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED';

export interface RealtimeEvent {
  eventId: string;
  eventType: string;
  eventVersion?: string;
  sequenceNumber?: number;
  occurredAt?: string;
  payload?: Record<string, unknown>;
}

const MAX_SEEN_EVENTS = 500;

function stompFrame(cmd: string, headers: Record<string, string> = {}) {
  const headerLines = Object.entries(headers).map(([k, v]) => `${k}:${v}`);
  return `${cmd}\n${headerLines.join('\n')}\n\n\0`;
}

function resolveWsEndpoint(): string {
  const explicit = import.meta.env.VITE_WS_BASE_URL as string | undefined;
  if (explicit) return explicit;
  return API_BASE_URL.replace(/\/api\/v1\/?$/, '').replace(/^http/, 'ws') + '/ws';
}

function computeJitteredBackoffMs(attempt: number): number {
  const base = Math.min(12_000, 1_000 * Math.pow(2, attempt));
  const jitter = base * (0.8 + Math.random() * 0.4); // +/- 20% jitter avoids reconnect thundering herd
  return Math.round(jitter);
}

export function useRealtimeTopic(
  topics: string[],
  enabled: boolean,
  authMode: 'staff' | 'guest',
  onEvent: (event: RealtimeEvent) => void,
  onReconnect?: () => void
): ConnectionState {
  const [state, setState] = useState<ConnectionState>(enabled ? 'CONNECTING' : 'DISCONNECTED');
  const seenRef = useRef<Set<string>>(new Set());
  const onEventRef = useRef(onEvent);
  const onReconnectRef = useRef(onReconnect);
  onEventRef.current = onEvent;
  onReconnectRef.current = onReconnect;

  const topicKey = topics.filter(Boolean).sort().join('|');

  useEffect(() => {
    const token = authMode === 'staff' ? sessionStore.getStaffToken() : sessionStore.getGuestToken();
    if (!enabled || !topicKey || !token || typeof WebSocket === 'undefined') {
      setState('DISCONNECTED');
      return;
    }

    let closed = false;
    let connectedOnce = false;
    let attempt = 0;
    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const destinations = topicKey.split('|');

    const recordSeenEvent = (eventId: string) => {
      const seen = seenRef.current;
      if (seen.size >= MAX_SEEN_EVENTS) {
        const oldest = seen.values().next().value;
        if (oldest !== undefined) seen.delete(oldest);
      }
      seen.add(eventId);
    };

    const openSocket = () => {
      if (closed) return;
      const currentToken =
        authMode === 'staff' ? sessionStore.getStaffToken() : sessionStore.getGuestToken();
      if (!currentToken) {
        setState('DISCONNECTED');
        return;
      }

      setState(connectedOnce ? 'RECONNECTING' : 'CONNECTING');
      try {
        ws = new WebSocket(resolveWsEndpoint());
        ws.onopen = () => {
          const latestToken =
            (authMode === 'staff' ? sessionStore.getStaffToken() : sessionStore.getGuestToken()) ||
            currentToken;
          ws?.send(
            stompFrame('CONNECT', {
              'accept-version': '1.2',
              'heart-beat': '0,10000',
              Authorization: `Bearer ${latestToken}`,
            })
          );
        };
        ws.onmessage = (evt) => {
          if (closed || typeof evt.data !== 'string') return;
          const raw = evt.data.replace(/\0+$/, '');
          if (!raw.trim()) return;
          if (raw.startsWith('CONNECTED')) {
            const wasReconnect = connectedOnce;
            connectedOnce = true;
            attempt = 0;
            setState('CONNECTED');
            destinations.forEach((dest, i) =>
              ws?.send(stompFrame('SUBSCRIBE', { id: `sub-${i}`, destination: dest }))
            );
            // Refresh authoritative backend state after any reconnect to recover missed events
            if (wasReconnect) onReconnectRef.current?.();
          } else if (raw.startsWith('ERROR')) {
            // Broker rejected frame (e.g., expired JWT or unauthorized topic) -> close & back off cleanly
            ws?.close();
          } else if (raw.startsWith('MESSAGE')) {
            const bodyIdx = raw.indexOf('\n\n');
            if (bodyIdx > -1) {
              try {
                const parsed = JSON.parse(raw.slice(bodyIdx + 2)) as RealtimeEvent;
                if (parsed.eventId && !seenRef.current.has(parsed.eventId)) {
                  recordSeenEvent(parsed.eventId);
                  onEventRef.current(parsed);
                }
              } catch {
                // Ignore malformed frame
              }
            }
          }
        };
        ws.onclose = () => {
          if (closed) return;
          setState(connectedOnce ? 'RECONNECTING' : 'DISCONNECTED');
          const delay = computeJitteredBackoffMs(attempt++);
          timer = setTimeout(openSocket, delay);
        };
      } catch {
        setState('DISCONNECTED');
      }
    };

    openSocket();
    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
      try {
        if (ws?.readyState === WebSocket.OPEN) ws.send(stompFrame('DISCONNECT'));
        ws?.close();
      } catch {
        // Ignore teardown error
      }
    };
  }, [enabled, topicKey, authMode]);

  return state;
}
