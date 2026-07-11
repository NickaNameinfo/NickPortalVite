import { infoData } from "../configData.tsx";

function formatCurrency(n) {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function salvageAddress(raw) {
  if (!raw || !String(raw).startsWith("{")) return null;
  const pick = (key) => String(raw).match(new RegExp(`"${key}":"([^"]*)"`))?.[1];
  return {
    fullname: pick("fullname"),
    phone: pick("phone"),
    shipping: pick("shipping"),
    city: pick("city"),
    states: pick("states"),
    pincode: pick("pincode"),
    email: pick("email"),
  };
}

function parseAddress(order) {
  try {
    const raw = order?.parsedDeliveryAddress || order?.deliveryAddress;
    if (raw && typeof raw === "object") return raw;
    if (!raw) return null;
    return JSON.parse(String(raw));
  } catch {
    return salvageAddress(String(order?.deliveryAddress || ""));
  }
}

function formatAddressBlock(addr) {
  if (!addr) return "—";
  if (addr.shipping === "Current GPS location") {
    const lat = addr.latitude ?? addr.lat;
    const lng = addr.longitude ?? addr.lng;
    const parts = ["Current GPS location"];
    if (lat && lng) parts.push(`${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`);
    return parts.join("\n");
  }
  return [
    addr.shipping,
    addr.area,
    [addr.city, addr.states].filter(Boolean).join(", "),
    addr.pincode ? `PIN ${addr.pincode}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

function formatOrderDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString("en-IN");
}

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${d.toLocaleDateString("en-IN")} ${d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

const PAYMENT_LABELS = {
  1: "Online payment",
  2: "Pre order",
  3: "Cash on delivery",
  4: "Delivery in future",
  online: "Online payment",
  cod: "Cash on delivery",
};

function paymentMethodLabel(order) {
  const advance = Number(order?.orderAdvanceAmount || 0);
  const balance = Number(order?.orderBalanceAmount || 0);
  if (advance > 0) {
    const pct = order?.orderAdvancePercent || 39;
    return `${pct}% advance paid online${balance > 0 ? ", balance on delivery" : ""}`;
  }
  const deliveryType = String(order?.deliveryType || "").toLowerCase();
  if (deliveryType === "one_day") return "Cash on delivery (COD)";
  const key = order?.paymentmethod ?? order?.paymentMethod;
  if (key != null && PAYMENT_LABELS[key]) return PAYMENT_LABELS[key];
  if (key != null && PAYMENT_LABELS[String(key).toLowerCase()]) {
    return PAYMENT_LABELS[String(key).toLowerCase()];
  }
  return "As per store";
}

function orderTypeLabel(order) {
  const t = String(order?.deliveryType || "").toLowerCase();
  if (t === "one_day") return "One-day delivery";
  if (t === "rental") return "Rental booking";
  return "Standard order";
}

function orderStatusLabel(order) {
  const t = String(order?.deliveryType || "").toLowerCase();
  if (t === "rental") return String(order.rentalStatus || "pending").replace(/_/g, " ");
  if (t === "one_day") return String(order.oneDayStatus || "placed").replace(/_/g, " ");
  return String(order.status || "processing");
}

function buildProductsFromOrder(order) {
  const deliveryType = String(order?.deliveryType || "").toLowerCase();

  if (deliveryType === "rental") {
    const total = Number(order.rentalTotalAmount ?? order.grandtotal ?? 0);
    const name = order.itemName || order.rentalItemName || `Rental item`;
    const period =
      order.rentalStartAt && order.rentalEndAt
        ? `${formatOrderDate(order.rentalStartAt)} → ${formatOrderDate(order.rentalEndAt)}`
        : "";
    return [
      {
        name: period ? `${name} (${period})` : name,
        detail: "Rental period booking",
        quantity: 1,
        price: total,
        total,
      },
    ];
  }

  if (deliveryType === "one_day") {
    const products = [];
    const p = order.products?.[0] || order.product;
    const qty = Number(order.qty || 1);
    const deliveryCharge = Number(order.deliveryCharge || 0);
    const grand = Number(order.grandtotal || 0);
    const itemTotal = deliveryCharge > 0 ? Math.max(0, grand - deliveryCharge) : grand;
    products.push({
      name: p?.name || `Order #${order.id}`,
      detail: order.size || p?.size ? `Size: ${order.size || p?.size}` : "",
      quantity: qty,
      price: qty > 0 ? itemTotal / qty : itemTotal,
      total: itemTotal,
    });
    if (deliveryCharge > 0) {
      products.push({
        name: "One-day delivery charge",
        detail: order.distanceKm != null ? `${Number(order.distanceKm).toFixed(1)} km` : "",
        quantity: 1,
        price: deliveryCharge,
        total: deliveryCharge,
      });
    }
    return products;
  }

  const products = [];
  if (Array.isArray(order.products) && order.products.length) {
    order.products.forEach((p) => {
      const qty = Number(p.quantity ?? order.qty ?? 1);
      const price = Number(p.price ?? p.total ?? 0);
      const total = Number(p.total ?? price * qty);
      products.push({
        name: p.name || p.productName || "Product",
        detail: p.size || order.size || "",
        quantity: qty,
        price,
        total,
      });
    });
  } else {
    const qty = Number(order.qty || 1);
    const grand = Number(order.grandtotal || 0);
    const deliveryCharge = Number(order.deliveryCharge || 0);
    const itemTotal = deliveryCharge > 0 ? Math.max(0, grand - deliveryCharge) : grand;
    products.push({
      name: order.productName || `Product #${order.productIds || order.id}`,
      detail: order.size ? `Size: ${order.size}` : "",
      quantity: qty,
      price: qty > 0 ? itemTotal / qty : itemTotal,
      total: itemTotal,
    });
    if (deliveryCharge > 0) {
      products.push({
        name: "Delivery charge",
        detail: "",
        quantity: 1,
        price: deliveryCharge,
        total: deliveryCharge,
      });
    }
  }
  return products;
}

