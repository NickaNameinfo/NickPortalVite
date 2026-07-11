import React from "react";
import { Link, useParams } from "react-router-dom";
import {
  Button,
  Chip,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Spinner,
  Textarea,
  useDisclosure,
} from "@nextui-org/react";
import { toast } from "react-toastify";
import {
  useTrackOneDayOrderQuery,
  useCancelOneDayOrderMutation,
  useRequestOneDayRefundMutation,
} from "../Store/Service.mjs";
import {
  formatAppDateTime,
  formatAppTime,
} from "../../../utils/dateTime.mjs";
import { OrderInvoiceActions } from "../../../Components/OrderInvoiceActions";

const STATUS_COLORS: Record<string, "default" | "primary" | "success" | "warning" | "danger"> = {
  placed: "warning",
  assigned: "primary",
  picked_up: "primary",
  out_for_delivery: "primary",
  delivered: "success",
  failed: "danger",
  cancelled: "danger",
};

const REFUND_COLORS: Record<string, "default" | "primary" | "success" | "warning" | "danger"> = {
  none: "default",
  requested: "warning",
  processing: "primary",
  refunded: "success",
  rejected: "danger",
};

const PIPELINE = ["placed", "assigned", "picked_up", "out_for_delivery", "delivered"];

function formatAddressLines(addr: any): string[] {
  if (!addr) return ["—"];
  if (addr.shipping === "Current GPS location") {
    const lines = ["GPS delivery"];
    if (addr.latitude && addr.longitude) {
      lines.push(`${Number(addr.latitude).toFixed(5)}, ${Number(addr.longitude).toFixed(5)}`);
    }
    if (addr.fullname) lines.unshift(addr.fullname);
    if (addr.phone) lines.push(`Phone: ${addr.phone}`);
    return lines;
  }
  return [
    addr.fullname,
    addr.phone ? `Phone: ${addr.phone}` : null,
    addr.shipping,
    addr.area,
    addr.city,
    addr.pincode ? `PIN ${addr.pincode}` : null,
  ].filter(Boolean) as string[];
}

function formatStatusLabel(status: string) {
  return String(status || "placed").replace(/_/g, " ");
}

