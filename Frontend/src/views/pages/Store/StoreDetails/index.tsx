import React from "react";
import StoreHeaderCard from "../../../../Components/Card/StoreHeaderCard";
import OneDayStoreLocationBar from "../../../../Components/Card/OneDayStoreLocationBar";
import PremiumCard from "../../../../Components/Card/PremiumCard";
import RelatedProducts from "../../../../Components/Card/RelatedProducts";
import { useParams, useSearchParams } from "react-router-dom";
import {
  useLazyGetStoresProductByIDQuery,
  useGetStoresByIdQuery,
  useGetOneDayProductsQuery,
  useGetOneDaySettingsQuery,
} from "../Service.mjs";
import { useAppDispatch, useAppSelector } from "../../../../Components/Common/hooks";
import { setShoppingDeliveryMode } from "../../../../Components/Common/globalSlice";
import { recordVisit } from "../../../../utils/visitTracker.mjs";
import { NoProductsFound } from "../../NoItems/NoProductsFound";
import { ProductDetail } from "../../../../Components/DetailsModales/ProductDetail";
import { BuyCard } from "../../../../Components/Card/BuyCard";
import { Input, Select, SelectItem, Slider, Chip } from "@nextui-org/react";
import { SearchIcon } from "../../../../Components/Icons";
import "../../../../Components/style.scss";

const SORT_OPTIONS = [
  { key: "default", label: "Default" },
  { key: "name_asc", label: "Name (A–Z)" },
  { key: "name_desc", label: "Name (Z–A)" },
  { key: "price_asc", label: "Price (Low to High)" },
  { key: "price_desc", label: "Price (High to Low)" },
];

const PRODUCT_FILTER_OPTIONS = [
  { key: "all", label: "All products" },
  { key: "ecommerce", label: "E-commerce only" },
  { key: "oneday", label: "One-day delivery" },
];

const PRODUCT_FILTER_LABELS: Record<string, string> = {
  all: "All products",
  ecommerce: "E-commerce only",
  oneday: "One-day delivery",
};

const getProductName = (result: any) =>
  result?.product?.name ?? result?.product?.productName ?? "";

