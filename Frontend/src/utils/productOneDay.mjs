export function isTruthyOneDayFlag(value) {
  return (
    value === true ||
    value === 1 ||
    value === "1" ||
    value === "true"
  );
}

export function isOneDayProductItem(item) {
  const product = item?.product ?? item;
  if (!product) return false;

  const enabled = product.isOneDayEnabled;
  if (isTruthyOneDayFlag(enabled)) {
    return true;
  }

  const oneDayPrice = Number(product.oneDayPrice);
  return oneDayPrice > 0;
}

export function isOneDayTrialOnlyProduct(item) {
  const product = item?.product ?? item;
  if (!product) return false;
  if (!isTruthyOneDayFlag(product.oneDayTrialOnly)) return false;
  return isOneDayProductItem(product) || isTruthyOneDayFlag(product.isOneDayEnabled);
}

export function resolveOneDayTrialPrice(item) {
  const product = item?.product ?? item;
  if (!product) return 0;
  const trial = Number(product.oneDayTrialPrice);
  return Number.isFinite(trial) && trial >= 0 ? trial : 0;
}

/** Unit price for a one-day cart line (trial-only uses trial price, may be 0). */
export function resolveOneDayLinePrice(item) {
  const product = item?.product ?? item;
  if (!product) return null;

  if (isOneDayTrialOnlyProduct(product)) {
    return resolveOneDayTrialPrice(product);
  }

  const oneDay = Number(product.oneDayPrice);
  return oneDay > 0 ? oneDay : null;
}