function OneDayOrderTrack() {
  const { orderId } = useParams();
  const cancelModal = useDisclosure();
  const refundModal = useDisclosure();
  const [cancelReason, setCancelReason] = React.useState("");
  const [refundReason, setRefundReason] = React.useState("");

  const { data, isLoading, isError, refetch } = useTrackOneDayOrderQuery(orderId, {
    skip: !orderId,
    pollingInterval: 10000,
  });
  const [cancelOrder, { isLoading: cancelling }] = useCancelOneDayOrderMutation();
  const [requestRefund, { isLoading: requestingRefund }] = useRequestOneDayRefundMutation();

  const handleCancel = async () => {
    if (!orderId) return;
    try {
      await cancelOrder({ orderId, reason: cancelReason.trim() || undefined }).unwrap();
      cancelModal.onClose();
      setCancelReason("");
      toast.success("Order cancelled");
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not cancel order");
    }
  };

  const handleRefundRequest = async () => {
    if (!orderId) return;
    try {
      await requestRefund({ orderId, reason: refundReason.trim() || undefined }).unwrap();
      refundModal.onClose();
      setRefundReason("");
      toast.success("Refund request sent to store");
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not submit refund request");
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" color="success" />
      </div>
    );
  }

  const track = data?.data;
  const order = track?.order;
  const events = track?.events || [];
  const currentStatus = order?.oneDayStatus || "placed";
  const currentIdx = PIPELINE.indexOf(currentStatus);
  const addressLines = formatAddressLines(track?.parsedAddress);
  const itemTotal = Number(track?.itemTotal ?? order?.grandtotal ?? 0);
  const deliveryCharge = Number(order?.deliveryCharge ?? 0);
  const grandTotal = Number(order?.grandtotal ?? 0);
  const refundStatus = String(track?.refundStatus || order?.refundStatus || "none").toLowerCase();
  const hasAdvance = Number(order?.orderAdvanceAmount ?? 0) > 0;
  const canCancel = ["placed", "assigned"].includes(currentStatus);
  const canRequestRefund =
    ["none", "rejected"].includes(refundStatus) &&
    ((currentStatus === "cancelled" && hasAdvance) || currentStatus === "delivered");

  if (isError || !order) {
    return (
      <div className="p-8 text-center max-w-lg mx-auto">
        <p className="text-slate-600 mb-4">Could not load order tracking.</p>
        <Button as={Link} to="/Orders" variant="flat" color="primary">
          Back to orders
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-120px)] bg-gradient-to-b from-slate-50 to-white">
      <div className="p-4 sm:p-6 max-w-2xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <Link to="/Orders" className="text-sm text-primary hover:underline">
              ← Back to orders
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 mt-1 m-0">
              Order #{orderId} — Track
            </h1>
            {track?.product?.name && (
              <p className="text-sm text-slate-500 m-0 mt-1">{track.product.name}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <OrderInvoiceActions
              order={{
                ...order,
                deliveryType: "one_day",
                product: track?.product,
                products: track?.product ? [track.product] : order.products,
              }}
              size="sm"
              variant="bordered"
            />
            <Button size="sm" variant="flat" color="primary" onPress={() => refetch()}>
              Refresh
            </Button>
          </div>
        </div>

        {currentStatus === "cancelled" && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 mb-4 text-center">
            <p className="text-red-800 font-semibold m-0">This order was cancelled</p>
            {refundStatus === "requested" && (
              <p className="text-xs text-red-700 m-0 mt-1">
                Refund request sent to the store for your advance payment.
              </p>
            )}
          </div>
        )}

        <div className="rounded-xl border border-emerald-200 bg-white shadow-sm p-4 mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <span className="text-sm font-medium text-slate-600">Status</span>
            <Chip
              size="sm"
              color={STATUS_COLORS[currentStatus] || "default"}
              className="capitalize"
            >
              {formatStatusLabel(currentStatus)}
            </Chip>
          </div>

          {currentStatus !== "cancelled" && (
            <div className="flex items-center justify-between gap-1 mb-4 overflow-x-auto pb-1">
              {PIPELINE.map((step, idx) => {
                const done = currentIdx >= 0 && idx <= currentIdx;
                const active = step === currentStatus;
                return (
                  <div key={step} className="flex-1 min-w-[52px] text-center">
                    <div
                      className={`mx-auto w-3 h-3 rounded-full mb-1 ${
                        done ? "bg-emerald-500" : "bg-slate-200"
                      } ${active ? "ring-2 ring-emerald-300 ring-offset-1" : ""}`}
                    />
                    <p
                      className={`text-[10px] leading-tight capitalize m-0 ${
                        done ? "text-emerald-800 font-medium" : "text-slate-400"
                      }`}
                    >
                      {formatStatusLabel(step)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500 m-0">Distance</p>
              <p className="font-semibold text-slate-900 m-0">
                {order.distanceKm != null ? `${Number(order.distanceKm).toFixed(2)} km` : "—"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500 m-0">Delivery charge</p>
              <p className="font-semibold text-slate-900 m-0">
                ₹{deliveryCharge.toLocaleString("en-IN")}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500 m-0">ETA</p>
              <p className="font-semibold text-slate-900 m-0">
                {track?.etaMinutes ? `~${track.etaMinutes} min` : "—"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500 m-0">Promised</p>
              <p className="font-semibold text-emerald-800 m-0 text-xs sm:text-sm">
                {order.promisedDeliveryAt
                  ? formatAppDateTime(order.promisedDeliveryAt)
                  : "—"}
              </p>
            </div>
          </div>

          {order.assignedEmployee && currentStatus !== "cancelled" && (
            <div className="mt-3 rounded-lg border border-emerald-100 bg-emerald-50/50 p-3 text-sm">
              <span className="font-medium text-emerald-900">Rider: </span>
              {order.assignedEmployee.name}
              {order.assignedEmployee.phone ? ` · ${order.assignedEmployee.phone}` : ""}
            </div>
          )}
        </div>

        {(canCancel || canRequestRefund || refundStatus !== "none") && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm mb-4 flex flex-col gap-3">
            <p className="text-sm font-semibold text-slate-900 m-0">Order actions</p>
            {refundStatus !== "none" && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-slate-600">Refund:</span>
                <Chip size="sm" color={REFUND_COLORS[refundStatus] || "default"} variant="flat" className="capitalize">
                  {refundStatus}
                </Chip>
                {track?.refundNote && (
                  <p className="text-xs text-slate-500 m-0 w-full">{track.refundNote}</p>
                )}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {canCancel && (
                <Button color="danger" variant="flat" size="sm" onPress={cancelModal.onOpen}>
                  Cancel order
                </Button>
              )}
              {canRequestRefund && (
                <Button color="warning" variant="flat" size="sm" onPress={refundModal.onOpen}>
                  Request refund
                </Button>
              )}
            </div>
            {canCancel && (
              <p className="text-xs text-slate-500 m-0">
                You can cancel before the rider picks up your order.
              </p>
            )}
          </div>
        )}

        {currentStatus === "out_for_delivery" && track?.activeDeliveryOtp?.otp && (
          <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 mb-4">
            <p className="text-sm font-semibold text-amber-900 m-0">Delivery OTP</p>
            <p className="text-xs text-amber-800 m-0 mt-1">
              Share this code with your delivery rider
            </p>
            <p className="text-3xl font-bold tracking-[0.25em] text-amber-950 m-0 mt-2">
              {track.activeDeliveryOtp.otp}
            </p>
            <p className="text-xs text-amber-700 m-0 mt-2">
              Valid until{" "}
              {formatAppTime(track.activeDeliveryOtp.expiresAt)}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500 mb-2">
              Delivery address
            </p>
            {addressLines.map((line, i) => (
              <p key={i} className="text-sm text-slate-700 m-0 leading-relaxed">
                {line}
              </p>
            ))}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500 mb-2">
              Price details
            </p>
            <div className="text-sm space-y-1.5">
              <div className="flex justify-between text-slate-600">
                <span>Item total</span>
                <span>₹{itemTotal.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>1-Day delivery</span>
                <span>₹{deliveryCharge.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between font-semibold text-slate-900 border-t border-slate-100 pt-2 mt-2">
                <span>Grand total (COD)</span>
                <span>₹{grandTotal.toLocaleString("en-IN")}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-900 mb-3 m-0">Timeline</h2>
          {events.length === 0 ? (
            <p className="text-sm text-slate-500 m-0">No events yet.</p>
          ) : (
            <ul className="space-y-3 m-0 p-0 list-none">
              {events.map((ev: any) => (
                <li key={ev.id} className="flex gap-3">
                  <div className="w-0.5 bg-emerald-300 shrink-0 rounded" />
                  <div className="pb-1">
                    <p className="text-sm font-medium text-slate-900 m-0 capitalize">
                      {formatStatusLabel(ev.status)}
                    </p>
                    <p className="text-xs text-slate-500 m-0">
                      {formatAppDateTime(ev.createdAt)}
                    </p>
                    {ev.note && (
                      <p className="text-xs text-slate-600 m-0 mt-0.5">{ev.note}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {currentStatus === "delivered" && order.deliveredAt && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
            <p className="text-emerald-800 font-semibold m-0">Delivered successfully</p>
            <p className="text-sm text-emerald-700 m-0 mt-1">
              {formatAppDateTime(order.deliveredAt)}
            </p>
          </div>
        )}
      </div>

      <Modal isOpen={cancelModal.isOpen} onClose={cancelModal.onClose}>
        <ModalContent>
          <ModalHeader>Cancel order #{orderId}</ModalHeader>
          <ModalBody className="gap-3">
            <p className="text-sm text-slate-600 m-0">
              This cannot be undone. The store will be notified.
            </p>
            <Textarea
              label="Reason (optional)"
              placeholder="Why are you cancelling?"
              minRows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={cancelModal.onClose}>
              Keep order
            </Button>
            <Button color="danger" onPress={handleCancel} isLoading={cancelling}>
              Cancel order
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={refundModal.isOpen} onClose={refundModal.onClose}>
        <ModalContent>
          <ModalHeader>Request refund — Order #{orderId}</ModalHeader>
          <ModalBody className="gap-3">
            <p className="text-sm text-slate-600 m-0">
              Your request will appear in the store&apos;s Payment History. They will review and update the refund status.
            </p>
            <Textarea
              label="Reason for refund"
              placeholder="Describe the issue (damaged item, wrong product, etc.)"
              minRows={3}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={refundModal.onClose}>
              Close
            </Button>
            <Button color="primary" onPress={handleRefundRequest} isLoading={requestingRefund}>
              Submit request
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}

export default OneDayOrderTrack;
