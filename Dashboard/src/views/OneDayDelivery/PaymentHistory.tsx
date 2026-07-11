import React from "react";
import {
  Button,
  Chip,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  SelectItem,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  Textarea,
  useDisclosure,
} from "@nextui-org/react";
import { Link } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import {
  useGetOneDayPaymentHistoryQuery,
  useUpdateOneDayRefundStatusMutation,
} from "./Service.mjs";
import { ONE_DAY_PERIOD_OPTIONS } from "./periodFilter";

const REFUND_STATUSES = [
  { key: "none", label: "None" },
  { key: "requested", label: "Requested" },
  { key: "processing", label: "Processing" },
  { key: "refunded", label: "Refunded" },
  { key: "rejected", label: "Rejected" },
];

const REFUND_COLORS: Record<string, "default" | "primary" | "success" | "warning" | "danger"> = {
  none: "default",
  requested: "warning",
  processing: "primary",
  refunded: "success",
  rejected: "danger",
};

const PAYMENT_STATUS_COLORS: Record<string, "default" | "primary" | "success" | "warning" | "danger"> = {
  captured: "success",
  collected: "success",
  delivered: "success",
  pending: "warning",
  cancelled: "danger",
  failed: "danger",
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}

function formatMoney(amount: number) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

const OneDayPaymentHistory = () => {
  const storeId = getCookie("storeId");
  const [refundFilter, setRefundFilter] = React.useState("");
  const [periodFilter, setPeriodFilter] = React.useState("month");
  const { data, isLoading, refetch } = useGetOneDayPaymentHistoryQuery(
    { storeId, refundStatus: refundFilter || undefined, period: periodFilter },
    { skip: !storeId }
  );
  const [updateRefund, { isLoading: saving }] = useUpdateOneDayRefundStatusMutation();
  const modal = useDisclosure();
  const [selected, setSelected] = React.useState<any>(null);
  const [refundStatus, setRefundStatus] = React.useState("none");
  const [refundNote, setRefundNote] = React.useState("");

  const payments = data?.data || [];

  const openRefundModal = (row: any) => {
    setSelected(row);
    setRefundStatus(row.refundStatus || "none");
    setRefundNote(row.refundNote || "");
    modal.onOpen();
  };

  const saveRefund = async () => {
    if (!selected) return;
    try {
      await updateRefund({
        orderId: selected.orderId,
        refundStatus,
        refundNote,
      }).unwrap();
      modal.onClose();
      refetch();
    } catch (e: any) {
      alert(e?.data?.message || "Failed to update refund status");
    }
  };

  if (!storeId) return <p className="p-4">Store ID required</p>;

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 m-0">Payment History</h1>
          <p className="text-sm text-slate-500 mt-1 m-0">
            All one-day order payments — online, COD, and refund tracking.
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
            label="Refund filter"
            className="max-w-xs"
            selectedKeys={refundFilter ? [refundFilter] : []}
            onSelectionChange={(k) => setRefundFilter(String([...k][0] || ""))}
          >
            <SelectItem key="">All</SelectItem>
            {REFUND_STATUSES.map((s) => (
              <SelectItem key={s.key}>{s.label}</SelectItem>
            ))}
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : payments.length === 0 ? (
        <div className="text-center py-16 rounded-xl border border-dashed border-slate-200 text-slate-500">
          No payment records found
        </div>
      ) : (
        <Table aria-label="Payment history" removeWrapper className="rounded-xl border border-slate-200">
          <TableHeader>
            <TableColumn>Order</TableColumn>
            <TableColumn>Customer</TableColumn>
            <TableColumn>Method</TableColumn>
            <TableColumn>Amount</TableColumn>
            <TableColumn>Payment</TableColumn>
            <TableColumn>Delivery</TableColumn>
            <TableColumn>Refund</TableColumn>
            <TableColumn>Proof</TableColumn>
            <TableColumn>Actions</TableColumn>
          </TableHeader>
          <TableBody>
            {payments.map((row: any) => (
              <TableRow key={row.orderId}>
                <TableCell>
                  <div className="flex flex-col gap-0.5">
                    <Link to={`/OneDay/Orders/${row.orderId}`} className="text-primary text-sm font-semibold">
                      #{row.orderId}
                    </Link>
                    <span className="text-xs text-default-400">{formatDate(row.createdAt)}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="text-sm">
                    <p className="m-0 font-medium">{row.customerName}</p>
                    <p className="m-0 text-default-500 text-xs">{row.customerPhone || row.customerEmail || "—"}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <Chip size="sm" variant="flat">{row.paymentMethod}</Chip>
                </TableCell>
                <TableCell>
                  <div className="text-sm">
                    <p className="m-0 font-semibold">{formatMoney(row.amount)}</p>
                    <p className="m-0 text-xs text-default-400">
                      Item {formatMoney(row.itemTotal)} + Del {formatMoney(row.deliveryCharge)}
                    </p>
                  </div>
                </TableCell>
                <TableCell>
                  <Chip
                    size="sm"
                    color={PAYMENT_STATUS_COLORS[row.paymentStatus] || "default"}
                    variant="flat"
                  >
                    {row.paymentStatus}
                  </Chip>
                  {row.razorpayPaymentId && (
                    <p className="text-xs text-default-400 mt-1 m-0 truncate max-w-[120px]" title={row.razorpayPaymentId}>
                      {row.razorpayPaymentId}
                    </p>
                  )}
                </TableCell>
                <TableCell>
                  <Chip size="sm" variant="flat" color={row.orderStatus === "delivered" ? "success" : "default"}>
                    {String(row.orderStatus || "—").replace(/_/g, " ")}
                  </Chip>
                </TableCell>
                <TableCell>
                  <Chip
                    size="sm"
                    color={REFUND_COLORS[row.refundStatus] || "default"}
                    variant="flat"
                  >
                    {row.refundStatus || "none"}
                  </Chip>
                  {row.refundedAt && (
                    <p className="text-xs text-default-400 mt-1 m-0">{formatDate(row.refundedAt)}</p>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    {row.paymentPhotoUrl ? (
                      <a href={row.paymentPhotoUrl} target="_blank" rel="noreferrer" className="text-xs text-primary underline">
                        Payment photo
                      </a>
                    ) : null}
                    {row.deliveryPhotoUrl ? (
                      <a href={row.deliveryPhotoUrl} target="_blank" rel="noreferrer" className="text-xs text-primary underline">
                        Delivery photo
                      </a>
                    ) : null}
                    {!row.paymentPhotoUrl && !row.deliveryPhotoUrl ? (
                      <span className="text-xs text-default-400">—</span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <Button size="sm" variant="flat" color="primary" onPress={() => openRefundModal(row)}>
                    Update refund
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Modal isOpen={modal.isOpen} onClose={modal.onClose}>
        <ModalContent>
          <ModalHeader>Refund status — Order #{selected?.orderId}</ModalHeader>
          <ModalBody className="gap-3">
            <p className="text-sm text-default-500 m-0">
              {selected?.customerName} · {formatMoney(selected?.amount)} · {selected?.paymentMethod}
            </p>
            <Select
              label="Refund status"
              selectedKeys={[refundStatus]}
              onSelectionChange={(k) => setRefundStatus(String([...k][0] || "none"))}
            >
              {REFUND_STATUSES.map((s) => (
                <SelectItem key={s.key}>{s.label}</SelectItem>
              ))}
            </Select>
            <Textarea
              label="Refund note"
              placeholder="Reason, UPI/bank reference, or internal notes"
              minRows={3}
              value={refundNote}
              onChange={(e) => setRefundNote(e.target.value)}
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={modal.onClose}>Cancel</Button>
            <Button color="primary" onPress={saveRefund} isLoading={saving}>Save</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
};

export default OneDayPaymentHistory;