function isOneDayDeliveryEnabled(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function isOneDayProduct(result: any, oneDayProductIds: Set<number>) {
  const product = result?.product ?? result;
  const id = Number(product?.id);
  if (oneDayProductIds.has(id)) return true;
  return isOneDayDeliveryEnabled(product?.isOneDayEnabled);
}

const getProductPrice = (result: any) => {
  const p = result?.product;
  let price = Number(result?.price ?? p?.price ?? p?.total ?? 0) || 0;
  if (price > 0) return price;
  const map = p?.sizeUnitSizeMap;
  if (map) {
    try {
      const parsed = typeof map === "string" ? JSON.parse(map) : map;
      const prices = Object.values(parsed as Record<string, { price?: string; total?: string; grandTotal?: string }>)
        .map((s: any) => Number(s?.price ?? s?.total ?? s?.grandTotal ?? 0))
        .filter((n) => n > 0);
      if (prices.length) return Math.min(...prices);
    } catch (_) { }
  }
  return 0;
};

const StoreDetails = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [triggerProducts] = useLazyGetStoresProductByIDQuery();
  const [rawList, setRawList] = React.useState<any[]>([]);
  const [page, setPage] = React.useState(1);
  const [hasMore, setHasMore] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const sentinelRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (id) recordVisit({ storeId: Number(id) });
  }, [id]);

  const loadPage = React.useCallback(async (nextPage: number) => {
    if (!id) return;
    const limit = 20;
    setLoadingMore(true);
    try {
      const resp = await triggerProducts({ id: Number(id), page: nextPage, limit }).unwrap();
      const batch = resp?.data ?? [];
      const total = Number(resp?.count ?? 0) || 0;
      setRawList((prev) => (nextPage === 1 ? batch : [...prev, ...batch]));
      setHasMore(batch.length > 0 && nextPage * limit < total);
      setPage(nextPage);
    } finally {
      setLoadingMore(false);
    }
  }, [id, triggerProducts]);

  React.useEffect(() => {
    setRawList([]);
    setPage(1);
    setHasMore(true);
    if (id) loadPage(1);
  }, [id, loadPage]);

  React.useEffect(() => {
    if (!sentinelRef.current) return;
    const el = sentinelRef.current;
    const obs = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (first?.isIntersecting && hasMore && !loadingMore) {
          loadPage(page + 1);
        }
      },
      { rootMargin: "400px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, loadingMore, loadPage, page]);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<string>("default");
  const [filterEcommerce, setFilterEcommerce] = React.useState<string>("all");
  const [priceRange, setPriceRange] = React.useState<[number, number]>([0, 10000]);

  const dispatch = useAppDispatch();
  const shoppingDeliveryMode = useAppSelector(
    (state) => state.globalConfig.shoppingDeliveryMode
  );
  const isOneDayShopping = shoppingDeliveryMode === "oneday";

  const { data: storeData } = useGetStoresByIdQuery(Number(id), { skip: !id });
  const enabledOnStore = isOneDayDeliveryEnabled(storeData?.data?.oneDayDeliveryEnabled);
  const { data: oneDaySettings } = useGetOneDaySettingsQuery(Number(id), {
    skip: !id || enabledOnStore,
  });
  const oneDayEnabled =
    enabledOnStore ||
    isOneDayDeliveryEnabled(oneDaySettings?.data?.oneDayDeliveryEnabled);

  const { data: oneDayProductsData } = useGetOneDayProductsQuery(Number(id), {
    skip: !id || !oneDayEnabled,
  });

  const oneDayProductIds = React.useMemo(() => {
    return new Set(
      (oneDayProductsData?.data || [])
        .map((p: any) => Number(p?.id))
        .filter((pid: number) => !Number.isNaN(pid))
    );
  }, [oneDayProductsData]);

  const oneDayPriceById = React.useMemo(() => {
    const map = new Map<number, number>();
    (oneDayProductsData?.data || []).forEach((p: any) => {
      const price = p?.oneDayPrice ?? p?.displayPrice;
      const pid = Number(p?.id);
      if (!Number.isNaN(pid) && price != null && price !== "") {
        map.set(pid, Number(price));
      }
    });
    return map;
  }, [oneDayProductsData]);

  const showOneDayPrice =
    (filterEcommerce === "oneday" || isOneDayShopping) && oneDayEnabled;

  React.useEffect(() => {
    setSearchQuery("");
    setSortBy("default");
    const fromUrl = searchParams.get("delivery") === "oneday";
    const useOneDay = fromUrl || isOneDayShopping;
    setFilterEcommerce(useOneDay ? "oneday" : "all");
    if (useOneDay && oneDayEnabled) {
      dispatch(setShoppingDeliveryMode("oneday"));
    }
  }, [id, searchParams, isOneDayShopping, oneDayEnabled, dispatch]);

  React.useEffect(() => {
    if (isOneDayShopping && oneDayEnabled && searchParams.get("delivery") !== "oneday") {
      setSearchParams({ delivery: "oneday" }, { replace: true });
    }
  }, [isOneDayShopping, oneDayEnabled, id, searchParams, setSearchParams]);

  React.useEffect(() => {
    if (!oneDayEnabled && filterEcommerce === "oneday") {
      setFilterEcommerce("all");
      setSearchParams({}, { replace: true });
    }
  }, [oneDayEnabled, filterEcommerce, setSearchParams]);

  const isProductDetailsModalOpen = useAppSelector(
    (state) => state.globalConfig.isProductDetailsModalOpen
  );

  const isOpenCartModal = useAppSelector(
    (state) => state.globalConfig.isOpenCartModal
  );

  const priceBounds = React.useMemo(() => {
    const list = rawList ?? [];
    if (list.length === 0) return { min: 0, max: 10000 };
    let min = Infinity;
    let max = -Infinity;
    list.forEach((result) => {
      const p = getProductPrice(result);
      if (p < min) min = p;
      if (p > max) max = p;
    });
    if (min === Infinity) min = 0;
    if (max === -Infinity || max <= min) max = Math.max(min + 100, 10000);
    return { min: Math.floor(min), max: Math.ceil(max) };
  }, [rawList]);

  React.useEffect(() => {
    setPriceRange([priceBounds.min, priceBounds.max]);
  }, [priceBounds.min, priceBounds.max]);

  const filteredAndSortedProducts = React.useMemo(() => {
    const list = rawList ?? [];
    let filtered = list;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      filtered = filtered.filter((result) =>
        getProductName(result).toLowerCase().includes(q)
      );
    }

    if (filterEcommerce === "ecommerce") {
      filtered = filtered.filter(
        (result) => Number(result?.product?.isEnableEcommerce) === 1
      );
    }

    if ((filterEcommerce === "oneday" || isOneDayShopping) && oneDayEnabled) {
      filtered = filtered.filter((result) =>
        isOneDayProduct(result, oneDayProductIds)
      );
    }

    const [minP, maxP] = priceRange;
    filtered = filtered.filter((result) => {
      const p = getProductPrice(result);
      return p >= minP && p <= maxP;
    });

    if (sortBy !== "default") {
      filtered = [...filtered].sort((a, b) => {
        switch (sortBy) {
          case "name_asc":
            return getProductName(a).localeCompare(getProductName(b));
          case "name_desc":
            return getProductName(b).localeCompare(getProductName(a));
          case "price_asc":
            return getProductPrice(a) - getProductPrice(b);
          case "price_desc":
            return getProductPrice(b) - getProductPrice(a);
          default:
            return 0;
        }
      });
    } else {
      // Default: online-first + random (stable for this page session)
      const seed = (Number(id) || 0) ^ (Date.now() & 0x7fffffff);
      const isOnline = (r: any) => String(r?.product?.paymentMode ?? r?.paymentMode ?? "").includes("2");
      const idOf = (r: any) => Number(r?.product?.id ?? r?.id ?? 0) || 0;
      const randKey = (r: any) => ((idOf(r) * 1103515245 + seed) & 0x7fffffff) >>> 0;
      filtered = [...filtered].sort((a, b) => {
        const ao = isOnline(a) ? 1 : 0;
        const bo = isOnline(b) ? 1 : 0;
        if (ao !== bo) return bo - ao;
        return randKey(a) - randKey(b);
      });
    }

    return filtered;
  }, [rawList, searchQuery, sortBy, filterEcommerce, priceRange, oneDayProductIds, oneDayEnabled, isOneDayShopping]);

  const displayProducts = React.useMemo(() => {
    return filteredAndSortedProducts.map((result) => {
      const product = result?.product ?? result;
      const pid = Number(product?.id);
      const inOneDayCatalog = oneDayProductIds.has(pid);
      const oneDayPrice =
        product?.oneDayPrice != null && product?.oneDayPrice !== ""
          ? Number(product.oneDayPrice)
          : oneDayPriceById.get(pid);
      const isOneDay =
        inOneDayCatalog || isOneDayDeliveryEnabled(product?.isOneDayEnabled);

      if (!isOneDay && (oneDayPrice == null || Number.isNaN(oneDayPrice))) {
        return result;
      }

      const mergedProduct = {
        ...product,
        ...(isOneDay ? { isOneDayEnabled: "1" } : {}),
        ...(oneDayPrice != null && !Number.isNaN(oneDayPrice)
          ? { oneDayPrice }
          : {}),
      };

      if (!result?.product) {
        return { ...result, ...mergedProduct, product: mergedProduct };
      }
      return { ...result, product: mergedProduct };
    });
  }, [filteredAndSortedProducts, oneDayProductIds, oneDayPriceById]);

  const hasProducts = rawList?.length > 0;
  const hasFilteredResults = displayProducts.length > 0;

  const step = priceBounds.max - priceBounds.min > 1000 ? 50 : priceBounds.max - priceBounds.min > 100 ? 10 : 1;

  const applyProductFilter = (v: string) => {
    setFilterEcommerce(v);
    if (v === "oneday") {
      dispatch(setShoppingDeliveryMode("oneday"));
      setSearchParams({ delivery: "oneday" }, { replace: true });
    } else {
      if (isOneDayShopping) {
        dispatch(setShoppingDeliveryMode("standard"));
      }
      setSearchParams({}, { replace: true });
    }
  };

  const handleProductFilterChange = (keys: any) => {
    const v = (Array.from(keys)[0] as string) ?? "all";
    applyProductFilter(v);
  };

  const visibleFilterOptions = React.useMemo(
    () =>
      PRODUCT_FILTER_OPTIONS.filter(
        (opt) => opt.key !== "oneday" || oneDayEnabled
      ),
    [oneDayEnabled]
  );

  const showOneDayLocationBar =
    oneDayEnabled && (filterEcommerce === "oneday" || isOneDayShopping);

  return (
    <div>
      <StoreHeaderCard />
      {showOneDayLocationBar && id && (
        <div className="mb-2">
          <OneDayStoreLocationBar storeId={Number(id)} storeData={storeData} />
        </div>
      )}
      {hasProducts ? (
        <>
          <div
            className={`StorecardHeader rounded-2xl p-4 mb-4 mt-2 ${
              showOneDayLocationBar ? "ring-2 ring-emerald-200" : ""
            }`}
          >
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <Input
                  isClearable
                  // classNames={{ inputWrapper: "rounded-xl shadow-sm" }}
                  className="w-full sm:max-w-[280px] min-h-[50px]"
                  placeholder="Search products by name..."
                  startContent={<SearchIcon className="text-default-400" />}
                  value={searchQuery}
                  onClear={() => setSearchQuery("")}
                  onValueChange={setSearchQuery}
                  size="sm"
                  variant="bordered"
                  classNames={{
                    label: "bg-[#ffffff3b] text-black/90 dark:text-black/90",
                    input: [
                      "bg-[#ffffff3b] min-h-[50px]",
                      "text-black/90 dark:text-black/100",
                      "placeholder:text-black-100/30 dark:placeholder:text-black/10",
                      "font-normal",
                      "group-data-[has-value=true]:text-black/90",
                    ],
                    innerWrapper: "text-black/90 dark:text-black/70",
                    inputWrapper: [
                      "bg-[#ffffff3b] min-h-[50px]",
                      "dark:bg-[#ffffff3b] min-h-[50px]",
                      "backdrop-blur-xl",
                      "backdrop-saturate-50",
                      "hover:bg-[#ffffff3b]",
                      "hover:border-gray-600/10",
                      "focus-within:!bg-[#ffffff3b]",
                      "dark:hover:bg-[#ffffff3b]",
                      "dark:focus-within:!bg-[#ffffff3b]",
                      "!cursor-text",
                      "shadow-none",
                      "border-0",
                      "data-[hover=true]:bg-[#ffffff3b]",
                      "data-[hover=true]:bg-[#ffffff3b]",
                      "dark:data-[hover=true]:bg-[#ffffff3b]",
                    ],
                  }}
                />
                <Select
                  label="Sort by"
                  placeholder="Sort"
                  selectedKeys={sortBy ? [sortBy] : []}
                  onSelectionChange={(keys) => {
                    const v = Array.from(keys)[0] as string;
                    setSortBy(v ?? "default");
                  }}
                  size="sm"
                  className="max-w-[200px] min-h-[50px] border-none text-black"
                  variant="flat"
                  classNames={{
                    label: "bg-[#ffffff8a] text-black dark:text-black/90",
                    value: "text-black dark:text-black",
                    trigger: [
                      "bg-[#ffffff8a] min-h-[50px]",
                      "text-black dark:text-black/100",
                      "placeholder:text-black/90 dark:placeholder:text-black/90",
                      "font-normal",
                      "group-data-[has-value=true]:text-black",
                    ],
                    innerWrapper: "text-black/90 dark:text-black/70",
                    popoverContent: "bg-white dark:bg-white",
                    listbox: "[&_li[data-hover=true]]:bg-white [&_li[data-hover=true]]:text-black [&_li[data-selected=true]]:text-black",
                    listboxWrapper: [
                      "bg-white",
                      "dark:bg-white",
                      "backdrop-blur-xl",
                      "backdrop-saturate-50",
                      "shadow-none",
                      "border-0",
                    ],
                  }}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.key}>{opt.label}</SelectItem>
                  ))}
                </Select>
                <Select
                  label="Show"
                  placeholder="Filter"
                  selectedKeys={filterEcommerce ? [filterEcommerce] : []}
                  onSelectionChange={handleProductFilterChange}
                  size="sm"
                  className="max-w-[200px] min-h-[50px] border-none text-black"
                  variant="flat"
                  renderValue={(items) => (
                    <span className="text-black font-normal">
                      {PRODUCT_FILTER_LABELS[String(items[0]?.key)] ?? "All products"}
                    </span>
                  )}
                  classNames={{
                    label: "bg-[#ffffff8a] text-black dark:text-black/90",
                    value: "!text-black",
                    trigger: [
                      "bg-[#ffffff8a] min-h-[50px]",
                      "!text-black",
                      "data-[hover=true]:bg-[#ffffff8a]",
                      "group-data-[has-value=true]:!text-black",
                    ],
                    innerWrapper: "!text-black",
                    selectorIcon: "text-black",
                    popoverContent: "bg-white dark:bg-white",
                    listbox:
                      "[&_li]:text-black [&_li[data-hover=true]]:bg-default-100 [&_li[data-selected=true]]:text-black",
                    listboxWrapper: [
                      "bg-white",
                      "dark:bg-white",
                      "shadow-none",
                      "border-0",
                    ],
                  }}
                >
                  {visibleFilterOptions.map((opt) => (
                    <SelectItem key={opt.key} className="text-black">
                      {opt.label}
                    </SelectItem>
                  ))}
                </Select>
                <div className="w-[320px] bg-[#ffffff8a] px-3 pb-1 rounded-2xl">
                  <span className="textColortimingColor text-sm font-medium whitespace-nowrap">Price range:</span>
                  <Slider
                    size="sm"
                    step={step}
                    minValue={priceBounds.min}
                    maxValue={priceBounds.max}
                    value={priceRange}
                    onChange={(value) => setPriceRange(value as [number, number])}
                    className="max-w-full"
                    getValue={(v) => {
                      const arr = Array.isArray(v) ? v : [v];
                      return `₹${Number(arr[0]).toLocaleString()} – ₹${Number(arr[1] ?? arr[0]).toLocaleString()}`;
                    }}
                    showTooltip={true}
                    tooltipValueFormatOptions={{ style: "currency", currency: "INR", maximumFractionDigits: 0 }}
                    classNames={{ base: "gap-2", track: "rounded-full", thumb: "bg-primary", }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/40">
                <span className="text-sm font-semibold text-black/80">Quick filter:</span>
                {visibleFilterOptions.map((opt) => {
                  const active = filterEcommerce === opt.key;
                  const isOneDay = opt.key === "oneday";
                  return (
                    <Chip
                      key={opt.key}
                      size="sm"
                      variant={active ? "solid" : "flat"}
                      color={
                        active
                          ? isOneDay
                            ? "success"
                            : "primary"
                          : "default"
                      }
                      className={`cursor-pointer transition-all ${
                        active
                          ? isOneDay
                            ? "text-white shadow-md ring-2 ring-emerald-400/50"
                            : "text-white shadow-md"
                          : "text-black bg-white/80 hover:bg-white"
                      }`}
                      onClick={() => applyProductFilter(opt.key)}
                    >
                      {opt.label}
                    </Chip>
                  );
                })}
                {filterEcommerce === "oneday" && oneDayEnabled && (
                  <Chip size="sm" variant="dot" color="success" className="text-black">
                    {filteredAndSortedProducts.length} one-day product
                    {filteredAndSortedProducts.length === 1 ? "" : "s"}
                  </Chip>
                )}
              </div>

            </div>
          </div>
          {hasFilteredResults ? (
            <div className="grid xm:grid-cols-1 mm:grid-cols-1 ml:grid-cols-1 sm:grid-cols-2  md:grid-cols-3  lg:grid-cols-3  xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-5 gap-2">
              {displayProducts.map((result, index) =>
                Number(result?.product?.isEnableEcommerce) === 1 ? (
                  <PremiumCard
                    item={result}
                    key={result?.product?.id ?? index}
                    useOneDayPrice={showOneDayPrice}
                  />
                ) : (
                  <RelatedProducts
                    item={result}
                    key={result?.product?.id ?? index}
                    useOneDayPrice={showOneDayPrice}
                  />
                )
              )}
            </div>
          ) : (
            <NoProductsFound />
          )}
          <div ref={sentinelRef} className="h-10 w-full" />
          {loadingMore ? (
            <div className="w-full flex items-center justify-center py-4 text-sm text-gray-600">
              Loading more...
            </div>
          ) : null}
        </>
      ) : (
        <NoProductsFound />
      )}
      {isProductDetailsModalOpen?.isOpen && (
        <ProductDetail
          isOpen={isProductDetailsModalOpen?.isOpen}
          item={isProductDetailsModalOpen?.item}
        />
      )}

      {isOpenCartModal && <BuyCard isOpen={isOpenCartModal} />}
    </div>
  );
};

export default StoreDetails;