function buildPaymentRows(order) {
  const deliveryType = String(order?.deliveryType || "").toLowerCase();
  const rows = [{ label: "Payment method", value: paymentMethodLabel(order) }];

  if (deliveryType === "rental") {
    const advance = Number(order.rentalAdvanceAmount ?? 0);
    const balance = Number(order.rentalBalanceAmount ?? 0);
    const total = Number(order.rentalTotalAmount ?? order.grandtotal ?? 0);
    rows.push({ label: "Rental total", value: `₹${formatCurrency(total)}` });
    if (advance > 0) rows.push({ label: "Advance paid", value: `₹${formatCurrency(advance)}` });
    if (balance > 0) {
      rows.push({
        label: order.rentalBalancePaidAt ? "Balance paid" : "Balance due",
        value: `₹${formatCurrency(balance)}`,
      });
    }
  } else {
    const grand = Number(order.grandtotal ?? 0);
    const advance = Number(order.orderAdvanceAmount ?? 0);
    const balance = Number(order.orderBalanceAmount ?? 0);
    rows.push({ label: "Order total", value: `₹${formatCurrency(grand)}` });
    if (advance > 0) {
      rows.push({
        label: `Advance paid (${order.orderAdvancePercent || 39}%)`,
        value: `₹${formatCurrency(advance)}`,
      });
    }
    if (balance > 0) {
      rows.push({ label: "Balance on delivery", value: `₹${formatCurrency(balance)}` });
    }
    if (order.razorpayPaymentId) {
      rows.push({ label: "Payment ref", value: String(order.razorpayPaymentId) });
    }
  }

  return rows;
}

