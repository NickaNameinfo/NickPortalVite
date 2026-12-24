import React from "react";
import {
  Button,
  Chip,
  Select,
  SelectItem,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Input,
  Spinner,
} from "@nextui-org/react";
import { useNavigate } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import {
  useGetOneDayOrdersQuery,
  useGetOneDayEmployeesQuery,
  useAssignOneDayOrderMutation,
  useUpdateOneDayOrderStatusMutation,
  useSendDeliveryOtpMutation,
  useCompleteOneDayOrderMutation,
} from "./Service.mjs";
import { formatAppTime } from "../../utils/dateTime.mjs";
import { ONE_DAY_PERIOD_OPTIONS } from "./periodFilter";
import { OrderInvoiceActions } from "../../Components/OrderInvoiceActions";
import { SearchIcon } from "../../Components/Icons";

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

const FULL_WIDTH_SELECT = {
  base: "w-full max-w-none",
  trigger: "w-full min-h-10",
  mainWrapper: "w-full",
};

const FULL_WIDTH_INPUT = {
  base: "w-full max-w-none",
  inputWrapper: "w-full min-h-10",
  mainWrapper: "w-full",
};

function DateFilterField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 outline-none transition focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/20"
      />
    </label>
  );
}

function formatAddress(addr: any): string[] {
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

function OrderRow({
  order,
  onAssign,
  onAdvance,
  onDeliver,
  onSendOtp,
  sendingOtpId,
}: {
  order: any;
  onAssign: (o: any) => void;
  onAdvance: (o: any, status: string) => void;
  onDeliver: (o: any) => void;
  onSendOtp: (o: any) => void;
  sendingOtpId: number | null;
}) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = React.useState(false);
  const addr = order.parsedAddress || {};
  const addressLines = formatAddress(addr);
  const itemTotal = Number(order.itemTotal ?? order.grandtotal ?? 0);
  const deliveryCharge = Number(order.deliveryCharge ?? 0);
  const grandTotal = Number(order.grandtotal ?? 0);
  const status = order.oneDayStatus || "placed";
  const refundStatus = String(order.refundStatus || "none").toLowerCase();
  const hasRefund = refundStatus !== "none";

  return (
    <div
      className={`rounded-xl border bg-white shadow-sm mb-3 overflow-hidden ${
        refundStatus === "requested" ? "border-amber-300" : "border-emerald-200"
      }`}
    >
      <div className="px-3 sm:px-4 py-3 bg-emerald-50/40">
        <div className="flex flex-col sm:flex-row sm:items-start gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className={`shrink-0 w-7 h-7 rounded-lg border border-emerald-200 bg-white flex items-center justify-center transition-transform ${expanded ? "rotate-180" : ""}`}
              aria-label="Toggle details"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="font-semibold text-slate-900">#{order.id}</span>
                <span className="text-slate-500 text-sm truncate max-w-[140px] sm:max-w-none">
                  {order.product?.name || "Product"} · Qty {order.qty}
                </span>
                <Chip size="sm" color={STATUS_COLORS[status] || "default"} className="capitalize">
                  {status.replace(/_/g, " ")}
                </Chip>
                {hasRefund && (
                  <Chip
                    size="sm"
                    color={REFUND_COLORS[refundStatus] || "default"}
                    variant="flat"
                    className="capitalize"
                  >
                    Refund: {refundStatus.replace(/_/g, " ")}
                  </Chip>
                )}
              </div>
              <p className="text-sm text-slate-600 mt-1 m-0 break-words">
                Customer {order.custId} · {order.distanceKm != null ? `${Number(order.distanceKm).toFixed(2)} km` : "—"} ·{" "}
                <span className="font-semibold text-slate-800">₹{grandTotal.toLocaleString("en-IN")}</span>
              </p>
              <p className="text-xs text-slate-500 mt-0.5 m-0 line-clamp-2 sm:truncate sm:max-w-xl">
                {addressLines[0]}
                {addressLines[1] ? ` · ${addressLines[1]}` : ""}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 sm:gap-1 w-full sm:w-auto sm:shrink-0 pl-10 sm:pl-0">
            <OrderInvoiceActions order={order} size="sm" variant="flat" />
            {status === "placed" && (
              <Button size="sm" color="primary" className="w-full sm:w-auto" onPress={() => onAssign(order)}>
                Assign
              </Button>
            )}
            {status === "assigned" && (
              <Button size="sm" variant="flat" className="w-full sm:w-auto" onPress={() => onAdvance(order, "picked_up")}>
                Picked up
              </Button>
            )}
            {status === "picked_up" && (
              <Button size="sm" variant="flat" className="w-full sm:w-auto" onPress={() => onAdvance(order, "out_for_delivery")}>
                Out for delivery
              </Button>
            )}
            {status === "out_for_delivery" && (
              <>
                <Button
                  size="sm"
                  variant="flat"
                  color="warning"
                  className="w-full sm:w-auto"
                  isLoading={sendingOtpId === order.id}
                  onPress={() => onSendOtp(order)}
                >
                  Send OTP
                </Button>
                <Button size="sm" color="success" className="w-full sm:w-auto" onPress={() => onDeliver(order)}>
                  Deliver
                </Button>
              </>
            )}
            <Button size="sm" variant="light" className="w-full sm:w-auto col-span-2 sm:col-span-1" onPress={() => navigate(`/OneDay/Orders/${order.id}`)}>
              Track
            </Button>
          </div>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-emerald-100 px-4 py-4 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-100 p-3">
              <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Delivery address</p>
              {addressLines.map((line, i) => (
                <p key={i} className="text-sm text-slate-700 m-0 leading-relaxed">
                  {line}
                </p>
              ))}
            </div>
            <div className="rounded-lg border border-slate-100 p-3">
              <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Price details</p>
              <div className="text-sm space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>Item total</span>
                  <span>₹{itemTotal.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>1-Day delivery</span>
                  <span>₹{deliveryCharge.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900 border-t pt-2 mt-2">
                  <span>Grand total</span>
                  <span>₹{grandTotal.toLocaleString("en-IN")}</span>
                </div>
              </div>
            </div>
            <div className="md:col-span-2 rounded-lg border border-slate-100 p-3 text-sm text-slate-600">
              <span className="font-medium text-slate-800">Rider:</span>{" "}
              {order.assignedEmployee?.name || "Not assigned"}
              {order.assignedEmployee?.phone ? ` (${order.assignedEmployee.phone})` : ""}
              {order.activeDeliveryOtp && (
                <span className="ml-3 text-amber-700 text-xs">
                  OTP active until {formatAppTime(order.activeDeliveryOtp.expiresAt)}
                </span>
              )}
            </div>
            {hasRefund && (
              <div className="md:col-span-2 rounded-lg border border-amber-100 bg-amber-50/60 p-3 text-sm">
                <p className="text-xs font-semibold uppercase text-amber-800 mb-1 m-0">
                  Return / refund
                </p>
                <p className="text-amber-900 m-0 capitalize">
                  Status: <span className="font-semibold">{refundStatus.replace(/_/g, " ")}</span>
                </p>
                {order.refundNote && (
                  <p className="text-amber-800 mt-1 mb-0">Note: {order.refundNote}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const OrdersList = () => {
  const storeId = getCookie("storeId");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [periodFilter, setPeriodFilter] = React.useState("month");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const { data, refetch, isLoading } = useGetOneDayOrdersQuery(
    { storeId, status: statusFilter || undefined, period: periodFilter },
    { skip: !storeId, pollingInterval: 15000 }
  );
  const { data: empData } = useGetOneDayEmployeesQuery({ storeId }, { skip: !storeId });
  const [assignOrder] = useAssignOneDayOrderMutation();
  const [updateStatus] = useUpdateOneDayOrderStatusMutation();
  const [sendOtp, { isLoading: sendingOtp }] = useSendDeliveryOtpMutation();
  const [completeOrder, { isLoading: completing }] = useCompleteOneDayOrderMutation();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const deliverModal = useDisclosure();
  const [selectedOrder, setSelectedOrder] = React.useState<any>(null);
  const [selectedEmployee, setSelectedEmployee] = React.useState("");
  const [deliverOtp, setDeliverOtp] = React.useState("");
  const [photoUrl, setPhotoUrl] = React.useState("");
  const [sendingOtpId, setSendingOtpId] = React.useState<number | null>(null);
  const [otpMessage, setOtpMessage] = React.useState("");

  const orders = data?.data || [];
  const filteredOrders = React.useMemo(() => {
    let list = orders;
    const query = searchQuery.trim().toLowerCase();

    if (query) {
      list = list.filter((order: any) => {
        const haystack = [
          order.id,
          order.custId,
          order.product?.name,
          order.parsedAddress?.fullname,
          order.parsedAddress?.phone,
          order.oneDayStatus,
          order.refundStatus,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(query);
      });
    }

    if (startDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      list = list.filter((order: any) => {
        const created = new Date(order.createdAt);
        return !Number.isNaN(created.getTime()) && created >= start;
      });
    }

    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      list = list.filter((order: any) => {
        const created = new Date(order.createdAt);
        return !Number.isNaN(created.getTime()) && created <= end;
      });
    }

    return list;
  }, [orders, searchQuery, startDate, endDate]);

  const hasActiveFilters = Boolean(searchQuery || startDate || endDate || statusFilter);

  const clearFilters = () => {
    setSearchQuery("");
    setStartDate("");
    setEndDate("");
    setStatusFilter("");
  };
  const onDutyEmployees = (empData?.data || []).filter(
    (e: any) => e.isOnDuty && e.status === "active"
  );

  const openAssign = (order: any) => {
    setSelectedOrder(order);
    setSelectedEmployee("");
    onOpen();
  };

  const doAssign = async () => {
    if (!selectedOrder || !selectedEmployee) return;
    await assignOrder({ orderId: selectedOrder.id, employeeId: Number(selectedEmployee) });
    onClose();
    refetch();
  };

  const advanceStatus = async (order: any, status: string) => {
    await updateStatus({ orderId: order.id, status });
    refetch();
  };

  const handleSendOtp = async (order: any) => {
    setSendingOtpId(order.id);
    setOtpMessage("");
    try {
      const res = await sendOtp(order.id).unwrap();
      setOtpMessage(res?.message || "OTP sent to customer app");
      refetch();
    } catch (e: any) {
      setOtpMessage(e?.data?.message || "Failed to send OTP");
    } finally {
      setSendingOtpId(null);
    }
  };

  const openDeliver = (order: any) => {
    setSelectedOrder(order);
    setDeliverOtp("");
    setPhotoUrl("");
    deliverModal.onOpen();
  };

  const handleDeliver = async () => {
    if (!selectedOrder) return;
    try {
      await completeOrder({
        orderId: selectedOrder.id,
        otp: deliverOtp,
        photoUrl: photoUrl || undefined,
      }).unwrap();
      deliverModal.onClose();
      refetch();
      alert("Order marked as delivered");
    } catch (e: any) {
      alert(e?.data?.message || "Could not complete delivery");
    }
  };

  return (
    <div className="p-3 sm:p-6 max-w-5xl mx-auto min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 m-0">One-Day Orders</h1>
        <p className="text-sm text-slate-500 mt-1 m-0">
          Expand an order for address & price. Send OTP to customer app before delivery.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm mb-4 sm:mb-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-800 m-0">Search & filters</p>
          {hasActiveFilters && (
            <Button size="sm" variant="light" className="h-8 min-w-0 px-2" onPress={clearFilters}>
              Clear
            </Button>
          )}
        </div>

        <Input
          aria-label="Search orders"
          placeholder="Search orders..."
          value={searchQuery}
          onValueChange={setSearchQuery}
          isClearable
          onClear={() => setSearchQuery("")}
          startContent={<SearchIcon className="text-slate-400 shrink-0" />}
          classNames={FULL_WIDTH_INPUT}
          size="sm"
          labelPlacement="outside"
          label="Search"
        />

        <div className="mt-4 flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Period"
              labelPlacement="outside"
              size="sm"
              classNames={FULL_WIDTH_SELECT}
              selectedKeys={[periodFilter]}
              onSelectionChange={(k) => setPeriodFilter(String([...k][0] || "month"))}
            >
              {ONE_DAY_PERIOD_OPTIONS.map((p) => (
                <SelectItem key={p.key}>{p.label}</SelectItem>
              ))}
            </Select>

            <Select
              label="Status"
              labelPlacement="outside"
              size="sm"
              classNames={FULL_WIDTH_SELECT}
              selectedKeys={statusFilter ? [statusFilter] : ["all"]}
              onSelectionChange={(k) => {
                const value = String([...k][0] || "all");
                setStatusFilter(value === "all" ? "" : value);
              }}
            >
              <SelectItem key="all">All</SelectItem>
              {["placed", "assigned", "picked_up", "out_for_delivery", "delivered", "failed", "cancelled"].map(
                (s) => (
                  <SelectItem key={s}>{s.replace(/_/g, " ")}</SelectItem>
                )
              )}
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <DateFilterField label="Start date" value={startDate} onChange={setStartDate} />
            <DateFilterField label="End date" value={endDate} onChange={setEndDate} />
          </div>
        </div>

        {(hasActiveFilters || !isLoading) && (
          <p className="text-xs text-slate-500 m-0 mt-3 pt-3 border-t border-slate-100">
            Showing {filteredOrders.length} of {orders.length} orders
          </p>
        )}
      </div>

      {otpMessage && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-sm px-4 py-2">
          {otpMessage}
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="text-center py-16 rounded-xl border border-dashed border-slate-200 text-slate-500">
          {orders.length === 0 ? "No one-day orders" : "No orders match your filters"}
        </div>
      ) : (
        filteredOrders.map((o: any) => (
          <OrderRow
            key={o.id}
            order={o}
            onAssign={openAssign}
            onAdvance={advanceStatus}
            onDeliver={openDeliver}
            onSendOtp={handleSendOtp}
            sendingOtpId={sendingOtp ? sendingOtpId : null}
          />
        ))
      )}

      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalContent>
          <ModalHeader>Assign order #{selectedOrder?.id}</ModalHeader>
          <ModalBody>
            <Select
              label="Employee (on duty)"
              selectedKeys={selectedEmployee ? [selectedEmployee] : []}
              onSelectionChange={(k) => setSelectedEmployee(String([...k][0] || ""))}
            >
              {onDutyEmployees.map((e: any) => (
                <SelectItem key={String(e.id)}>
                  {e.name} — {e.phone}
                </SelectItem>
              ))}
            </Select>
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={onClose}>
              Cancel
            </Button>
            <Button color="primary" onPress={doAssign}>
              Assign
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={deliverModal.isOpen} onClose={deliverModal.onClose}>
        <ModalContent>
          <ModalHeader>Complete delivery — #{selectedOrder?.id}</ModalHeader>
          <ModalBody className="gap-3">
            <p className="text-sm text-slate-600 m-0">
              Send OTP first — customer sees it in their Orders page. Enter the OTP they share with the rider.
            </p>
            <Button
              variant="flat"
              color="warning"
              onPress={() => selectedOrder && handleSendOtp(selectedOrder)}
              isLoading={sendingOtp}
            >
              Resend OTP to customer app
            </Button>
            <Input
              label="Customer OTP"
              value={deliverOtp}
              onChange={(e) => setDeliverOtp(e.target.value)}
              placeholder="6-digit OTP from customer"
            />
            <Input
              label="Photo URL (optional)"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="Delivery proof photo URL"
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={deliverModal.onClose}>
              Cancel
            </Button>
            <Button color="success" onPress={handleDeliver} isLoading={completing}>
              Mark delivered
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
};

export default OrdersList;
