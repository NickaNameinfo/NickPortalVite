import React from "react";
import { io, Socket } from "socket.io-client";
import { toast } from "react-toastify";
import { getCookie } from "../JsFiles/CommonFunction.mjs";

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

export function useOneDayNotifications(opts: Options) {
  const { storeId, employeeId, isAdmin, enabled = true } = opts;
  const socketRef = React.useRef<Socket | null>(null);

  React.useEffect(() => {
    if (!enabled) return;

    const socket = io(wsUrl(), {
      transports: ["websocket", "polling"],
      reconnection: true,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("one-day-subscribe", {
        storeId: storeId ? Number(storeId) : undefined,
        employeeId: employeeId ?? undefined,
        role: isAdmin ? "admin" : undefined,
      });
    });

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

    socket.on("one-day-order-assigned", onAssigned);
    socket.on("one-day-out-for-delivery", onOutForDelivery);

    return () => {
      socket.off("one-day-order-assigned", onAssigned);
      socket.off("one-day-out-for-delivery", onOutForDelivery);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [storeId, employeeId, isAdmin, enabled]);
}
