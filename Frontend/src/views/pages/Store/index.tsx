import React from "react";
import { useLocation } from "react-router-dom";
import StoreCard from "../../../Components/Card/StoreCard";
import {
  filterStoresByView,
  getStoreViewFilter,
  isOneDayStore,
  isServiceProduct,
  isServiceStore,
  isRentalStore,
  storeHasServiceProduct,
} from "../../../utils/storeViewFilters.mjs";
import {
  useGetStoresByOpenStoreQuery,
  useLazyGetStoresQuery,
  useLazyGetStoresByCategoryQuery,
  useLazyGetStoresByFiltersQuery,
  useLazyGetStoresByPaymentTypeQuery,
  useLazyGetOneDaySettingsQuery,
  useLazyGetRentalSettingsQuery,
  useLazyGetStoresProductByIDQuery,
} from "./Service.mjs";
import {
  useAppDispatch,
  useAppSelector,
} from "../../../Components/Common/hooks";
import {
  onResetModals,
  onUpdateCartModal,
  onUpdateProductDetailsModal,
  onUpdateStoreList,
} from "../../../Components/Common/globalSlice";

const Store = () => {
  const location = useLocation();
  const storeViewFilter = React.useMemo(
    () => getStoreViewFilter(location.pathname),
    [location.pathname]
  );
  const dispatch = useAppDispatch();
  const globalSearch = useAppSelector(
    (state) => state.globalConfig.globalSearch
  );
  const globalCategorySearch = useAppSelector(
    (state) => state.globalConfig.globalCategorySearch
  );
  const gloablSearchByPayment = useAppSelector(
    (state) => state.globalConfig.gloablSearchByPayment
  );
  const onSearchOpenStore = useAppSelector(
    (state) => state.globalConfig.onSearchOpenStore
  );

  const {
    data: storesByOpenStore,
    error: storesByOpenStoreError,
    refetch: storesByOpenStoreRefetch,
  } = useGetStoresByOpenStoreQuery({ refetchOnMountOrArgChange: true });

  const [triggerAll] = useLazyGetStoresQuery();
  const [triggerCategory] = useLazyGetStoresByCategoryQuery();
  const [triggerSearch] = useLazyGetStoresByFiltersQuery();
  const [triggerPayment] = useLazyGetStoresByPaymentTypeQuery();
  const [fetchOneDaySettings] = useLazyGetOneDaySettingsQuery();
  const [fetchRentalSettings] = useLazyGetRentalSettingsQuery();
  const [fetchStoreProducts] = useLazyGetStoresProductByIDQuery();

  const [items, setItems] = React.useState<any[]>([]);
  const [oneDayStoreIds, setOneDayStoreIds] = React.useState<Set<number>>(new Set());
  const [rentalStoreIds, setRentalStoreIds] = React.useState<Set<number>>(new Set());
  const [serviceStoreIds, setServiceStoreIds] = React.useState<Set<number>>(new Set());
  const [loadingViewIds, setLoadingViewIds] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [hasMore, setHasMore] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const sentinelRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    dispatch(onResetModals());
  }, []);

  React.useEffect(() => {
    dispatch(onUpdateStoreList(items));
  }, [items]);

  React.useEffect(() => {
    if (storeViewFilter !== "oneday") {
      setOneDayStoreIds(new Set());
      return;
    }

    const activeItems = (items || []).filter((s: any) => s?.status === 1);
    if (!activeItems.length) {
      setOneDayStoreIds(new Set());
      return;
    }

    let cancelled = false;
    const resolveOneDayStores = async () => {
      setLoadingViewIds(true);
      try {
        const ids = new Set<number>();
        const toCheck: number[] = [];

        for (const store of activeItems) {
          const sid = Number(store?.id);
          if (!sid) continue;
          if (isOneDayStore(store)) ids.add(sid);
          else toCheck.push(sid);
        }

        await Promise.all(
          toCheck.map(async (sid) => {
            try {
              const res: any = await fetchOneDaySettings(sid).unwrap();
              const enabled = res?.data?.oneDayDeliveryEnabled;
              if (
                enabled === true ||
                enabled === 1 ||
                enabled === "1" ||
                enabled === "true"
              ) {
                ids.add(sid);
              }
            } catch {
              // no one-day settings for this store
            }
          })
        );

        if (!cancelled) setOneDayStoreIds(ids);
      } finally {
        if (!cancelled) setLoadingViewIds(false);
      }
    };

    resolveOneDayStores();
    return () => {
      cancelled = true;
    };
  }, [storeViewFilter, items, fetchOneDaySettings]);

  React.useEffect(() => {
    if (storeViewFilter !== "rental") {
      setRentalStoreIds(new Set());
      return;
    }

    const activeItems = (items || []).filter((s: any) => s?.status === 1);
    if (!activeItems.length) {
      setRentalStoreIds(new Set());
      return;
    }

    let cancelled = false;
    const resolveRentalStores = async () => {
      setLoadingViewIds(true);
      try {
        const ids = new Set<number>();
        const toCheck: number[] = [];

        for (const store of activeItems) {
          const sid = Number(store?.id);
          if (!sid) continue;
          if (isRentalStore(store)) ids.add(sid);
          else toCheck.push(sid);
        }

        await Promise.all(
          toCheck.map(async (sid) => {
            try {
              const res: any = await fetchRentalSettings(sid).unwrap();
              const enabled = res?.data?.rentalEnabled;
              if (
                enabled === true ||
                enabled === 1 ||
                enabled === "1" ||
                enabled === "true"
              ) {
                ids.add(sid);
              }
            } catch {
              // no rental settings for this store
            }
          })
        );

        if (!cancelled) setRentalStoreIds(ids);
      } finally {
        if (!cancelled) setLoadingViewIds(false);
      }
    };

    resolveRentalStores();
    return () => {
      cancelled = true;
    };
  }, [storeViewFilter, items, fetchRentalSettings]);

  React.useEffect(() => {
    if (storeViewFilter !== "service") {
      setServiceStoreIds(new Set());
      return;
    }

    const activeItems = (items || []).filter((s: any) => s?.status === 1);
    if (!activeItems.length) {
      setServiceStoreIds(new Set());
      return;
    }

    const categoryIds = globalCategorySearch
      ? String(globalCategorySearch)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    let cancelled = false;
    const resolveServiceStores = async () => {
      setLoadingViewIds(true);
      try {
        const ids = new Set<number>();

        await Promise.all(
          activeItems.map(async (store: any) => {
            const sid = Number(store?.id);
            if (!sid) return;
            if (isServiceStore(store)) {
              ids.add(sid);
              return;
            }
            try {
              const res: any = await fetchStoreProducts({
                id: sid,
                page: 1,
                limit: 200,
              }).unwrap();
              const products = res?.data ?? [];
              const hasService = categoryIds.length
                ? products.some((item: any) => isServiceProduct(item))
                : storeHasServiceProduct(products, categoryIds);
              if (hasService) {
                ids.add(sid);
              }
            } catch {
              // could not load products for store
            }
          })
        );

        if (!cancelled) setServiceStoreIds(ids);
      } finally {
        if (!cancelled) setLoadingViewIds(false);
      }
    };

    resolveServiceStores();
    return () => {
      cancelled = true;
    };
  }, [storeViewFilter, items, globalCategorySearch, fetchStoreProducts]);

  const mode = React.useMemo(() => {
    if (onSearchOpenStore) return "open";
    if (globalSearch) return "search";
    if (globalCategorySearch) return "category";
    if (gloablSearchByPayment) return "payment";
    return "all";
  }, [onSearchOpenStore, globalSearch, globalCategorySearch, gloablSearchByPayment]);

  const resetAndLoad = React.useCallback(() => {
    setItems([]);
    setPage(1);
    setHasMore(true);
  }, []);

  const loadPage = React.useCallback(async (nextPage: number) => {
    const limit = 20;
    if (mode === "open") {
      const list = storesByOpenStore?.data ?? [];
      setItems(list);
      setHasMore(false);
      return;
    }

    setLoadingMore(true);
    try {
      let resp: any;
      if (mode === "search") {
        resp = await triggerSearch({ query: globalSearch, page: nextPage, limit }).unwrap();
      } else if (mode === "category") {
        const categoryIds = String(globalCategorySearch || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

        if (categoryIds.length <= 1) {
          resp = await triggerCategory({
            id: globalCategorySearch,
            page: nextPage,
            limit,
          }).unwrap();
        } else {
          const responses = await Promise.all(
            categoryIds.map((catId) =>
              triggerCategory({ id: catId, page: nextPage, limit }).unwrap()
            )
          );
          const storeMap = new Map<string, any>();
          for (const r of responses) {
            (r?.data ?? []).forEach((store: any) => {
              if (store?.id != null) storeMap.set(String(store.id), store);
            });
          }
          resp = {
            data: Array.from(storeMap.values()),
            count: storeMap.size,
          };
        }
      } else if (mode === "payment") {
        resp = await triggerPayment({ query: gloablSearchByPayment, page: nextPage, limit }).unwrap();
      } else {
        resp = await triggerAll({ page: nextPage, limit }).unwrap();
      }

      const batch = resp?.data ?? [];
      const total = Number(resp?.count ?? 0) || 0;
      setItems((prev) => (nextPage === 1 ? batch : [...prev, ...batch]));
      setHasMore(batch.length > 0 && nextPage * limit < total);
      setPage(nextPage);
    } finally {
      setLoadingMore(false);
    }
  }, [mode, triggerAll, triggerCategory, triggerSearch, triggerPayment, globalSearch, globalCategorySearch, gloablSearchByPayment, storesByOpenStore]);

  React.useEffect(() => {
    resetAndLoad();
  }, [resetAndLoad, mode, globalCategorySearch, globalSearch, gloablSearchByPayment, onSearchOpenStore]);

  React.useEffect(() => {
    loadPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, globalCategorySearch, globalSearch, gloablSearchByPayment, onSearchOpenStore]);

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

  const displayItems = React.useMemo(() => {
    const activeStores = (items || []).filter((item) => item?.status === 1);
    if (storeViewFilter === "oneday") {
      return activeStores.filter((store) => {
        const sid = Number(store?.id);
        return isOneDayStore(store) || oneDayStoreIds.has(sid);
      });
    }
    if (storeViewFilter === "service") {
      return activeStores.filter((store) => {
        const sid = Number(store?.id);
        return isServiceStore(store) || serviceStoreIds.has(sid);
      });
    }
    if (storeViewFilter === "rental") {
      return activeStores.filter((store) => {
        const sid = Number(store?.id);
        return isRentalStore(store) || rentalStoreIds.has(sid);
      });
    }
    return filterStoresByView(activeStores, storeViewFilter);
  }, [items, storeViewFilter, oneDayStoreIds, rentalStoreIds, serviceStoreIds]);

  const isLoading =
    loadingMore ||
    ((storeViewFilter === "oneday" ||
      storeViewFilter === "service" ||
      storeViewFilter === "rental") &&
      loadingViewIds);

  return (
    <>
      <div className="grid mm:grid-cols-2 ml:grid-cols-2 sm:grid-cols-4  md:grid-cols-4  lg:grid-cols-4  xl:grid-cols-4 2xl:grid-cols-4 3xl:grid-cols-4 gap-2 mt-2">
        {displayItems?.map((item, index) => {
          return (
            <StoreCard
              item={item}
              key={item?.id ?? index}
              oneDayMode={storeViewFilter === "oneday"}
              rentalMode={storeViewFilter === "rental"}
            />
          );
        })}
      </div>
      <div ref={sentinelRef} className="h-10 w-full" />
      {isLoading ? (
        <div className="w-full flex items-center justify-center py-4 text-sm text-gray-600">
          Loading...
        </div>
      ) : null}
      {!isLoading && displayItems.length === 0 ? (
        <div className="w-full flex items-center justify-center py-8 text-sm text-gray-600">
          No stores found for the selected filters.
        </div>
      ) : null}
    </>
  );
};

export default Store;
