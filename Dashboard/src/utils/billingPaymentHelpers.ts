export type PaymentFilter = "all" | "cash" | "online" | "split";

export type BillPayment = {
  method: "Cash" | "Online" | "Cash+Online";
  cash: number;
  online: number;
  paid: number;
};

function roundMoney(value: number) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function resolveBillPayment(bill: any): BillPayment {
  const total = Number(bill?.total) || 0;
  const paidAmount = Number(bill?.paidAmount);
  const cashRaw = Number(bill?.cashAmount);
  const onlineRaw = Number(bill?.onlineAmount);
  const hasCash = Number.isFinite(cashRaw) && cashRaw > 0;
  const hasOnline = Number.isFinite(onlineRaw) && onlineRaw > 0;
  const text = String(bill?.paymentMethod || "").toLowerCase();
  const mentionsCash = text.includes("cash");
  const mentionsOnline = text.includes("online");

  let cash = hasCash ? cashRaw : 0;
  let online = hasOnline ? onlineRaw : 0;

  if (!hasCash && !hasOnline) {
    if (mentionsCash && mentionsOnline) {
      cash = 0;
      online = 0;
    } else if (mentionsOnline) {
      online = Number.isFinite(paidAmount) && paidAmount > 0 ? paidAmount : total;
    } else {
      cash = Number.isFinite(paidAmount) && paidAmount > 0 ? paidAmount : total;
    }
  }

  const method: BillPayment["method"] =
    cash > 0 && online > 0 ? "Cash+Online" : online > 0 ? "Online" : "Cash";

  return {
    method,
    cash: roundMoney(cash),
    online: roundMoney(online),
    paid: roundMoney(cash + online || (Number.isFinite(paidAmount) ? paidAmount : total)),
  };
}

export function billMatchesPaymentFilter(bill: any, filter: PaymentFilter) {
  if (filter === "all") return true;
  const payment = resolveBillPayment(bill);
  if (filter === "cash") return payment.cash > 0;
  if (filter === "online") return payment.online > 0;
  return payment.method === "Cash+Online";
}

export const BILL_EXPORT_HEADERS = [
  "Bill ID",
  "Type",
  "Customer",
  "Phone",
  "Subtotal",
  "Discount",
  "Tax",
  "Total",
  "Payment",
  "Cash",
  "Online",
  "Paid",
  "Date",
];

export function billExportRow(bill: any) {
  const payment = resolveBillPayment(bill);
  return [
    bill.id,
    bill.invoiceType || "Invoice",
    bill.customerName || "",
    bill.customerPhone || "",
    Number(bill.subtotal) || 0,
    Number(bill.discount) || 0,
    Number(bill.tax) || 0,
    Number(bill.total) || 0,
    payment.method,
    payment.cash,
    payment.online,
    payment.paid,
    bill.createdAt ? new Date(bill.createdAt).toLocaleDateString("en-IN") : "",
  ];
}
