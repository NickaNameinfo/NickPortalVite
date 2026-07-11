import React from "react";
import { Button, Chip, Spinner, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Textarea, useDisclosure } from "@nextui-org/react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  useLazyShiprocketTrackAwbQuery,
  useConfirmRentalHandoverMutation,
  useCancelCustomerOrderMutation,
  useRequestOrderRefundMutation,
} from "../../views/pages/Store/Service.mjs";
import { getResolvedUserId } from "../../utils/authHelper.mjs";
import { useAppDispatch } from "../Common/hooks";
import { onUpdateProductDetailsModal } from "../Common/globalSlice";
import {
  formatRentalStatus,
  rentalStatusColor,
} from "../../views/pages/Rental/components/rentalStatus";
import {
  formatAppDate,
  formatAppDateTime,
  formatAppTime,
  parseApiDate,
} from "../../utils/dateTime.mjs";
import { OrderInvoiceActions } from "../OrderInvoiceActions";

function isOneDayOrder(row: any) {
  return String(row?.deliveryType || "").toLowerCase() === "one_day";
}

function isRentalOrder(row: any) {
  return String(row?.deliveryType || "").toLowerCase() === "rental";
}

function salvageTruncatedAddress(raw: string): Record<string, string> | null {
  if (!raw || !raw.startsWith("{")) return null;
  const pick = (key: string) => raw.match(new RegExp(`"${key}":"([^"]*)"`))?.[1];
  const fullname = pick("fullname");
  const phone = pick("phone");
  const city = pick("city");
  const pincode = pick("pincode");
  const shipping = pick("shipping");
  if (!fullname && !shipping && !city) return null;
  return {
    ...(fullname ? { fullname } : {}),
    ...(phone ? { phone } : {}),
    ...(shipping ? { shipping } : {}),
    ...(city ? { city } : {}),
    ...(pincode ? { pincode } : {}),
  };
}

function parseDeliveryAddress(row: any) {
  if (row?.parsedDeliveryAddress && typeof row.parsedDeliveryAddress === "object") {
    const p = row.parsedDeliveryAddress;
    if (p.shipping && String(p.shipping).startsWith("{")) {
      return salvageTruncatedAddress(String(p.shipping)) || p;
    }
    return p;
  }
  try {
    const raw = row?.deliveryAddress;
    if (raw && typeof raw === "object") return raw;
    if (!raw) return null;
    return JSON.parse(String(raw));
  } catch {
    return salvageTruncatedAddress(String(row?.deliveryAddress || ""));
  }
}

function formatAddressLines(addr: Record<string, string> | null): string[] {
  if (!addr) return ["Address not available"];
  if (addr.shipping === "Current GPS location") {
    const lat = addr.latitude ?? addr.lat;
    const lng = addr.longitude ?? addr.lng;
    const lines = ["Delivery: Current GPS location"];
    if (lat && lng) lines.push(`Coordinates: ${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`);
    if (addr.fullname) lines.unshift(addr.fullname);
    if (addr.phone) lines.push(`Phone: ${addr.phone}`);
    return lines;
  }
  const lines = [
    addr.fullname,
    addr.phone ? `Phone: ${addr.phone}` : null,
    addr.shipping,
    addr.area,
    addr.city,
    addr.district || addr.discrict,
    addr.states,
    addr.pincode ? `PIN ${addr.pincode}` : null,
  ].filter(Boolean) as string[];
  return lines.length ? lines : ["Address not available"];
}

function formatOneDayStatus(status: string) {
  if (!status) return "placed";
  return String(status).replace(/_/g, " ");
}

function formatDeliverySummary(data: any, oneDay: boolean) {
  const advance = Number(data?.orderAdvanceAmount || 0);
  const balance = Number(data?.orderBalanceAmount || 0);
  const paymentParts =
    advance > 0
      ? [`${data?.orderAdvancePercent || 39}% paid`, balance > 0 ? `₹${balance.toLocaleString()} on delivery` : null]
      : oneDay
        ? ["COD"]
        : [data?.paymentmethod === "3" ? "COD" : "Online / Store"];

  if (oneDay) {
    const parts = [
      "1-Day",
      data?.distanceKm != null ? `${Number(data.distanceKm).toFixed(1)} km` : null,
      data?.deliveryCharge != null
        ? `₹${Number(data.deliveryCharge).toLocaleString()} delivery`
        : null,
      formatOneDayStatus(data?.oneDayStatus),
      ...paymentParts,
    ].filter(Boolean);
    return parts.join(" · ");
  }
  const partner = String(data?.deliveryPartner || "").toLowerCase();
  if (partner === "shiprocket") {
    return data?.shiprocketAwb
      ? `Shiprocket · ${data.shiprocketAwb}`
      : "Shiprocket · AWB pending";
  }
  return "Standard · Store delivery";
}

