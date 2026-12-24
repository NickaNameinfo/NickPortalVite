import { formatVariantLabel } from "./sizeVariantHelpers";

export type ProductLinePricing = {
  quantity: number;
  actualPrice: number;
  discountPercent: number;
  discountPrice: number;
  priceAfterDiscount: number;
  amount: number;
  gstRate: number;
  cgstPercent: number;
  sgstPercent: number;
  cgst: number;
  sgst: number;
  net: number;
};

export function resolveProductLinePricing(
  product: Record<string, unknown>,
  fallbackGstRate = 0
): ProductLinePricing {
  const quantity = Number(product.quantity ?? 0);
  const actualPrice = Number(product.actualPrice ?? product.price ?? product.rate ?? 0);
  const discountPercent = Math.min(
    100,
    Math.max(0, Number(product.discount ?? product.discountPercent ?? 0))
  );
  const discountPrice = actualPrice * (discountPercent / 100);
  const priceAfterDiscount = actualPrice - discountPrice;
  const calculatedAmount = priceAfterDiscount * quantity;
  const storedTotal = Number(product.total ?? 0);
  const amount =
    storedTotal > 0 && Math.abs(storedTotal - calculatedAmount) < 0.02
      ? storedTotal
      : calculatedAmount;
  const gstRate = Number(product.gstRate ?? product.gstPercent ?? fallbackGstRate);
  const cgstPercent = gstRate / 2;
  const sgstPercent = gstRate / 2;
  const cgst = (amount * cgstPercent) / 100;
  const sgst = (amount * sgstPercent) / 100;
  const net = amount + cgst + sgst;

  return {
    quantity,
    actualPrice,
    discountPercent,
    discountPrice,
    priceAfterDiscount,
    amount,
    gstRate,
    cgstPercent,
    sgstPercent,
    cgst,
    sgst,
    net,
  };
}

function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function sumProductLinePricing(
  products: Record<string, unknown>[] = [],
  fallbackGstRate = 0
) {
  return products.reduce(
    (acc, product) => {
      const line = resolveProductLinePricing(product, fallbackGstRate);
      const actualAmount = line.actualPrice * line.quantity;
      acc.totalActualPrice += actualAmount;
      acc.totalDiscountPrice += line.discountPrice * line.quantity;
      acc.totalDiscountAmount += actualAmount - line.amount;
      acc.totalNet += line.net;
      return acc;
    },
    {
      totalActualPrice: 0,
      totalDiscountPrice: 0,
      totalDiscountAmount: 0,
      totalNet: 0,
    }
  );
}

/**
 * Bills store an invoice-level discount amount separately from line-item %.
 * Spread that amount across products so Disc %, Disc Price, and GST totals match the bill.
 */
export function applyBillLevelDiscountToProducts(
  products: Record<string, unknown>[] = [],
  billDiscountAmount = 0,
  fallbackGstRate = 0
): Record<string, unknown>[] {
  if (!products.length) return products;
  const extraDiscount = roundMoney(billDiscountAmount);
  if (extraDiscount <= 0) return products;

  const lines = products.map((product) =>
    resolveProductLinePricing(product, fallbackGstRate)
  );
  const taxableBase = roundMoney(
    lines.reduce((sum, line) => sum + line.amount, 0)
  );
  if (taxableBase <= 0) return products;

  const extraClamped = Math.min(extraDiscount, taxableBase);
  let remaining = extraClamped;

  return products.map((product, index) => {
    const line = lines[index];
    const isLast = index === products.length - 1;
    const share = isLast
      ? remaining
      : roundMoney((line.amount / taxableBase) * extraClamped);
    remaining = roundMoney(remaining - share);

    const actualAmount = roundMoney(line.actualPrice * line.quantity);
    const newAmount = Math.max(0, roundMoney(line.amount - share));
    const newDiscountPercent =
      actualAmount > 0
        ? Math.min(100, Math.max(0, ((actualAmount - newAmount) / actualAmount) * 100))
        : 0;

    return {
      ...product,
      discount: newDiscountPercent,
      discountPercent: newDiscountPercent,
      total: newAmount,
    };
  });
}

