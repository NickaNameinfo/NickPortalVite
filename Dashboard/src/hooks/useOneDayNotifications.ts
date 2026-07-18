import React from "react";
import { io, Socket } from "socket.io-client";
import { toast } from "react-toastify";
import {
  OneDayApi,
  useGetOneDayOrdersQuery,
} from "../views/OneDayDelivery/Service.mjs";
import { useAppDispatch } from "../Common/hooks";

type Options = {
  storeId?: string | null;
  employeeId?: number | null;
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
 * One-day order alerts via polling + WebSocket.
 */
export function useOneDayNotifications(opts: Options) {
  const { storeId, employeeId, isAdmin, enabled = true } = opts;
  const socketRef = React.useRef<Socket | null>(null);
  const lastNotifiedRef = React.useRef<string>("");
  const knownIdsRef = React.useRef<Set<string> | null>(null);
  const dispatch = useAppDispatch();

  const { data: ordersData } = useGetOneDayOrdersQuery(
    { storeId, status: undefined, period: undefined },
    {
      skip: !enabled || !storeId,
      pollingInterval: 8000,
      refetchOnMountOrArgChange: true,
    }
  );

  const notifyCreated = React.useCallback(
    (data: any) => {
      const eventStoreId = data?.storeId != null ? String(data.storeId) : "";
      if (storeId && eventStoreId && !sameStore(storeId, eventStoreId) && !isAdmin) {
        return;
      }

      const orderId = data?.orderId ?? data?.number ?? data?.id ?? "";
      const dedupeKey = `oneday-created:${orderId}`;
      if (dedupeKey === lastNotifiedRef.current) return;
      lastNotifiedRef.current = dedupeKey;

      const msg = data?.message || `New one-day order #${orderId}`.trim();
      toast.info(msg, { autoClose: 8000 });
      showBrowserNotification(data?.title || "New one-day order", msg);
      playNotificationSound();

      try {
        dispatch(OneDayApi.util.invalidateTags(["OneDayOrders"]));
      } catch {
        // ignore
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
      notifyCreated({
        orderId: id,
        storeId,
        deliveryType: "one_day",
        message: `New one-day order #${id}`,
        title: "New one-day order",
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

    const subscribe = () => {
      socket.emit("one-day-subscribe", {
        storeId: storeId ? Number(storeId) : undefined,
        employeeId: employeeId ?? undefined,
        role: isAdmin ? "admin" : undefined,
      });
    };

    socket.on("connect", subscribe);

    const onAssigned = (data: any) => {
      const msg = data?.message || `Order #${data?.orderId} assigned`;
      toast.info(msg, { autoClose: 5000 });
      showBrowserNotification(data?.title || "Delivery assigned", msg);
    };

    const onOutForDelivery = (data: any) => {
      const msg = data?.message || `Order #${data?.orderId} out for delivery`;
      toast.success(msg, { autoClose: 5000 });
      showBrowserNotification(data?.title || "Out for delivery", msg);
    };

    const onCreated = (data: any) => notifyCreated(data);

    const onNewOrder = (data: any) => {
      const t = String(data?.deliveryType || "").toLowerCase();
      if (t === "one_day" || t === "oneday") onCreated(data);
    };

    socket.on("one-day-order-created", onCreated);
    socket.on("one-day-order-assigned", onAssigned);
    socket.on("one-day-out-for-delivery", onOutForDelivery);
    socket.on("new-order", onNewOrder);

    return () => {
      socket.off("connect", subscribe);
      socket.off("one-day-order-created", onCreated);
      socket.off("one-day-order-assigned", onAssigned);
      socket.off("one-day-out-for-delivery", onOutForDelivery);
      socket.off("new-order", onNewOrder);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [storeId, employeeId, isAdmin, enabled, notifyCreated]);
}