function formatDeliveryDate(data: any, oneDay: boolean) {
  if (oneDay) {
    const promised = parseApiDate(data?.promisedDeliveryAt);
    if (promised) {
      return { date: formatAppDate(promised), highlight: "Today" };
    }
    return { date: "Same day", highlight: null };
  }
  const d = parseApiDate(data?.deliverydate || data?.cutomerDeliveryDate || "");
  if (d) {
    return { date: formatAppDate(d), highlight: null };
  }
  return { date: "—", highlight: null };
}

function getProductSubtotal(data: any) {
  const grand = Number(data?.grandtotal || 0);
  const delivery = Number(data?.deliveryCharge || 0);
  if (isOneDayOrder(data) && delivery > 0) return grand - delivery;
  return grand;
}

const ONE_DAY_STATUS_COLOR: Record<
  string,
  "default" | "primary" | "success" | "warning" | "danger"
> = {
  placed: "default",
  assigned: "primary",
  picked_up: "warning",
  out_for_delivery: "warning",
  delivered: "success",
  cancelled: "danger",
};

function canCancelOrder(data: any, oneDay: boolean) {
  if (oneDay) {
    return ["placed", "assigned"].includes(String(data?.oneDayStatus || "placed").toLowerCase());
  }
  return ["processing", "pending", "confirmed"].includes(
    String(data?.status || "processing").toLowerCase()
  );
}

function canRequestOrderRefund(data: any, oneDay: boolean) {
  const refundStatus = String(data?.refundStatus || "none").toLowerCase();
  if (!["none", "rejected"].includes(refundStatus)) return false;
  const hasAdvance = Number(data?.orderAdvanceAmount || 0) > 0;
  const cancelled = oneDay
    ? String(data?.oneDayStatus || "").toLowerCase() === "cancelled"
    : String(data?.status || "").toLowerCase() === "cancelled";
  const delivered = oneDay
    ? String(data?.oneDayStatus || "").toLowerCase() === "delivered"
    : String(data?.status || "").toLowerCase() === "delivered";
  return (cancelled && hasAdvance) || delivered;
}

type OrderRowProps = {
  data: any;
  variant: "oneday" | "standard";
  onOrdersChanged?: () => void;
};