export function parseBillProducts(products: unknown): Record<string, unknown>[] {
  if (Array.isArray(products)) return products as Record<string, unknown>[];
  if (typeof products === "string" && products.trim()) {
    try {
      const parsed = JSON.parse(products);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * bill.discount is either extra-only (legacy) or line + extra (newer saves).
 * Return only the extra amount so it is not applied twice on top of line discounts.
 */
export function resolveExtraBillDiscount(
  products: Record<string, unknown>[] = [],
  storedDiscount = 0,
  fallbackGstRate = 0
): number {
  const stored = roundMoney(storedDiscount);
  if (stored <= 0) return 0;

  const lineDiscount = roundMoney(
    sumProductLinePricing(products, fallbackGstRate).totalDiscountAmount
  );

  if (Math.abs(stored - lineDiscount) <= 0.02) return 0;
  if (stored > lineDiscount) return roundMoney(stored - lineDiscount);
  return stored;
}

export function getBillProductsWithDiscounts(
  bill: Record<string, unknown> = {},
  fallbackGstRate = 0
): Record<string, unknown>[] {
  const products = parseBillProducts(bill.products);
  const extra = resolveExtraBillDiscount(
    products,
    Number(bill.discount) || 0,
    fallbackGstRate
  );
  return applyBillLevelDiscountToProducts(products, extra, fallbackGstRate);
}

export function resolveBillListPricing(bill: Record<string, unknown> = {}) {
  const products = parseBillProducts(bill.products);
  const storedSubtotal = Number(bill.subtotal) || 0;
  const storedDiscount = Number(bill.discount) || 0;
  const tax = Number(bill.tax) || 0;
  const storedTotal = Number(bill.total) || 0;
  const fallbackGstRate = Number(bill.taxPercent) || 0;

  if (!products.length) {
    return {
      subtotal: storedSubtotal,
      discount: storedDiscount,
      tax,
      total: storedTotal,
    };
  }

  const discountedProducts = getBillProductsWithDiscounts(bill, fallbackGstRate);
  const totals = sumProductLinePricing(discountedProducts, fallbackGstRate);
  const subtotal = roundMoney(totals.totalActualPrice);
  const discount = roundMoney(totals.totalDiscountAmount);

  return {
    subtotal: subtotal > 0 ? subtotal : storedSubtotal,
    discount,
    tax,
    total: roundMoney(Math.max(0, (subtotal > 0 ? subtotal : storedSubtotal) - discount + tax)),
  };
}

export function productTableIncludesGstSplit(html = ""): boolean {
  const tableMatch = html.match(
    /<table[^>]*class=["'][^"']*product-table[^"']*["'][^>]*>[\s\S]*?<\/table>/i
  );
  const source = tableMatch?.[0] || html;
  return /<th[^>]*>\s*CGST/i.test(source);
}

export function upgradeInvoiceFormatHtml(html = ""): string {
  if (!html) return html;
  let next = html;

  if (!/<th[^>]*>\s*Actual\s*Price/i.test(next)) {
    next = next.replace(
      /<th([^>]*)>\s*(?:Rate|UNIT\s*PRICE|Unit\s*Price)\s*<\/th>/gi,
      "<th$1>Actual Price</th><th$1>Disc %</th><th$1>Disc Price</th>"
    );
  }

  next = next.replace(/<table[\s\S]*?<\/table>/gi, (table) => {
    const isTotalsTable =
      /Taxable Amount/i.test(table) &&
      /Total Amount/i.test(table) &&
      !/GST\s*%/i.test(table);
    if (!isTotalsTable) return table;

    let updatedTable = table;
    if (!/Total Actual Price/i.test(updatedTable)) {
      updatedTable = updatedTable.replace(
        /(<tr>\s*<td>\s*Taxable Amount\s*:?\s*<\/td>)/i,
        '<tr><td>Total Actual Price</td><td class="text-right">{{totalActualPrice}}</td></tr>$1'
      );
    }
    if (!/Total Discount Price/i.test(updatedTable)) {
      updatedTable = updatedTable.replace(
        /(<tr>\s*<td>\s*Taxable Amount\s*:?\s*<\/td>)/i,
        '<tr><td>Total Discount Price</td><td class="text-right">{{totalDiscountPrice}}</td></tr>$1'
      );
    }
    return updatedTable;
  });

  if (!/Total Actual Price/i.test(next)) {
    next = next.replace(
      /(<div[^>]*>\s*<span[^>]*>\s*Subtotal:\s*<\/span>)/i,
      `<div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
          <span style="font-size: 14px; color: #666;">Total Actual Price:</span>
          <span style="font-size: 14px; font-weight: bold;">{{totalActualPrice}}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
          <span style="font-size: 14px; color: #666;">Total Discount Price:</span>
          <span style="font-size: 14px; font-weight: bold;">{{totalDiscountPrice}}</span>
        </div>
        $1`
    );
  }

  next = applyProductTableFontSize(next);

  next = next.replace(/<table[\s\S]*?<\/table>/gi, (table) => {
    const isProductTable =
      /class=["'][^"']*product-table/i.test(table) ||
      /<th[^>]*>\s*HSN/i.test(table) ||
      /<th[^>]*>\s*Actual\s*Price/i.test(table);
    if (!isProductTable) return table;
    return table.replace(
      /<th([^>]*)>\s*(?:Product(?:\s*Name)?|ITEM)\s*<\/th>/gi,
      "<th$1>Product Code</th>"
    );
  });

  return next;
}

function applyProductTableFontSize(html: string): string {
  if (!html) return html;
  let next = html;
  next = next.replace(
    /\.product-table\s+th\s*\{([^}]*)font-size\s*:\s*[\d.]+px/gi,
    ".product-table th {$1font-size: 14px"
  );
  next = next.replace(
    /\.product-table\s+td\s*\{([^}]*)font-size\s*:\s*[\d.]+px/gi,
    ".product-table td {$1font-size: 14px"
  );
  if (
    /\.product-table\s+td\s*\{/i.test(next) &&
    !/\.product-table\s+td\s*\{[^}]*font-size\s*:\s*14px/i.test(next)
  ) {
    next = next.replace(/\.product-table\s+td\s*\{/i, ".product-table td { font-size: 14px; ");
  }
  if (/\.product-table\s+th\s*\{/i.test(next) && !/\.product-table\s+td\s*\{/i.test(next)) {
    next = next.replace(
      /(\.product-table\s+th\s*\{[^}]*\})/i,
      "$1\n  .product-table td { font-size: 14px; }"
    );
  }
  return next;
}

export function invoiceFormatNeedsUpgrade(format: {
  template?: string;
  headerTemplate?: string;
  footerTemplate?: string;
} = {}): boolean {
  const html = `${format.template || ""}${format.headerTemplate || ""}${format.footerTemplate || ""}`;
  if (!html.trim()) return false;
  const upgraded = upgradeInvoiceFormatHtml(html);
  return upgraded !== html;
}

export function patchProductTableHeaders(html = ""): string {
  return upgradeInvoiceFormatHtml(html);
}

export function patchInvoiceTotalsTable(
  html = "",
  totals?: { totalActualPrice: string; totalDiscountPrice: string }
): string {
  let next = upgradeInvoiceFormatHtml(html);
  if (totals) {
    next = next
      .replace(/\{\{\s*totalActualPrice\s*\}\}/gi, totals.totalActualPrice)
      .replace(/\{\{\s*totalDiscountPrice\s*\}\}/gi, totals.totalDiscountPrice);
  }
  return next;
}

export function formatBillProductSize(product: Record<string, unknown> = {}): string {
  const raw = String(product.size ?? product.selectedSize ?? "").trim();
  if (!raw) return "";
  return formatVariantLabel(raw).trim();
}

export type ProductCodeCatalogItem = {
  id?: number | string;
  productSku?: string;
  name?: string;
};

export function formatBillProductCode(
  product: Record<string, unknown> = {},
  index = 0,
  catalog: ProductCodeCatalogItem[] = []
): string {
  const direct = String(
    product.productSku ?? product.sku ?? product.productCode ?? ""
  ).trim();
  if (direct) return direct;

  const productId = Number(product.productId ?? 0);
  const name = String(product.productName ?? product.name ?? "").trim().toLowerCase();
  const match = catalog.find((item) => {
    if (productId && Number(item.id) === productId) return true;
    const itemName = String(item.name ?? "").trim().toLowerCase();
    return Boolean(name && itemName && itemName === name);
  });
  if (match) {
    const sku = String(match.productSku ?? "").trim();
    if (sku) return sku;
    if (match.id != null && String(match.id).trim() !== "") {
      return `SKU-${match.id}`;
    }
  }

  if (productId) return `SKU-${productId}`;
  return String(product.productName ?? product.name ?? "").trim() || `Product ${index + 1}`;
}

export function attachBillProductCodes(
  products: Record<string, unknown>[] = [],
  catalog: ProductCodeCatalogItem[] = []
): Record<string, unknown>[] {
  return products.map((product, index) => ({
    ...product,
    productSku: formatBillProductCode(product, index, catalog),
  }));
}

export function formatBillProductDisplayName(
  product: Record<string, unknown> = {},
  index = 0
): string {
  return formatBillProductCode(product, index);
}

export function buildGstProductRowHtml(
  product: Record<string, unknown>,
  index: number,
  fallbackGstRate = 0,
  includeGstSplit = true
): string {
  const productName = formatBillProductCode(product, index);
  const sizeLabel = formatBillProductSize(product);
  const hsnSac = String(product.hsnSac ?? product.hsn ?? product.sac ?? "");
  const uom = String(product.uom ?? product.unit ?? "NOS");
  const line = resolveProductLinePricing(product, fallbackGstRate);
  const gstCells = includeGstSplit
    ? `
      <td>${line.cgstPercent.toFixed(1)}</td>
      <td>${line.cgst.toFixed(2)}</td>
      <td>${line.sgstPercent.toFixed(1)}</td>
      <td>${line.sgst.toFixed(2)}</td>`
    : "";

  return `
    <tr>
      <td>${index + 1}</td>
      <td class="text-left">${productName}</td>
      <td>${sizeLabel ? sizeLabel.toUpperCase() : "-"}</td>
      <td>${hsnSac}</td>
      <td>${uom}</td>
      <td>${line.quantity}</td>
      <td>${line.actualPrice.toFixed(2)}</td>
      <td>${line.discountPercent.toFixed(2)}</td>
      <td>${line.discountPrice.toFixed(2)}</td>
      <td>${line.amount.toFixed(2)}</td>
      ${gstCells}
      <td>${line.net.toFixed(2)}</td>
    </tr>
  `;
}

export function buildGstProductTableHtml(
  products: Record<string, unknown>[],
  fallbackGstRate = 0,
  includeGstSplit = true
): string {
  if (!products.length) {
    return "<p>No products found</p>";
  }

  const gstHeaders = includeGstSplit
    ? `
        <th>CGST%</th>
        <th>CGST</th>
        <th>SGST%</th>
        <th>SGST</th>`
    : "";

  const productRows = products
    .map((product, index) =>
      buildGstProductRowHtml(product, index, fallbackGstRate, includeGstSplit)
    )
    .join("");

  return `
  <table class="product-table" style="font-size: 14px;">
    <thead>
      <tr>
        <th width="20px">S No</th>
        <th width="180px">Product Code</th>
        <th>Size</th>
        <th>HSN/SAC</th>
        <th>UOM</th>
        <th>Qty</th>
        <th>Actual Price</th>
        <th>Disc %</th>
        <th>Disc Price</th>
        <th>Amt</th>
        ${gstHeaders}
        <th>Net</th>
      </tr>
    </thead>
    <tbody>
      ${productRows}
    </tbody>
  </table>`;
}

export function replaceInvoiceProductTable(
  html = "",
  products: Record<string, unknown>[],
  fallbackGstRate = 0
): string {
  if (!html) return html;
  const includeGstSplit = productTableIncludesGstSplit(html);
  const nextTable = buildGstProductTableHtml(
    products,
    fallbackGstRate,
    includeGstSplit
  );

  let replaced = false;
  const updated = html.replace(/<table[\s\S]*?<\/table>/gi, (table) => {
    const isProductTable =
      /class=["'][^"']*product-table/i.test(table) ||
      /<th[^>]*>\s*Rate\s*<\/th>/i.test(table) ||
      /<th[^>]*>\s*UNIT\s*PRICE/i.test(table) ||
      /<th[^>]*>\s*Actual\s*Price\s*<\/th>/i.test(table);
    if (!isProductTable) return table;
    replaced = true;
    return nextTable;
  });

  return replaced ? updated : patchProductTableHeaders(html);
}