function buildOrderDetailRows(order) {
  const deliveryType = String(order?.deliveryType || "").toLowerCase();
  const rows = [
    { label: "Order type", value: orderTypeLabel(order) },
    { label: "Order status", value: orderStatusLabel(order) },
    { label: "Placed on", value: formatDateTime(order.createdAt) },
  ];

  if (deliveryType === "rental") {
    if (order.rentalStartAt) rows.push({ label: "Rental from", value: formatDateTime(order.rentalStartAt) });
    if (order.rentalEndAt) rows.push({ label: "Rental until", value: formatDateTime(order.rentalEndAt) });
  } else if (deliveryType === "one_day") {
    if (order.promisedDeliveryAt) {
      rows.push({ label: "Promised delivery", value: formatDateTime(order.promisedDeliveryAt) });
    }
    if (order.distanceKm != null) {
      rows.push({ label: "Distance", value: `${Number(order.distanceKm).toFixed(1)} km` });
    }
  } else {
    const del = order.deliverydate || order.cutomerDeliveryDate;
    if (del) rows.push({ label: "Delivery date", value: formatOrderDate(del) });
    const partner = String(order.deliveryPartner || "");
    if (partner) rows.push({ label: "Delivery", value: partner });
    if (order.shiprocketAwb) rows.push({ label: "AWB", value: String(order.shiprocketAwb) });
  }

  return rows;
}

export function buildOrderBillData(order, store) {
  const addr = parseAddress(order);
  const products = buildProductsFromOrder(order);
  const subtotal = products.reduce((sum, p) => sum + Number(p.total || 0), 0);
  const total = Number(order.grandtotal ?? order.rentalTotalAmount ?? subtotal);
  const created = order.createdAt ? new Date(order.createdAt) : new Date();
  const storeName = store?.storename || store?.storeName || order?.storeName || `Store #${order.storeId || ""}`;

  return {
    orderId: String(order.id),
    invoiceDate: created.toLocaleDateString("en-IN"),
    invoiceTime: created.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    companyName: storeName,
    companyAddress: store?.storeaddress || store?.address || "",
    companyPhone: store?.phone || "",
    companyEmail: store?.email || "",
    companyGstin: store?.gstin || store?.gstNumber || store?.GSTNo || "",
    companyWebsite: store?.website || "",
    companyLogo: store?.storelogo || store?.logo || store?.logoUrl || "",
    customerName: addr?.fullname || order?.bookerName || order?.proof?.bookerName || "Customer",
    customerPhone: addr?.phone || order?.bookerPhone || order?.proof?.bookerPhone || "",
    customerEmail: addr?.email || "",
    customerAddress: formatAddressBlock(addr),
    orderType: orderTypeLabel(order),
    orderStatus: orderStatusLabel(order),
    orderDetailRows: buildOrderDetailRows(order),
    paymentRows: buildPaymentRows(order),
    products,
    subtotal,
    total,
    notes: `This is a computer-generated order invoice for ${orderTypeLabel(order)} #${order.id}.`,
  };
}

function renderInfoRows(rows) {
  return rows
    .map(
      (row) => `
      <tr>
        <td style="padding:6px 10px;font-size:12px;color:#64748b;width:42%;border-bottom:1px solid #f1f5f9;">${escapeHtml(row.label)}</td>
        <td style="padding:6px 10px;font-size:12px;color:#0f172a;font-weight:500;border-bottom:1px solid #f1f5f9;">${escapeHtml(row.value)}</td>
      </tr>`
    )
    .join("");
}

function renderProductRows(products) {
  return products
    .map(
      (p, i) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;font-size:12px;text-align:center;">${i + 1}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;font-size:12px;">
          <div style="font-weight:600;color:#0f172a;">${escapeHtml(p.name)}</div>
          ${p.detail ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(p.detail)}</div>` : ""}
        </td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;font-size:12px;text-align:center;">${p.quantity ?? 1}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;font-size:12px;text-align:right;">₹${formatCurrency(p.price)}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;font-size:12px;text-align:right;font-weight:600;">₹${formatCurrency(p.total)}</td>
      </tr>`
    )
    .join("");
}

