export const SHOPPING_DELIVERY_MODE_KEY = "nick_shopping_delivery_mode";
export const CART_DELIVERY_SPLIT_KEY = "nick_cart_delivery_split";

export function readShoppingDeliveryMode() {
  try {
    const v = sessionStorage.getItem(SHOPPING_DELIVERY_MODE_KEY);
    return v === "oneday" ? "oneday" : "standard";
  } catch {
    return "standard";
  }
}

export function writeShoppingDeliveryMode(mode) {
  try {
    sessionStorage.setItem(
      SHOPPING_DELIVERY_MODE_KEY,
      mode === "oneday" ? "oneday" : "standard"
    );
  } catch {
    /* ignore */
  }
}

export function isOneDayShoppingMode(mode) {
  return mode === "oneday";
}

function emptyLine() {
  return { qty: 0, price: 0 };
}

export function readCartDeliverySplit() {
  try {
    const raw = sessionStorage.getItem(CART_DELIVERY_SPLIT_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeCartDeliverySplit(split) {
  try {
    sessionStorage.setItem(CART_DELIVERY_SPLIT_KEY, JSON.stringify(split));
  } catch {
    /* ignore */
  }
}

function normalizeLine(line) {
  const qty = Math.max(0, Number(line?.qty) || 0);
  const price = Number(line?.price) || 0;
  return { qty, price };
}

export function getProductDeliverySplit(productId) {
  const pid = String(productId);
  const split = readCartDeliverySplit();
  const row = split[pid] || {};
  return {
    oneday: normalizeLine(row.oneday),
    standard: normalizeLine(row.standard),
  };
}

export function getProductDeliveryTotalQty(productId) {
  const { oneday, standard } = getProductDeliverySplit(productId);
  return oneday.qty + standard.qty;
}

export function adjustCartDeliveryQty(productId, mode, delta, price = 0) {
  const pid = String(productId);
  if (!pid) return getProductDeliverySplit(productId);
  const split = readCartDeliverySplit();
  if (!split[pid]) {
    split[pid] = { oneday: emptyLine(), standard: emptyLine() };
  }
  const key = mode === "oneday" ? "oneday" : "standard";
  const line = normalizeLine(split[pid][key]);
  const nextQty = Math.max(0, line.qty + Number(delta || 0));
  const nextPrice = Number(price) > 0 ? Number(price) : line.price;
  split[pid][key] = { qty: nextQty, price: nextPrice };

  if (split[pid].oneday.qty === 0 && split[pid].standard.qty === 0) {
    delete split[pid];
  }
  writeCartDeliverySplit(split);
  return getProductDeliverySplit(productId);
}

export function setCartDeliveryLineQty(productId, mode, qty, price = 0) {
  const pid = String(productId);
  const split = readCartDeliverySplit();
  if (!split[pid]) {
    split[pid] = { oneday: emptyLine(), standard: emptyLine() };
  }
  const key = mode === "oneday" ? "oneday" : "standard";
  split[pid][key] = {
    qty: Math.max(0, Number(qty) || 0),
    price: Number(price) > 0 ? Number(price) : normalizeLine(split[pid][key]).price,
  };
  if (split[pid].oneday.qty === 0 && split[pid].standard.qty === 0) {
    delete split[pid];
  }
  writeCartDeliverySplit(split);
}

export function removeCartDeliverySplit(productId) {
  const pid = String(productId);
  const split = readCartDeliverySplit();
  if (split[pid]) {
    delete split[pid];
    writeCartDeliverySplit(split);
  }
}

export function isOneDayCartProduct(productId) {
  return getProductDeliverySplit(productId).oneday.qty > 0;
}

export function markOneDayCartProduct(productId, price = 0) {
  adjustCartDeliveryQty(productId, "oneday", 1, price);
}

export function unmarkOneDayCartProduct(productId) {
  setCartDeliveryLineQty(productId, "oneday", 0);
}

/** Align stored split totals with cart API row (cart qty is source of truth). */
export function reconcileProductDeliverySplit(productId, cartQty, cartItem = {}) {
  const pid = String(productId);
  const qty = Math.max(0, Number(cartQty) || 0);
  let { oneday, standard } = getProductDeliverySplit(pid);
  let splitTotal = oneday.qty + standard.qty;

  if (splitTotal === 0) {
    const shoppingOneday = readShoppingDeliveryMode() === "oneday";
    const fallbackMode =
      shoppingOneday ||
      cartItem?.deliveryMode === "oneday" ||
      cartItem?.isOneDayDelivery === true ||
      cartItem?.isOneDayDelivery === 1
        ? "oneday"
        : "standard";
    const price = Number(cartItem?.price) || 0;
    if (qty > 0) {
      setCartDeliveryLineQty(pid, fallbackMode, qty, price);
    }
    return getProductDeliverySplit(pid);
  }

  if (splitTotal !== qty) {
    const diff = qty - splitTotal;
    if (diff > 0) {
      const mode =
        cartItem?.deliveryMode === "oneday" ? "oneday" : "standard";
      const price = Number(cartItem?.price) || 0;
      adjustCartDeliveryQty(pid, mode, diff, price);
    } else {
      let remaining = Math.abs(diff);
      const trimStandard = Math.min(standard.qty, remaining);
      if (trimStandard > 0) {
        setCartDeliveryLineQty(pid, "standard", standard.qty - trimStandard, standard.price);
        remaining -= trimStandard;
      }
      if (remaining > 0) {
        setCartDeliveryLineQty(
          pid,
          "oneday",
          Math.max(0, oneday.qty - remaining),
          oneday.price
        );
      }
    }
  }

  return getProductDeliverySplit(pid);
}

export function expandCartItemByDelivery(item) {
  const pid = String(item?.productId ?? "");
  if (!pid) return [item];

  const cartQty = Math.max(0, Number(item?.qty) || 0);
  const split = reconcileProductDeliverySplit(pid, cartQty, item);
  const lines = [];

  if (split.oneday.qty > 0) {
    const price = split.oneday.price || Number(item?.price) || 0;
    lines.push({
      ...item,
      qty: split.oneday.qty,
      price,
      total: split.oneday.qty * price,
      _deliveryLine: "oneday",
      _lineKey: `${pid}-oneday`,
      deliveryMode: "oneday",
      isOneDayDelivery: true,
    });
  }

  if (split.standard.qty > 0) {
    const price = split.standard.price || Number(item?.price) || 0;
    lines.push({
      ...item,
      qty: split.standard.qty,
      price,
      total: split.standard.qty * price,
      _deliveryLine: "standard",
      _lineKey: `${pid}-standard`,
      deliveryMode: "standard",
      isOneDayDelivery: false,
    });
  }

  if (!lines.length && cartQty > 0) {
    const mode =
      item?.deliveryMode === "oneday" || item?.isOneDayDelivery ? "oneday" : "standard";
    lines.push({
      ...item,
      _deliveryLine: mode,
      _lineKey: `${pid}-${mode}`,
      deliveryMode: mode,
    });
  }

  return lines;
}

export function expandCartByDelivery(cartItems = []) {
  return (cartItems || []).flatMap((item) => expandCartItemByDelivery(item));
}
