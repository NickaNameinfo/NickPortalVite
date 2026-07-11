function isTruthyFlag(value) {
  return value === true || value === "true" || value === 1 || value === "1";
}

export function getStoreViewFilter(pathname) {
  const segment = String(pathname || "").replace(/^\//, "").split("/")[0];
  if (segment === "ServiceStore") return "service";
  if (segment === "OndaysStore") return "oneday";
  if (segment === "RentalStores") return "rental";
  return null;
}

export function isOneDayStore(store) {
  if (!store) return false;
  return (
    isTruthyFlag(store.oneDayDeliveryEnabled) ||
    isTruthyFlag(store.oneDayEnabled) ||
    isTruthyFlag(store.hasOneDayDelivery) ||
    isTruthyFlag(store.menuPermissions?.OneDayDelivery)
  );
}

export function isServiceProduct(product) {
  const p = product?.product ?? product;
  if (!p) return false;
  if (String(p.serviceType || "").toLowerCase() === "service") return true;
  return isTruthyFlag(p.isBooking);
}

export function productMatchesCategories(product, categoryIds) {
  if (!categoryIds?.length) return true;
  const p = product?.product ?? product;
  const cat = String(p?.categoryId ?? p?.categoryid ?? p?.catId ?? "");
  return categoryIds.some((id) => String(id) === cat);
}

export function storeHasServiceProduct(products, categoryIds = []) {
  return (products || []).some(
    (item) => isServiceProduct(item) && productMatchesCategories(item, categoryIds)
  );
}

export function isServiceStore(store) {
  if (!store) return false;
  const storeType = String(store.storeType || store.storetype || "").toLowerCase();
  return (
    storeType === "service" ||
    isTruthyFlag(store.isServiceStore) ||
    isTruthyFlag(store.serviceStoreEnabled) ||
    isTruthyFlag(store.hasService) ||
    isTruthyFlag(store.menuPermissions?.ServiceStore)
  );
}

export function isRentalStore(store) {
  if (!store) return false;
  const storeType = String(store.storeType || store.storetype || "").toLowerCase();
  return (
    storeType === "rental" ||
    isTruthyFlag(store.rentalEnabled) ||
    isTruthyFlag(store.isRentalStore) ||
    isTruthyFlag(store.rentalStoreEnabled) ||
    isTruthyFlag(store.hasRental) ||
    isTruthyFlag(store.menuPermissions?.RentalStore)
  );
}

export function filterStoresByView(stores, viewFilter) {
  if (!viewFilter) return stores;
  return (stores || []).filter((store) => {
    if (viewFilter === "oneday") return isOneDayStore(store);
    if (viewFilter === "service") return isServiceStore(store);
    if (viewFilter === "rental") return isRentalStore(store);
    return true;
  });
}
