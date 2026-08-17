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

export function buildGstProductRowHtml(
  product: Record<string, unknown>,
  index: number,
  fallbackGstRate = 0,
  includeGstSplit = true
): string {
  const productName =
    String(product.productName ?? product.name ?? "") || `Product ${index + 1}`;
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
        <th width="180px">Product</th>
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