/** Simple order invoice — separate from GST billing format. */
export function renderSimpleOrderInvoiceHtml(data) {
  const logoBlock = data.companyLogo
    ? `<img src="${escapeHtml(data.companyLogo)}" alt="" style="max-height:48px;max-width:120px;object-fit:contain;margin-bottom:8px;">`
    : "";

  const gstLine = data.companyGstin
    ? `<div style="font-size:12px;color:#475569;">GSTIN: ${escapeHtml(data.companyGstin)}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Order Invoice #${escapeHtml(data.orderId)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; font-family: Arial, Helvetica, sans-serif; color: #0f172a; background: #fff; }
    @media print { body { padding: 0; } @page { margin: 12mm; } }
    .wrap { max-width: 820px; margin: 0 auto; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin-bottom: 16px; }
    .title { font-size: 22px; font-weight: 700; color: #2563eb; margin: 0; }
    .subtitle { font-size: 12px; color: #64748b; margin: 4px 0 0; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #2563eb; color: #fff; padding: 10px; font-size: 11px; text-align: left; }
    th.center { text-align: center; }
    th.right { text-align: right; }
    .total-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; }
    .grand { border-top: 2px solid #2563eb; margin-top: 8px; padding-top: 12px; font-size: 18px; font-weight: 700; color: #2563eb; }
    .footer { text-align: center; font-size: 11px; color: #64748b; margin-top: 20px; padding-top: 16px; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="wrap">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:20px;padding-bottom:16px;border-bottom:2px solid #2563eb;">
      <div>
        ${logoBlock}
        <h1 class="title">ORDER INVOICE</h1>
        <p class="subtitle">${escapeHtml(data.orderType)} · #${escapeHtml(data.orderId)}</p>
      </div>
      <div style="text-align:right;font-size:12px;color:#475569;line-height:1.6;">
        <div><strong>Date:</strong> ${escapeHtml(data.invoiceDate)}</div>
        <div><strong>Time:</strong> ${escapeHtml(data.invoiceTime)}</div>
        <div style="margin-top:6px;padding:4px 10px;background:#ecfdf5;color:#047857;border-radius:999px;display:inline-block;font-weight:600;text-transform:capitalize;">
          ${escapeHtml(data.orderStatus)}
        </div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card" style="margin:0;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#64748b;margin-bottom:10px;">Company / Store</div>
        <div style="font-size:15px;font-weight:700;color:#0f172a;">${escapeHtml(data.companyName)}</div>
        ${data.companyAddress ? `<div style="font-size:12px;color:#475569;margin-top:6px;white-space:pre-line;line-height:1.5;">${escapeHtml(data.companyAddress)}</div>` : ""}
        ${data.companyPhone ? `<div style="font-size:12px;color:#475569;margin-top:4px;">Phone: ${escapeHtml(data.companyPhone)}</div>` : ""}
        ${data.companyEmail ? `<div style="font-size:12px;color:#475569;">Email: ${escapeHtml(data.companyEmail)}</div>` : ""}
        ${gstLine}
      </div>
      <div class="card" style="margin:0;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#64748b;margin-bottom:10px;">Customer</div>
        <div style="font-size:15px;font-weight:700;color:#0f172a;">${escapeHtml(data.customerName)}</div>
        ${data.customerPhone ? `<div style="font-size:12px;color:#475569;margin-top:6px;">Phone: ${escapeHtml(data.customerPhone)}</div>` : ""}
        ${data.customerEmail ? `<div style="font-size:12px;color:#475569;">Email: ${escapeHtml(data.customerEmail)}</div>` : ""}
        <div style="font-size:12px;color:#475569;margin-top:8px;white-space:pre-line;line-height:1.5;">
          <strong>Delivery address:</strong><br>${escapeHtml(data.customerAddress || "—")}
        </div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
      <div class="card" style="margin:0;padding:0;overflow:hidden;">
        <div style="padding:12px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;">Order details</div>
        <table>${renderInfoRows(data.orderDetailRows)}</table>
      </div>
      <div class="card" style="margin:0;padding:0;overflow:hidden;">
        <div style="padding:12px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;">Payment details</div>
        <table>${renderInfoRows(data.paymentRows)}</table>
      </div>
    </div>

    <div class="card" style="padding:0;overflow:hidden;">
      <div style="padding:12px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;">Items</div>
      <table>
        <thead>
          <tr>
            <th class="center" style="width:40px;">#</th>
            <th>Description</th>
            <th class="center" style="width:50px;">Qty</th>
            <th class="right" style="width:90px;">Rate</th>
            <th class="right" style="width:100px;">Amount</th>
          </tr>
        </thead>
        <tbody>${renderProductRows(data.products)}</tbody>
      </table>
      <div style="padding:16px;background:#f8fafc;">
        <div class="total-row"><span>Subtotal</span><span>₹${formatCurrency(data.subtotal)}</span></div>
        <div class="total-row grand"><span>Total amount</span><span>₹${formatCurrency(data.total)}</span></div>
      </div>
    </div>

    <div class="footer">
      <div style="font-weight:600;color:#334155;margin-bottom:4px;">Thank you for your order!</div>
      <div>${escapeHtml(data.notes)}</div>
    </div>
  </div>
</body>
</html>`;
}

