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

const STATUS_COLORS: Record<string, "default" | "primary" | "success" | "warning" | "danger"> = {
  placed: "warning",
  assigned: "primary",
  picked_up: "primary",
  out_for_delivery: "primary",
  delivered: "success",
  failed: "danger",
  cancelled: "danger",
};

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

  return (
    <div className="rounded-xl border border-emerald-200 bg-white shadow-sm mb-3 overflow-hidden">
      <div className="px-4 py-3 bg-emerald-50/40">
        <div className="flex items-start gap-3 flex-wrap">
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

          <div className="flex-1 min-w-[200px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900">#{order.id}</span>
              <span className="text-slate-500 text-sm">
                {order.product?.name || "Product"} · Qty {order.qty}
              </span>
              <Chip size="sm" color={STATUS_COLORS[status] || "default"} className="capitalize">
                {status.replace(/_/g, " ")}
              </Chip>
            </div>
            <p className="text-sm text-slate-600 mt-1 m-0">
              Customer {order.custId} · {order.distanceKm != null ? `${Number(order.distanceKm).toFixed(2)} km` : "—"} ·{" "}
              <span className="font-semibold text-slate-800">₹{grandTotal.toLocaleString("en-IN")}</span>
            </p>
            <p className="text-xs text-slate-500 mt-0.5 m-0 truncate max-w-xl">
              {addressLines[0]}
              {addressLines[1] ? ` · ${addressLines[1]}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap gap-1">
            <OrderInvoiceActions order={order} size="sm" variant="flat" />
            {status === "placed" && (
              <Button size="sm" color="primary" onPress={() => onAssign(order)}>
                Assign
              </Button>
            )}
            {status === "assigned" && (
              <Button size="sm" variant="flat" onPress={() => onAdvance(order, "picked_up")}>
                Picked up
              </Button>
            )}
            {status === "picked_up" && (
              <Button size="sm" variant="flat" onPress={() => onAdvance(order, "out_for_delivery")}>
                Out for delivery
              </Button>
            )}
            {status === "out_for_delivery" && (
              <>
                <Button
                  size="sm"
                  variant="flat"
                  color="warning"
                  isLoading={sendingOtpId === order.id}
                  onPress={() => onSendOtp(order)}
                >
                  Send OTP
                </Button>
                <Button size="sm" color="success" onPress={() => onDeliver(order)}>
                  Deliver
                </Button>
              </>
            )}
            <Button size="sm" variant="light" onPress={() => navigate(`/OneDay/Orders/${order.id}`)}>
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
      if (res?.devOtp) setOtpMessage(`OTP sent (dev: ${res.devOtp})`);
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
    <div className="p-4 sm:p-6 max-w-5xl mx-auto min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="flex justify-between items-center mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 m-0">One-Day Orders</h1>
          <p className="text-sm text-slate-500 mt-1 m-0">
            Expand an order for address & price. Send OTP to customer app before delivery.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 items-end">
          <Select
            label="Period"
            className="max-w-xs"
            selectedKeys={[periodFilter]}
            onSelectionChange={(k) => setPeriodFilter(String([...k][0] || "month"))}
          >
            {ONE_DAY_PERIOD_OPTIONS.map((p) => (
              <SelectItem key={p.key}>{p.label}</SelectItem>
            ))}
          </Select>
          <Select
            label="Filter status"
            className="max-w-xs"
            selectedKeys={statusFilter ? [statusFilter] : []}
            onSelectionChange={(k) => setStatusFilter(String([...k][0] || ""))}
          >
            <SelectItem key="">All</SelectItem>
            {["placed", "assigned", "picked_up", "out_for_delivery", "delivered", "failed", "cancelled"].map(
              (s) => (
                <SelectItem key={s}>{s.replace(/_/g, " ")}</SelectItem>
              )
            )}
          </Select>
        </div>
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
      ) : orders.length === 0 ? (
        <div className="text-center py-16 rounded-xl border border-dashed border-slate-200 text-slate-500">
          No one-day orders
        </div>
      ) : (
        orders.map((o: any) => (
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
