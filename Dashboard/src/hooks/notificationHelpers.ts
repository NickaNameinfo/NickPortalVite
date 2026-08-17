import React from "react";

/** Session-scoped dedupe so polling + WebSocket do not double-notify. */
export function useNotificationDedupe() {
  const seenRef = React.useRef<Set<string>>(new Set());

  return React.useCallback((key: string) => {
    if (!key || seenRef.current.has(key)) return false;
    seenRef.current.add(key);
    if (seenRef.current.size > 500) {
      const trimmed = [...seenRef.current].slice(-250);
      seenRef.current = new Set(trimmed);
    }
    return true;
  }, []);
}

/**
 * Compare polled order/booking ids and fire only for ids that appear after
 * the first successful fetch (avoids spamming historical rows on login).
 */
export function usePollingNewIds(opts: {
  enabled: boolean;
  storeId?: string | null;
  isSuccess: boolean;
  rows: any[];
  onNew: (newIds: string[], rows: any[]) => void;
}) {
  const { enabled, storeId, isSuccess, rows, onNew } = opts;
  const knownIdsRef = React.useRef<Set<string> | null>(null);
  const storeKeyRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!enabled || !storeId) return;

    const storeKey = String(storeId);
    if (storeKeyRef.current !== storeKey) {
      storeKeyRef.current = storeKey;
      knownIdsRef.current = null;
    }

    const ids = new Set(
      rows.map((r) => String(r?.id ?? "")).filter(Boolean)
    );

    if (knownIdsRef.current === null) {
      // Wait for the first real API response — do not seed from empty/loading state.
      if (!isSuccess) return;
      knownIdsRef.current = ids;
      return;
    }

    const newIds = [...ids].filter((id) => !knownIdsRef.current!.has(id));
    knownIdsRef.current = ids;
    if (newIds.length === 0) return;

    onNew(newIds, rows);
  }, [enabled, storeId, isSuccess, rows, onNew]);
}
