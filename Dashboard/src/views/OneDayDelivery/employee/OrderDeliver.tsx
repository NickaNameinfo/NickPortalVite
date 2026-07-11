import React from "react";
import {
  Button,
  Card,
  CardBody,
  Chip,
  Image,
  Input,
  Spinner,
} from "@nextui-org/react";
import { useNavigate, useParams } from "react-router-dom";
import { createBaseQuery } from "../../../utils/baseQuery.mjs";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

const employeeFetch = async (path: string, options: any = {}) => {
  const token = localStorage.getItem("employeeToken");
  const baseQuery = createBaseQuery();
  return baseQuery(
    {
      url: path,
      method: options.method || "GET",
      body: options.body,
      headers: { Authorization: `Bearer ${token}` },
    },
    {} as any,
    {} as any
  );
};

function formatPaymentMethod(method: unknown) {
  const m = String(method || "").toLowerCase();
  if (m.includes("cod") || m === "1") return "Cash on delivery";
  if (m.includes("online") || m === "2") return "Online payment";
  if (m.includes("upi") || m === "3") return "UPI";
  return method ? String(method) : "—";
}

function formatAddress(addr: any) {
  if (!addr) return "—";
  if (typeof addr === "string") return addr;
  return (
    addr.shipping ||
    [addr.address, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ") ||
    "—"
  );
}

const OrderDeliver = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = React.useState<any>(null);
  const [otp, setOtp] = React.useState("");
  const [paymentPhotoUrl, setPaymentPhotoUrl] = React.useState<string | null>(null);
  const [paymentPreview, setPaymentPreview] = React.useState<string | null>(null);
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [otpSent, setOtpSent] = React.useState(false);
  const [devOtp, setDevOtp] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [uploading, setUploading] = React.useState(false);
  const [sendingOtp, setSendingOtp] = React.useState(false);
  const [completing, setCompleting] = React.useState(false);
  const [statusMsg, setStatusMsg] = React.useState("");

  const loadOrder = React.useCallback(async () => {
    const res: any = await employeeFetch(`/one-day/employee/orders/${orderId}`);
    if (res.error) {
      navigate("/employee/orders");
      return null;
    }
    const data = res.data?.data;
    setOrder(data);
    const savedPayment = data?.deliveryProof?.paymentPhotoUrl || null;
    setPaymentPhotoUrl(savedPayment);
    setPaymentPreview(savedPayment);
    setOtpSent(!!data?.otpSent);
    return data;
  }, [orderId, navigate]);

  React.useEffect(() => {
    if (!localStorage.getItem("employeeToken")) {
      navigate("/employee/login");
      return;
    }
    loadOrder().finally(() => setLoading(false));
  }, [loadOrder, navigate]);

  React.useEffect(() => {
    return () => {
      if (paymentPreview?.startsWith("blob:")) URL.revokeObjectURL(paymentPreview);
    };
  }, [paymentPreview]);

  const uploadFile = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("storeName", `order-${orderId}`);
    const baseQuery = createBaseQuery();
    const res: any = await baseQuery(
      { url: "/auth/upload-file", method: "POST", body: fd },
      {} as any,
      {} as any
    );
    if (res.error || !res.data?.success || !res.data?.fileUrl) {
      throw new Error(res.error?.data?.message || "Upload failed");
    }
    return res.data.fileUrl as string;
  };

  const handlePaymentPhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      alert("Photo is too large. Max 2MB.");
      return;
    }
    if (!file.type.startsWith("image/")) {
      alert("Please choose an image file.");
      return;
    }
    if (paymentPreview?.startsWith("blob:")) URL.revokeObjectURL(paymentPreview);
    setPendingFile(file);
    setPaymentPreview(URL.createObjectURL(file));
    setPaymentPhotoUrl(null);
    setOtpSent(false);
    setOtp("");
    setDevOtp("");
    setStatusMsg("");
  };

  const savePaymentPhoto = async () => {
    if (!pendingFile && paymentPhotoUrl) return;
    if (!pendingFile) {
      alert("Please take or choose a payment photo first.");
      return;
    }
    setUploading(true);
    setStatusMsg("");
    try {
      const fileUrl = await uploadFile(pendingFile);
      const res: any = await employeeFetch(`/one-day/orders/${orderId}/payment-photo`, {
        method: "POST",
        body: { paymentPhotoUrl: fileUrl },
      });
      if (res.error) {
        alert(res.error?.data?.message || "Could not save payment photo");
        return;
      }
      setPaymentPhotoUrl(fileUrl);
      setPendingFile(null);
      if (paymentPreview?.startsWith("blob:")) URL.revokeObjectURL(paymentPreview);
      setPaymentPreview(fileUrl);
      setStatusMsg("Payment photo saved. You can now send OTP to the customer.");
    } catch (e: any) {
      alert(e?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const sendOtp = async () => {
    if (!paymentPhotoUrl) {
      alert("Upload and save payment photo first.");
      return;
    }
    setSendingOtp(true);
    setStatusMsg("");
    try {
      const res: any = await employeeFetch(`/one-day/orders/${orderId}/send-otp`, {
        method: "POST",
      });
      if (res.error) {
        alert(res.error?.data?.message || "Failed to send OTP");
        return;
      }
      setOtpSent(true);
      if (res.data?.devOtp) setDevOtp(res.data.devOtp);
      setStatusMsg(
        res.data?.message || "OTP sent to customer app. Ask customer to share the 6-digit code."
      );
    } finally {
      setSendingOtp(false);
    }
  };

  const complete = async () => {
    if (!otpSent) {
      alert("Send OTP to customer first.");
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      alert("Enter the 6-digit OTP from the customer.");
      return;
    }
    setCompleting(true);
    try {
      const res: any = await employeeFetch(`/one-day/orders/${orderId}/complete`, {
        method: "POST",
        body: { otp: otp.trim(), paymentPhotoUrl },
      });
      if (res.error) {
        alert(res.error?.data?.message || "Failed to complete delivery");
        return;
      }
      alert("Delivered!");
      navigate("/employee/orders");
    } finally {
      setCompleting(false);
    }
  };

  if (loading) return <Spinner className="m-8" />;

  const addr = order?.parsedAddress || {};
  const grandTotal = Number(order?.grandtotal ?? 0);
  const deliveryCharge = Number(order?.deliveryCharge ?? 0);
  const productTotal = Math.max(0, grandTotal - deliveryCharge);
  const canSendOtp = !!paymentPhotoUrl && !uploading;
  const canComplete = otpSent && /^\d{6}$/.test(otp.trim());

  return (
    <div className="p-4 max-w-lg mx-auto pb-10">
      <h1 className="text-xl font-bold mb-1">Complete delivery</h1>
      <p className="text-sm text-default-500 mb-4">Order #{orderId}</p>

      <Card className="mb-4">
        <CardBody className="gap-2">
          <div className="flex justify-between items-center">
            <span className="font-semibold">{order?.productName || "One-day order"}</span>
            <Chip size="sm" color="primary" variant="flat">
              {String(order?.oneDayStatus || "").replace(/_/g, " ")}
            </Chip>
          </div>
          <p className="text-sm m-0">
            <span className="text-default-500">Customer:</span> {addr.fullname || "—"}
          </p>
          <p className="text-sm m-0">
            <span className="text-default-500">Phone:</span>{" "}
            {addr.phone ? (
              <a href={`tel:${addr.phone}`} className="text-primary underline">
                {addr.phone}
              </a>
            ) : (
              "—"
            )}
          </p>
          <p className="text-sm m-0">
            <span className="text-default-500">Address:</span> {formatAddress(addr)}
          </p>
          <p className="text-sm m-0">
            <span className="text-default-500">Payment:</span>{" "}
            {formatPaymentMethod(order?.paymentmethod)}
          </p>
          <div className="mt-2 pt-2 border-t border-default-200 text-sm space-y-1">
            <div className="flex justify-between">
              <span>Product</span>
              <span>₹{productTotal.toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery</span>
              <span>₹{deliveryCharge.toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Total to collect</span>
              <span>₹{grandTotal.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card className="mb-4">
        <CardBody className="gap-3">
          <div>
            <p className="font-semibold m-0">Step 1 — Payment photo</p>
            <p className="text-xs text-default-500 mt-1 m-0">
              Take a photo of payment proof (cash/UPI receipt) before sending OTP.
            </p>
          </div>
          <label
            htmlFor="paymentPhotoInput"
            className="cursor-pointer rounded-lg border border-dashed border-default-300 px-4 py-3 text-center text-sm hover:bg-default-50"
          >
            {pendingFile ? "Change photo" : "Take / choose payment photo"}
          </label>
          <input
            id="paymentPhotoInput"
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handlePaymentPhotoSelect}
          />
          {paymentPreview && (
            <Image
              src={paymentPreview}
              alt="Payment proof"
              className="max-h-48 w-full object-contain rounded-lg border border-default-200"
            />
          )}
          {pendingFile && (
            <Button color="primary" onPress={savePaymentPhoto} isLoading={uploading} className="w-full">
              Save payment photo
            </Button>
          )}
          {paymentPhotoUrl && !pendingFile && (
            <Chip color="success" variant="flat" size="sm">
              Payment photo saved
            </Chip>
          )}
        </CardBody>
      </Card>

      <Card className="mb-4">
        <CardBody className="gap-3">
          <div>
            <p className="font-semibold m-0">Step 2 — Send OTP</p>
            <p className="text-xs text-default-500 mt-1 m-0">
              Customer receives OTP in their Orders page. Ask them to share the 6-digit code.
            </p>
          </div>
          <Button
            color="warning"
            variant="flat"
            className="w-full"
            onPress={sendOtp}
            isDisabled={!canSendOtp}
            isLoading={sendingOtp}
          >
            Send OTP to customer
          </Button>
          {!paymentPhotoUrl && (
            <p className="text-xs text-warning m-0">Save payment photo first to enable OTP.</p>
          )}
          {devOtp && (
            <p className="text-sm text-amber-700 m-0">Dev OTP: {devOtp}</p>
          )}
        </CardBody>
      </Card>

      <Card className="mb-4">
        <CardBody className="gap-3">
          <div>
            <p className="font-semibold m-0">Step 3 — Enter OTP & deliver</p>
            <p className="text-xs text-default-500 mt-1 m-0">
              Enter the OTP the customer shares with you.
            </p>
          </div>
          <Input
            label="Customer OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="6-digit OTP"
            isDisabled={!otpSent}
            inputMode="numeric"
          />
          <Button
            color="success"
            className="w-full"
            onPress={complete}
            isDisabled={!canComplete}
            isLoading={completing}
          >
            Mark delivered
          </Button>
        </CardBody>
      </Card>

      {statusMsg && (
        <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          {statusMsg}
        </p>
      )}

      <Button variant="light" className="w-full mt-4" onPress={() => navigate("/employee/orders")}>
        Back to orders
      </Button>
    </div>
  );
};

export default OrderDeliver;