function OrderRow({ data, variant, onOrdersChanged }: OrderRowProps) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [expanded, setExpanded] = React.useState(false);
  const [trackAwb, { isFetching: isTracking }] = useLazyShiprocketTrackAwbQuery();
  const cancelModal = useDisclosure();
  const refundModal = useDisclosure();
  const [cancelReason, setCancelReason] = React.useState("");
  const [refundReason, setRefundReason] = React.useState("");
  const [cancelOrder, { isLoading: cancelling }] = useCancelCustomerOrderMutation();
  const [requestRefund, { isLoading: requestingRefund }] = useRequestOrderRefundMutation();

  const oneDay = variant === "oneday";
  const product = data?.products?.[0];
  const addr = parseDeliveryAddress(data);
  const addressLines = formatAddressLines(addr);
  const deliverySummary = formatDeliverySummary(data, oneDay);
  const { date: delDate, highlight } = formatDeliveryDate(data, oneDay);
  const statusLabel = oneDay
    ? formatOneDayStatus(data?.oneDayStatus)
    : data?.status || "processing";
  const subtotal = getProductSubtotal(data);
  const deliveryCharge = Number(data?.deliveryCharge || 0);
  const grandTotal = Number(data?.grandtotal || 0);
  const advanceAmount = Number(data?.orderAdvanceAmount || 0);
  const balanceAmount = Number(data?.orderBalanceAmount || 0);
  const refundStatus = String(data?.refundStatus || "none").toLowerCase();
  const canCancel = canCancelOrder(data, oneDay);
  const canRequestRefund = canRequestOrderRefund(data, oneDay);

  const handleCancel = async () => {
    try {
      await cancelOrder({
        orderId: data.id,
        reason: cancelReason.trim() || undefined,
      }).unwrap();
      cancelModal.onClose();
      setCancelReason("");
      toast.success("Order cancelled");
      onOrdersChanged?.();
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not cancel order");
    }
  };

  const handleRefundRequest = async () => {
    try {
      await requestRefund({
        orderId: data.id,
        reason: refundReason.trim() || undefined,
      }).unwrap();
      refundModal.onClose();
      setRefundReason("");
      toast.success("Refund request sent to store");
      onOrdersChanged?.();
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not submit refund request");
    }
  };

  const accentBorder = oneDay ? "border-emerald-200" : "border-slate-200";
  const accentBg = oneDay ? "bg-emerald-50/60" : "bg-slate-50/80";
  const deliveryText = oneDay ? "text-emerald-800" : "text-slate-600";
  const expandBg = oneDay ? "bg-emerald-50/40" : "bg-slate-50/50";

  return (
    <div
      className={`rounded-xl border ${accentBorder} bg-white shadow-sm overflow-hidden mb-3`}
    >
      <div className={`px-3 py-3 sm:px-4 ${expanded ? accentBg : ""}`}>
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`shrink-0 mt-1 w-7 h-7 rounded-lg border ${accentBorder} bg-white text-slate-600 hover:bg-slate-50 flex items-center justify-center transition-transform ${expanded ? "rotate-180" : ""}`}
            aria-label={expanded ? "Collapse order details" : "Expand order details"}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          <img
            alt=""
            src={product?.photo}
            className="w-11 h-11 rounded-lg object-cover border border-slate-100 shrink-0"
          />

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 text-sm sm:text-base truncate">
                  Order #{data.id}
                  {product?.name ? ` · ${product.name}` : ""}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Qty {data?.qty ?? "—"} ·{" "}
                  <span className="font-semibold text-slate-800">
                    ₹{grandTotal.toLocaleString("en-IN")}
                  </span>
                </p>
              </div>
              <Chip
                size="sm"
                variant="flat"
                color={
                  oneDay
                    ? ONE_DAY_STATUS_COLOR[data?.oneDayStatus] || "success"
                    : "default"
                }
                className="capitalize text-[10px] h-6 shrink-0"
              >
                {statusLabel}
              </Chip>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className={`font-medium ${deliveryText}`}>{deliverySummary}</span>
              <span className="text-slate-400">|</span>
              <span className="text-slate-600">
                {delDate}
                {highlight ? (
                  <span className="text-emerald-600 font-medium ml-1">{highlight}</span>
                ) : null}
              </span>
            </div>

            {oneDay &&
              data.oneDayStatus === "out_for_delivery" &&
              data.activeDeliveryOtp?.otp && (
                <div className="mt-2 rounded-lg border-2 border-amber-300 bg-amber-50 px-3 py-2">
                  <p className="text-xs font-semibold text-amber-900 m-0">
                    Delivery OTP — share with your rider
                  </p>
                  <p className="text-2xl font-bold tracking-[0.25em] text-amber-950 m-0 mt-1">
                    {data.activeDeliveryOtp.otp}
                  </p>
                  <p className="text-xs text-amber-700 m-0 mt-1">
                    Valid until{" "}
                    {formatAppTime(data.activeDeliveryOtp.expiresAt)}
                  </p>
                </div>
              )}
          </div>

          <div className="flex flex-col sm:flex-row gap-1 shrink-0">
            <OrderInvoiceActions order={data} size="sm" variant="bordered" />
            <Button
              size="sm"
              variant="bordered"
              color="warning"
              className="min-w-0 h-7 text-xs"
              onPress={() => {
                if (product?.id) {
                  dispatch(
                    onUpdateProductDetailsModal({
                      isOpen: true,
                      item: product,
                    })
                  );
                  return;
                }
                setExpanded(true);
              }}
            >
              View
            </Button>
            {oneDay && (
              <Button
                size="sm"
                variant="flat"
                color="success"
                className="min-w-0 h-7 text-xs"
                onPress={() => navigate(`/Orders/${data.id}/track`)}
              >
                Track
              </Button>
            )}
            {canCancel && (
              <Button
                size="sm"
                variant="flat"
                color="danger"
                className="min-w-0 h-7 text-xs"
                onPress={cancelModal.onOpen}
              >
                Cancel
              </Button>
            )}
            {canRequestRefund && (
              <Button
                size="sm"
                variant="flat"
                color="warning"
                className="min-w-0 h-7 text-xs"
                onPress={refundModal.onOpen}
              >
                Refund
              </Button>
            )}
            {!oneDay &&
              String(data?.deliveryPartner || "").toLowerCase() === "shiprocket" &&
              data?.shiprocketAwb && (
                <Button
                  size="sm"
                  variant="flat"
                  color="secondary"
                  className="min-w-0 h-7 text-xs"
                  isDisabled={isTracking}
                  onPress={async () => {
                    try {
                      const out = await trackAwb(String(data.shiprocketAwb)).unwrap();
                      const sr = out?.data ?? out;
                      const track =
                        sr?.tracking_data?.track_status ||
                        sr?.tracking_data?.shipment_track?.[0]?.current_status ||
                        "";
                      const url =
                        sr?.tracking_data?.track_url ||
                        sr?.tracking_data?.shipment_track?.[0]?.tracking_url ||
                        data?.shiprocketTrackingUrl ||
                        "";
                      alert(
                        `AWB: ${data.shiprocketAwb}\n${track ? `Status: ${track}\n` : ""}${url ? `Track: ${url}` : ""}`.trim()
                      );
                    } catch {
                      alert("Tracking not available right now");
                    }
                  }}
                >
                  AWB
                </Button>
              )}
          </div>
        </div>
      </div>

      {expanded && (
        <div className={`border-t ${accentBorder} px-4 py-4 ${expandBg}`}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg bg-white border border-slate-100 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Delivery address
              </p>
              <div className="text-sm text-slate-700 space-y-0.5">
                {addressLines.map((line, i) => (
                  <p key={i} className="m-0 leading-relaxed">
                    {line}
                  </p>
                ))}
              </div>
            </div>

            <div className="rounded-lg bg-white border border-slate-100 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Price details
              </p>
              <div className="text-sm space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>Item total ({data?.qty ?? 1} item)</span>
                  <span>₹{subtotal.toLocaleString("en-IN")}</span>
                </div>
                {oneDay && deliveryCharge > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>1-Day delivery</span>
                    <span>₹{deliveryCharge.toLocaleString("en-IN")}</span>
                  </div>
                )}
                {!oneDay && deliveryCharge > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery</span>
                    <span>₹{deliveryCharge.toLocaleString("en-IN")}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-slate-900 border-t border-slate-100 pt-2 mt-2">
                  <span>Grand total</span>
                  <span>₹{grandTotal.toLocaleString("en-IN")}</span>
                </div>
                {advanceAmount > 0 && (
                  <>
                    <div className="flex justify-between text-emerald-700 text-xs">
                      <span>Advance paid ({data?.orderAdvancePercent || 39}%)</span>
                      <span>₹{advanceAmount.toLocaleString("en-IN")}</span>
                    </div>
                    {balanceAmount > 0 && (
                      <div className="flex justify-between text-slate-600 text-xs">
                        <span>Balance on delivery</span>
                        <span>₹{balanceAmount.toLocaleString("en-IN")}</span>
                      </div>
                    )}
                  </>
                )}
                <p className="text-xs text-slate-500 pt-1 m-0">
                  Payment:{" "}
                  {advanceAmount > 0
                    ? `${data?.orderAdvancePercent || 39}% online + balance on delivery`
                    : oneDay
                      ? "Cash on delivery (COD)"
                      : data?.paymentmethod === "3"
                        ? "COD"
                        : "Online / Store"}
                </p>
                {refundStatus !== "none" && (
                  <p className="text-xs text-amber-700 m-0 pt-1">
                    Refund: <span className="capitalize font-medium">{refundStatus}</span>
                    {data?.refundNote ? ` — ${data.refundNote}` : ""}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-lg bg-white border border-slate-100 p-3 md:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Order info
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div>
                  <p className="text-xs text-slate-400 m-0">Order ID</p>
                  <p className="font-medium text-slate-800 m-0">#{data.id}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 m-0">Type</p>
                  <p className={`font-medium m-0 ${oneDay ? "text-emerald-700" : "text-slate-700"}`}>
                    {oneDay ? "One-day delivery" : "Standard delivery"}
                  </p>
                </div>
                {oneDay && data?.distanceKm != null && (
                  <div>
                    <p className="text-xs text-slate-400 m-0">Distance</p>
                    <p className="font-medium text-slate-800 m-0">
                      {Number(data.distanceKm).toFixed(1)} km
                    </p>
                  </div>
                )}
                {data?.createdAt && (
                  <div>
                    <p className="text-xs text-slate-400 m-0">Placed on</p>
                    <p className="font-medium text-slate-800 m-0">
                      {formatAppDate(data.createdAt)}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="mt-3 text-xs text-slate-500 hover:text-slate-700 underline"
          >
            Collapse details
          </button>
        </div>
      )}

      <Modal isOpen={cancelModal.isOpen} onClose={cancelModal.onClose}>
        <ModalContent>
          <ModalHeader>Cancel order #{data.id}</ModalHeader>
          <ModalBody>
            <Textarea
              label="Reason (optional)"
              placeholder="Why are you cancelling?"
              minRows={3}
              value={cancelReason}
              onValueChange={setCancelReason}
            />
            {advanceAmount > 0 && (
              <p className="text-xs text-slate-500 m-0">
                Your {data?.orderAdvancePercent || 39}% advance refund will be sent to the store for review.
              </p>
            )}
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
          <ModalHeader>Request refund — Order #{data.id}</ModalHeader>
          <ModalBody>
            <p className="text-sm text-slate-600 m-0">
              Your request will appear in the store&apos;s payment history for review.
            </p>
            <Textarea
              label="Reason for refund"
              placeholder="Optional details"
              minRows={3}
              value={refundReason}
              onValueChange={setRefundReason}
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={refundModal.onClose}>
              Close
            </Button>
            <Button color="warning" onPress={handleRefundRequest} isLoading={requestingRefund}>
              Submit request
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}

function RentalOrderRow({ data }: { data: any }) {
  const navigate = useNavigate();
  const userId = getResolvedUserId();
  const [confirmHandover, { isLoading: confirmingHandover }] = useConfirmRentalHandoverMutation();
  const total = Number(data?.rentalTotalAmount ?? data?.grandtotal ?? 0);
  const advance = Number(data?.rentalAdvanceAmount ?? 0);
  const balance = Number(data?.rentalBalanceAmount ?? 0);
  const status = String(data?.rentalStatus || "");
  const needsHandoverConfirm = status === "handover_pending";

  const onConfirmHandover = async () => {
    if (!userId) {
      toast.error("Please log in again");
      return;
    }
    try {
      await confirmHandover({ orderId: data.id, custId: Number(userId) }).unwrap();
      toast.success("Receipt confirmed — your rental is now active");
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not confirm receipt");
    }
  };

  return (
    <div className="rounded-xl border border-violet-200 bg-white shadow-sm overflow-hidden mb-3">
      <div className="px-3 py-3 sm:px-4">
        {needsHandoverConfirm && (
          <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
            <p className="text-xs font-semibold text-amber-950 m-0">
              Confirm you received the rented item
            </p>
            <p className="text-[11px] text-amber-900 m-0 mt-1 leading-relaxed">
              The store handed over your rental. Confirm receipt here to activate the booking.
            </p>
          </div>
        )}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-slate-900 text-sm sm:text-base m-0">
                Rental #{data.id}
              </p>
              <Chip
                size="sm"
                variant="flat"
                color={rentalStatusColor(data?.rentalStatus)}
                className="capitalize text-[10px] h-6"
              >
                {formatRentalStatus(data?.rentalStatus)}
              </Chip>
            </div>
            <p className="text-xs text-slate-500 mt-1 m-0">
              {formatAppDateTime(data?.rentalStartAt)}{" "}
              →{" "}
              {formatAppDateTime(data?.rentalEndAt)}
            </p>
            <p className="text-sm font-semibold text-violet-800 mt-1 m-0">
              ₹{total.toLocaleString("en-IN")} total
              {advance > 0 ? ` · ₹${advance.toLocaleString("en-IN")} advance paid` : ""}
              {balance > 0 ? ` · ₹${balance.toLocaleString("en-IN")} at pickup` : ""}
            </p>
          </div>
          <div className="flex flex-col gap-2 shrink-0">
            <OrderInvoiceActions order={data} size="sm" variant="bordered" />
            {needsHandoverConfirm && (
              <Button
                size="sm"
                color="success"
                isLoading={confirmingHandover}
                onPress={onConfirmHandover}
              >
                Confirm receipt
              </Button>
            )}
            <Button
              size="sm"
              variant="flat"
              color="secondary"
              className="shrink-0"
              onPress={() => navigate(`/Rentals/${data.id}`)}
            >
              Track rental
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

type OrdersSectionProps = {
  title: string;
  orders: any[];
  variant: "oneday" | "standard";
  emptyMessage: string;
  emptyHint?: string;
  onOrdersChanged?: () => void;
};

function OrdersSection({
  title,
  orders,
  variant,
  emptyMessage,
  emptyHint,
  onOrdersChanged,
}: OrdersSectionProps) {
  const isOneDay = variant === "oneday";
  const headerClass = isOneDay
    ? "text-emerald-800 border-emerald-200 bg-emerald-50"
    : "text-slate-800 border-slate-200 bg-slate-50";

  return (
    <section className="mb-8">
      <div
        className={`flex items-center justify-between rounded-t-xl border border-b-0 px-4 py-3 ${headerClass}`}
      >
        <h2 className="text-base sm:text-lg font-semibold m-0">{title}</h2>
        <span
          className={`text-xs font-medium px-2.5 py-1 rounded-full ${
            isOneDay ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"
          }`}
        >
          {orders.length} order{orders.length === 1 ? "" : "s"}
        </span>
      </div>

      <div
        className={`rounded-b-xl border border-t-0 p-3 sm:p-4 ${
          isOneDay ? "border-emerald-200 bg-white" : "border-slate-200 bg-white"
        }`}
      >
        {orders.length === 0 ? (
          <div
            className={`text-center py-8 px-4 rounded-lg border border-dashed ${
              isOneDay ? "border-emerald-200 text-emerald-900/70" : "border-slate-200 text-slate-500"
            }`}
          >
            <p className="text-sm font-medium mb-1">{emptyMessage}</p>
            {emptyHint ? <p className="text-xs m-0">{emptyHint}</p> : null}
          </div>
        ) : (
          orders.map((o) => (
            <OrderRow
              key={o.id}
              data={o}
              variant={variant}
              onOrdersChanged={onOrdersChanged}
            />
          ))
        )}
      </div>
    </section>
  );
}

type OrdersTableProps = {
  orders: any[];
  rentals?: any[];
  isLoading?: boolean;
  isLoadingRentals?: boolean;
  onOrdersChanged?: () => void;
};

export function OrdersTable({
  orders,
  rentals = [],
  isLoading = false,
  isLoadingRentals = false,
  onOrdersChanged,
}: OrdersTableProps) {
  const oneDayOrders = React.useMemo(
    () => orders.filter(isOneDayOrder),
    [orders]
  );
  const standardOrders = React.useMemo(
    () => orders.filter((o) => !isOneDayOrder(o) && !isRentalOrder(o)),
    [orders]
  );

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  return (
    <div>
      <section id="rentals" className="mb-8 scroll-mt-24">
        <div className="flex items-center justify-between rounded-t-xl border border-b-0 px-4 py-3 text-violet-900 border-violet-200 bg-violet-50">
          <h2 className="text-base sm:text-lg font-semibold m-0">Rental bookings</h2>
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-violet-100 text-violet-800">
            {rentals.length} booking{rentals.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="rounded-b-xl border border-t-0 border-violet-200 bg-white p-3 sm:p-4">
          {isLoadingRentals ? (
            <div className="flex justify-center py-10">
              <Spinner color="secondary" />
            </div>
          ) : rentals.length === 0 ? (
            <div className="text-center py-8 px-4 rounded-lg border border-dashed border-violet-200 text-violet-900/70">
              <p className="text-sm font-medium mb-1 m-0">No rental bookings yet</p>
              <p className="text-xs m-0">
                Browse rental stores and book items by the hour or day.
              </p>
            </div>
          ) : (
            rentals.map((row) => <RentalOrderRow key={row.id} data={row} />)
          )}
        </div>
      </section>

      <OrdersSection
        title="One-day delivery"
        orders={oneDayOrders}
        variant="oneday"
        emptyMessage="No one-day orders yet"
        emptyHint="Use the 1-Day filter on a store, set GPS location, and checkout with one-day delivery."
        onOrdersChanged={onOrdersChanged}
      />
      <OrdersSection
        title="Standard orders"
        orders={standardOrders}
        variant="standard"
        emptyMessage="No standard orders yet"
        emptyHint="Orders from regular store checkout appear here."
        onOrdersChanged={onOrdersChanged}
      />
    </div>
  );
}

export default OrdersTable;