export async function fetchStoreDetails(storeId, headers) {
  if (!storeId) return null;
  try {
    const res = await fetch(`${infoData.baseApi}/store/list/${storeId}`, {
      headers,
      credentials: "include",
    });
    const json = await res.json();
    return json?.data || json?.store || null;
  } catch {
    return null;
  }
}

function openPrintWindow(html, title) {
  const win = window.open("", "_blank");
  if (!win) throw new Error("Please allow popups to print the invoice");
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.document.title = title;
  setTimeout(() => {
    win.focus();
    win.print();
  }, 400);
}

export function normalizeOrderForInvoice(order) {
  if (String(order?.deliveryType || "").toLowerCase() === "one_day" || order?.oneDayStatus) {
    return {
      ...order,
      deliveryType: "one_day",
      products: order.products?.length ? order.products : order.product ? [order.product] : [],
    };
  }
  if (String(order?.deliveryType || "").toLowerCase() === "rental" || order?.rentalStatus) {
    return {
      ...order,
      deliveryType: "rental",
      itemName: order.itemName || order.proof?.itemName,
      bookerName: order.bookerName || order.proof?.bookerName,
      bookerPhone: order.bookerPhone || order.proof?.bookerPhone,
    };
  }
  return order;
}

export async function printOrderInvoice(order, opts = {}) {
  const normalized = normalizeOrderForInvoice(order);
  const headers = opts.headers || { "Content-Type": "application/json" };
  const storeId = opts.storeId || normalized.storeId;
  const store = opts.store || (await fetchStoreDetails(storeId, headers));
  const billData = buildOrderBillData(normalized, store);
  const html = renderSimpleOrderInvoiceHtml(billData);
  openPrintWindow(html, `Order-Invoice-${billData.orderId}`);
}

export async function downloadOrderInvoice(order, opts = {}) {
  const normalized = normalizeOrderForInvoice(order);
  const headers = opts.headers || { "Content-Type": "application/json" };
  const storeId = opts.storeId || normalized.storeId;
  const store = opts.store || (await fetchStoreDetails(storeId, headers));
  const billData = buildOrderBillData(normalized, store);
  const html = renderSimpleOrderInvoiceHtml(billData);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `order-invoice-${billData.orderId}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** @deprecated Orders use renderSimpleOrderInvoiceHtml, not billing GST templates. */
export function renderOrderInvoiceHtml(_format, billData) {
  return renderSimpleOrderInvoiceHtml(billData);
}
