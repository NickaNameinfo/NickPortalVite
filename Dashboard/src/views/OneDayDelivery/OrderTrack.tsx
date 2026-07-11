import React from "react";
import { Link, useParams } from "react-router-dom";
import { Card, CardBody, Chip, Button, Input, Spinner } from "@nextui-org/react";
import {
  useTrackOneDayOrderQuery,
  useSendDeliveryOtpMutation,
  useCompleteOneDayOrderMutation,
} from "./Service.mjs";
import { formatAppDateTime } from "../../utils/dateTime.mjs";

const STATUS_COLORS: Record<string, "default" | "primary" | "success" | "warning" | "danger"> = {
  placed: "warning",
  assigned: "primary",
  picked_up: "primary",
  out_for_delivery: "primary",
  delivered: "success",
  failed: "danger",
  cancelled: "danger",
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

const OrderTrack = () => {
  const { orderId } = useParams();
  const { data, isLoading, refetch } = useTrackOneDayOrderQuery(orderId, {
    skip: !orderId,
    pollingInterval: 10000,
  });
  const [sendOtp, { isLoading: sendingOtp }] = useSendDeliveryOtpMutation();
  const [completeOrder, { isLoading: completing }] = useCompleteOneDayOrderMutation();
  const [otp, setOtp] = React.useState("");
  const [devOtp, setDevOtp] = React.useState("");

  if (isLoading) {
    return (
      <div className="p-8 flex justify-center">
        <Spinner size="lg" />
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

  const handleSendOtp = async () => {
    const res = await sendOtp(orderId).unwrap();
    if (res.devOtp) setDevOtp(res.devOtp);
    alert(res.message || "OTP sent to customer app");
    refetch();
  };

  const handleComplete = async () => {
    try {
      await completeOrder({ orderId, otp }).unwrap();
      refetch();
      alert("Marked delivered");
    } catch (e: any) {
      alert(e?.data?.message || "Could not complete delivery");
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <Link to="/OneDay/Orders" className="text-sm text-primary hover:underline">
        ← Back to one-day orders
      </Link>
      <h1 className="text-2xl font-bold text-slate-900 mt-2 mb-1">Order #{orderId} — Track</h1>
      {track?.product?.name && (
        <p className="text-sm text-slate-500 mb-4">{track.product.name}</p>
      )}

      <Card className="mb-4 border border-emerald-200 shadow-sm">
        <CardBody className="gap-4">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium text-slate-600">Status</span>
            <Chip size="sm" color={STATUS_COLORS[currentStatus] || "default"} className="capitalize">
              {formatStatusLabel(currentStatus)}
            </Chip>
          </div>

          <div className="flex items-center justify-between gap-1 overflow-x-auto pb-1">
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
                    className={`text-[10px] capitalize m-0 ${
                      done ? "text-emerald-800 font-medium" : "text-slate-400"
                    }`}
                  >
                    {formatStatusLabel(step)}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500 m-0">Distance</p>
              <p className="font-semibold m-0">
                {order?.distanceKm != null ? `${Number(order.distanceKm).toFixed(2)} km` : "—"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500 m-0">Delivery charge</p>
              <p className="font-semibold m-0">₹{deliveryCharge.toLocaleString("en-IN")}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500 m-0">ETA</p>
              <p className="font-semibold m-0">
                {track?.etaMinutes ? `~${track.etaMinutes} min` : "—"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500 m-0">Promised</p>
              <p className="font-semibold text-emerald-800 m-0 text-xs">
                {order?.promisedDeliveryAt
                  ? formatAppDateTime(order.promisedDeliveryAt)
                  : "—"}
              </p>
            </div>
          </div>

          {order?.assignedEmployee && (
            <p className="text-sm m-0 rounded-lg bg-emerald-50 border border-emerald-100 p-3">
              <strong>Rider:</strong> {order.assignedEmployee.name}
              {order.assignedEmployee.phone ? ` (${order.assignedEmployee.phone})` : ""}
            </p>
          )}
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <Card className="shadow-sm">
          <CardBody>
            <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Delivery address</p>
            {addressLines.map((line, i) => (
              <p key={i} className="text-sm text-slate-700 m-0 leading-relaxed">
                {line}
              </p>
            ))}
          </CardBody>
        </Card>
        <Card className="shadow-sm">
          <CardBody>
            <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Price details</p>
            <div className="text-sm space-y-1">
              <div className="flex justify-between">
                <span>Item total</span>
                <span>₹{itemTotal.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>1-Day delivery</span>
                <span>₹{deliveryCharge.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between font-semibold border-t pt-2 mt-2">
                <span>Grand total</span>
                <span>₹{grandTotal.toLocaleString("en-IN")}</span>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      <Card className="mb-4 shadow-sm">
        <CardBody>
          <h2 className="font-semibold mb-3 m-0">Timeline</h2>
          <ul className="space-y-3 m-0 p-0 list-none">
            {events.map((ev: any) => (
              <li key={ev.id} className="flex gap-3">
                <div className="w-0.5 bg-primary shrink-0 rounded" />
                <div>
                  <p className="text-sm font-medium capitalize m-0">{formatStatusLabel(ev.status)}</p>
                  <p className="text-xs text-gray-500 m-0">
                    {formatAppDateTime(ev.createdAt)}
                  </p>
                  {ev.note && <p className="text-xs text-gray-600 m-0 mt-0.5">{ev.note}</p>}
                </div>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>

      {order?.oneDayStatus === "out_for_delivery" && (
        <Card className="shadow-sm">
          <CardBody className="gap-3">
            <h2 className="font-semibold m-0">Complete delivery</h2>
            <p className="text-sm text-slate-600 m-0">
              OTP is sent to the customer&apos;s app. Ask them to share it from their Orders page.
            </p>
            <Button onPress={handleSendOtp} isLoading={sendingOtp} color="warning" variant="flat">
              Send OTP to customer app
            </Button>
            {devOtp && <p className="text-sm text-amber-700 m-0">Dev OTP: {devOtp}</p>}
            <Input
              label="OTP from customer"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="6-digit OTP"
            />
            <Button color="success" onPress={handleComplete} isLoading={completing}>
              Mark delivered
            </Button>
          </CardBody>
        </Card>
      )}

      {track?.proof?.photoUrl && (
        <Card className="mt-4 shadow-sm">
          <CardBody>
            <h2 className="font-semibold m-0">Delivery proof</h2>
            <img src={track.proof.photoUrl} alt="proof" className="max-h-48 mt-2 rounded" />
          </CardBody>
        </Card>
      )}
    </div>
  );
};

export default OrderTrack;
