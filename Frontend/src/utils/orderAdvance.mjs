export const ORDER_ADVANCE_PERCENT = 39;

export function calcOrderAdvance(grandTotal, percent = ORDER_ADVANCE_PERCENT) {
  const total = Number(grandTotal) || 0;
  const p = Number(percent) || ORDER_ADVANCE_PERCENT;
  const advance = Math.round((total * p) / 100);
  const balance = Math.max(0, total - advance);
  return { total, advance, balance, percent: p };
}

/** Split advance across line items (last line absorbs rounding). */
export function splitAdvanceAcrossLines(lines, percent = ORDER_ADVANCE_PERCENT) {
  const items = lines.map((line) => {
    const lineTotal = Number(line.lineTotal) || 0;
    const { advance, balance } = calcOrderAdvance(lineTotal, percent);
    return { ...line, lineTotal, orderAdvancePercent: percent, orderAdvanceAmount: advance, orderBalanceAmount: balance };
  });
  const totalAdvance = items.reduce((s, i) => s + i.orderAdvanceAmount, 0);
  const grandTotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const expectedAdvance = calcOrderAdvance(grandTotal, percent).advance;
  if (items.length && totalAdvance !== expectedAdvance) {
    const last = items[items.length - 1];
    const diff = expectedAdvance - totalAdvance;
    last.orderAdvanceAmount += diff;
    last.orderBalanceAmount = Math.max(0, last.lineTotal - last.orderAdvanceAmount);
  }
  return { items, totalAdvance: expectedAdvance, grandTotal, percent };
}
