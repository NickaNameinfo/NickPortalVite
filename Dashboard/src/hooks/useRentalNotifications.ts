import React from "react";
import { io, Socket } from "socket.io-client";
import { toast } from "react-toastify";
import {
  RentalApi,
  useGetRentalBookingsQuery,
} from "../views/RentalStore/Service.mjs";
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
    // ignore autoplay / missing asset errors
  }
}

function sameStore(a?: string | null, b?: string | null) {
  if (a == null || b == null || a === "" || b === "") return false;
  return String(a) === String(b);
}

/**
 * Store rental booking alerts via:
 * 1) Polling (reliable — works even when WS room join fails)
 * 2) WebSocket (instant when connected)
 */
export function useRentalNotifications(opts: Options) {
  const { storeId, isAdmin, enabled = true } = opts;
  const socketRef = React.useRef<Socket | null>(null);
  const lastNotifiedRef = React.useRef<string>("");
  const knownIdsRef = React.useRef<Set<string> | null>(null);
  const dispatch = useAppDispatch();

  const { data: bookingsData } = useGetRentalBookingsQuery(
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
      const dedupeKey = `created:${orderId}`;
      if (dedupeKey === lastNotifiedRef.current) return;
      lastNotifiedRef.current = dedupeKey;

      const msg =
        data?.message ||
        `New rental booking #${orderId}`.trim();

      toast.info(msg, { autoClose: 8000 });
      showBrowserNotification(data?.title || "New rental booking", msg);
      playNotificationSound();

      try {
        dispatch(RentalApi.util.invalidateTags(["RentalBookings", "RentalBooking"]));
      } catch {
        // ignore
      }
    },
    [storeId, isAdmin, dispatch]
  );

  // Polling fallback: detect newly appeared booking ids
  React.useEffect(() => {
    if (!enabled || !storeId) return;
    const rows: any[] = Array.isArray(bookingsData?.data) ? bookingsData.data : [];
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
      notifyCreated({
        orderId: id,
        storeId,
        deliveryType: "rental",
        rentalStatus: row?.rentalStatus,
        grandtotal: row?.rentalTotalAmount ?? row?.grandtotal,
        message: `New rental booking #${id}`,
        title: "New rental booking",
      });
    }
  }, [bookingsData, enabled, storeId, notifyCreated]);

  // WebSocket (instant path)
  React.useEffect(() => {
    if (!enabled) return;

    const socket = io(wsUrl(), {
      transports: ["websocket", "polling"],
      reconnection: true,
    });
    socketRef.current = socket;

    const subscribe = () => {
      const payload = {
        storeId: storeId ? Number(storeId) : undefined,
        role: isAdmin ? "admin" : undefined,
      };
      console.log("[RentalNotify] WS connect/subscribe", {
        url: wsUrl(),
        ...payload,
      });
      socket.emit("rental-subscribe", payload);
    };

    socket.on("connect", subscribe);

    const onCreated = (data: any) => notifyCreated(data);
    const onUpdated = (data: any) => {
      const eventStoreId = data?.storeId != null ? String(data.storeId) : "";
      if (storeId && eventStoreId && !sameStore(storeId, eventStoreId) && !isAdmin) {
        return;
      }
      const orderId = data?.orderId ?? "";
      const msg = data?.message || `Rental booking #${orderId} updated`;
      toast.success(msg, { autoClose: 5000 });
      showBrowserNotification(data?.title || "Rental booking update", msg);
      try {
        dispatch(RentalApi.util.invalidateTags(["RentalBookings", "RentalBooking"]));
      } catch {
        // ignore
      }
    };
    const onNewOrder = (data: any) => {
      if (String(data?.deliveryType || "").toLowerCase() === "rental") {
        onCreated(data);
      }
    };

    socket.on("rental-booking-created", onCreated);
    socket.on("rental-booking-updated", onUpdated);
    socket.on("new-order", onNewOrder);

    return () => {
      socket.off("connect", subscribe);
      socket.off("rental-booking-created", onCreated);
      socket.off("rental-booking-updated", onUpdated);
      socket.off("new-order", onNewOrder);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [storeId, isAdmin, enabled, dispatch, notifyCreated]);
}
