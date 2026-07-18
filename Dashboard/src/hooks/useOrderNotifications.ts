import React from "react";
import { io, Socket } from "socket.io-client";
import { toast } from "react-toastify";
import {
  GlobalApi,
  useGetAllOrderListByStoreQuery,
} from "../Service.mjs";
import { useAppDispatch } from "../Common/hooks";

type Options = {
  storeId?: string | null;
  isAdmin?: boolean;
  enabled?: boolean;
};

function wsUrl() {
  return import.meta.env.VITE_WS_URL || "http://localhost:3001";
}

function showBrowserNotification(title: string, body: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission === "granted") {
    new Notification(title, { body });
  } else if (Notification.permission !== "denied") {
    Notification.requestPermission().then((p) => {
      if (p === "granted") new Notification(title, { body });
    });
  }
}

function playNotificationSound() {
  try {
    const audio = new Audio("/sounds/notification.wav");
    audio.volume = 0.85;
    void audio.play().catch(() => {});
  } catch {
    // ignore
  }
}

function sameStore(a?: string | null, b?: string | null) {
  if (a == null || b == null || a === "" || b === "") return false;
  return String(a) === String(b);
}

/**
 * Standard (non one-day / non rental) order alerts via polling + WebSocket.
 */
export function useOrderNotifications(opts: Options) {
  const { storeId, isAdmin, enabled = true } = opts;
  const socketRef = React.useRef<Socket | null>(null);
  const lastNotifiedRef = React.useRef<string>("");
  const knownIdsRef = React.useRef<Set<string> | null>(null);
  const dispatch = useAppDispatch();

  const { data: ordersData } = useGetAllOrderListByStoreQuery(storeId, {
    skip: !enabled || !storeId,
    pollingInterval: 8000,
    refetchOnMountOrArgChange: true,
  });

  const notifyCreated = React.useCallback(
    (data: any) => {
      const eventStoreId = data?.storeId != null ? String(data.storeId) : "";
      if (storeId && eventStoreId && !sameStore(storeId, eventStoreId) && !isAdmin) {
        return;
      }

      const deliveryType = String(data?.deliveryType || "standard").toLowerCase();
      if (deliveryType === "one_day" || deliveryType === "oneday" || deliveryType === "rental") {
        return; // handled by dedicated hooks
      }

      const orderId = data?.orderId ?? data?.number ?? data?.id ?? "";
      const dedupeKey = `order-created:${orderId}`;
      if (dedupeKey === lastNotifiedRef.current) return;
      lastNotifiedRef.current = dedupeKey;

      const msg = data?.message || `New order #${orderId}`.trim();
      toast.info(msg, { autoClose: 8000 });
      showBrowserNotification(data?.title || "New order", msg);
      playNotificationSound();

      try {
        dispatch(GlobalApi.util.invalidateTags(["Orders"]));
      } catch {
        // ignore — GlobalApi may not declare Orders tags
      }
    },
    [storeId, isAdmin, dispatch]
  );

  React.useEffect(() => {
    if (!enabled || !storeId) return;
    const rows: any[] = Array.isArray(ordersData?.data) ? ordersData.data : [];
    const ids = new Set(rows.map((r) => String(r?.id ?? "")).filter(Boolean));

    if (knownIdsRef.current == null) {
      knownIdsRef.current = ids;
      return;
    }

    const newIds = [...ids].filter((id) => !knownIdsRef.current!.has(id));
    knownIdsRef.current = ids;
    if (newIds.length === 0) return;

    for (const id of newIds) {
      const row = rows.find((r) => String(r?.id) === id);
      const deliveryType = String(row?.deliveryType || "standard").toLowerCase();
      if (deliveryType === "one_day" || deliveryType === "oneday" || deliveryType === "rental") {
        continue;
      }
      notifyCreated({
        orderId: id,
        storeId,
        deliveryType: "standard",
        grandtotal: row?.grandtotal,
        message: `New order #${id}`,
        title: "New order",
      });
    }
  }, [ordersData, enabled, storeId, notifyCreated]);

  React.useEffect(() => {
    if (!enabled) return;

    const socket = io(wsUrl(), {
      transports: ["websocket", "polling"],
      reconnection: true,
    });
    socketRef.current = socket;

    const onNewOrder = (data: any) => notifyCreated(data);
    socket.on("new-order", onNewOrder);

    return () => {
      socket.off("new-order", onNewOrder);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [storeId, isAdmin, enabled, notifyCreated]);
}
