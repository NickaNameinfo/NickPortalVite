import {
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
  Divider,
  useDisclosure,
  Tooltip,
  User,
  ModalFooter,
  Button,
  ScrollShadow,
  Radio,
  RadioGroup,
  Input,
  Chip,
} from "@nextui-org/react";
import React, { useEffect, useState } from "react";
import {
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  getKeyValue,
} from "@nextui-org/react";
import { IconDelete, IconInfo, IconLocation, ModalCloseIcon } from "../Icons";
import {
  findMatchingVariantKey,
  formatVariantLabel,
  parseVariantKey,
} from "../../utils/sizeVariantHelpers";
import { useBoolean } from "../Common/CustomHooks";
import { useAppDispatch, useAppSelector } from "../Common/hooks";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { onRefreshCart, onUpdateCartModal, onUpdateProductDetailsModal } from "../Common/globalSlice";
import {
  useGetCartByOrderIdQuery,
  useUpdateCartMutation,
  useDeleteCartItemMutation,
  useAddOrderMutation,
  useUpdateAddressMutation,
  useGetAddressesByCustIdQuery,
  useAddAddressMutation,
  useAddPyamentMutation,
  useAddOrderlistMutation,
  useUpdateProductMutation,
  useGetStoresByIdQuery,
  useGetStoresByIdsMutation,
  useLazyShiprocketServiceabilityQuery,
  useLazyGetOneDayProductsQuery,
  useLazyGetOneDaySettingsQuery,
  useQuoteOneDayDeliveryMutation,
} from "../../views/pages/Store/Service.mjs";
import {
  computeClientOneDayQuote,
  getEffectiveMaxRadiusKm,
  shouldPreferClientQuote,
  haversineKm,
  resolveStoreCoordinates,
  normalizeStoreRow,
  parseCustomerLocationInput,
} from "../../utils/oneDayQuote.mjs";
import {
  isOneDayProductItem,
  isOneDayTrialOnlyProduct,
  resolveOneDayTrialPrice,
} from "../../utils/productOneDay.mjs";
import {
  isOneDayShoppingMode,
  isOneDayCartProduct,
  removeCartDeliverySplit,
  expandCartByDelivery,
  adjustCartDeliveryQty,
  getProductDeliverySplit,
  setCartDeliveryLineQty,
} from "../../utils/shoppingMode.mjs";
import { useLazyGetProductsByIdQuery } from "../../views/pages/Product/Service.mjs";
import { getAuthHeaders } from "../../utils/authHelper.mjs";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { infoData } from "../../configData";
import {
  ORDER_ADVANCE_PERCENT,
  calcOrderAdvance,
  splitAdvanceAcrossLines,
} from "../../utils/orderAdvance.mjs";
import withReactContent from "sweetalert2-react-content";
import Swal from "sweetalert2";
const columns = [
  { name: "Sl.No", uid: "id" },
  { name: "Product", uid: "photo" },
  { name: "Store", uid: "store" },
  { name: "Quantity", uid: "actions" },
  { name: "Price", uid: "price" },
  { name: "Size", uid: "size" },
];

function isTruthyOneDayFlag(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function formatDeliveryAddressLine(addr: any) {
  if (!addr) return "Please select or enter your delivery address.";
  const parts = [
    addr.fullname,
    addr.shipping,
    addr.area,
    addr.city,
    addr.district || addr.discrict,
    addr.states,
    addr.pincode ? `PIN ${addr.pincode}` : null,
    addr.phone ? `Phone: ${addr.phone}` : null,
  ].filter(Boolean);
  return parts.join(", ") || "Please complete your delivery address.";
}

function getOneDayCatalogMeta(catalog: any[] = []) {
  const ids = new Set<number>();
  const priceById = new Map<number, number>();
  catalog.forEach((p: any) => {
    const pid = Number(p?.id ?? p?.productId);
    if (!pid) return;
    ids.add(pid);
    if (isOneDayTrialOnlyProduct(p)) {
      priceById.set(pid, resolveOneDayTrialPrice(p));
      return;
    }
    const price = Number(p?.oneDayPrice ?? p?.displayPrice);
    if (!Number.isNaN(price)) priceById.set(pid, price);
  });
  return { ids, priceById };
}

function isCartItemOneDayEligible(item: any, catalog: any[] = []) {
  const pid = Number(item?.productId);
  const { ids, priceById } = getOneDayCatalogMeta(catalog);
  if (ids.has(pid)) return true;
  if (isOneDayProductItem(item)) return true;
  const oneDayPrice = priceById.get(pid);
  return oneDayPrice != null && Number(item?.price) === oneDayPrice;
}

function isCartItemMarkedOneDay(item: any) {
  return (
    item?.deliveryMode === "oneday" ||
    isTruthyOneDayFlag(item?.isOneDayDelivery) ||
    isTruthyOneDayFlag(item?.isOneDayOrder) ||
    isOneDayCartProduct(item?.productId)
  );
}

function isStoreOneDayEnabled(store: any, settingsEnabled?: boolean) {
  if (settingsEnabled) return true;
  if (!store) return false;
  return (
    isTruthyOneDayFlag(store?.oneDayDeliveryEnabled) ||
    isTruthyOneDayFlag(store?.oneDayEnabled) ||
    isTruthyOneDayFlag(store?.hasOneDayDelivery) ||
    isTruthyOneDayFlag(store?.menuPermissions?.OneDayDelivery)
  );
}

export const BuyCard = (props: any) => {
  const { isOpen, onOpen, onClose, onOpenChange } = useDisclosure();
  const [selectedPaymentMethod, setSelectedPaymentMethod] = React.useState('1');
  const [checkoutPayMode, setCheckoutPayMode] = React.useState<"advance" | "full">("advance");
  const [checkoutBatch, setCheckoutBatch] = React.useState<"one_day" | "standard">("one_day");
  const [deliveryMethod, setDeliveryMethod] = React.useState<"standard" | "one_day">("standard");
  const [oneDayDeliveryChoice, setOneDayDeliveryChoice] = React.useState<"one_day" | "standard">("one_day");
  const [oneDayQuote, setOneDayQuote] = React.useState<any>(null);
  const [oneDayCustomerLat, setOneDayCustomerLat] = React.useState<string>("");
  const [oneDayCustomerLng, setOneDayCustomerLng] = React.useState<string>("");
  const [oneDayLocationInput, setOneDayLocationInput] = React.useState<string>("");
  const [isFetchingOneDayLocation, setIsFetchingOneDayLocation] = React.useState(false);
  const [oneDayProductsByStore, setOneDayProductsByStore] = React.useState<Record<string, any[]>>({});
  const [oneDaySettingsByStore, setOneDaySettingsByStore] = React.useState<Record<string, boolean>>({});
  const [oneDaySettingsDataByStore, setOneDaySettingsDataByStore] = React.useState<Record<string, any>>({});
  const [deliveryDate, setDeliveryDate] = React.useState('');
  const [isSelectAddress, setIsSelectAddress] = useState(false);
  const onRefresh = useAppSelector((state) => state.globalConfig.onRefreshCart);
  const shoppingDeliveryMode = useAppSelector(
    (state) => state.globalConfig.shoppingDeliveryMode
  );
  const isOneDayShopping = isOneDayShoppingMode(shoppingDeliveryMode);
  const isOpenCartModal = useAppSelector(
    (state) => state.globalConfig.isOpenCartModal
  );
  const userId = getCookie("id") || localStorage.getItem("id");
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const {
    data: cart,
    error: cartError,
    refetch: cartRefetch,
  } = useGetCartByOrderIdQuery(Number(userId));
  const [updateCart] = useUpdateCartMutation();
  const [deleteCartItem] = useDeleteCartItemMutation();
  const [addOrder] = useAddOrderMutation();
  const [addPayment] = useAddPyamentMutation();
  const [addOrderlist] = useAddOrderlistMutation();
  const [updateProduct] = useUpdateProductMutation();
  const [deletId, setDeleteId] = React.useState(null);
  const [deleteLineItem, setDeleteLineItem] = React.useState<any>(null);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const MySwal = withReactContent(Swal);
  const [updateAddress] = useUpdateAddressMutation();
  const [addAddress] = useAddAddressMutation();
  const { data: addresses, refetch: refetchAddresses } = useGetAddressesByCustIdQuery(userId, { skip: !userId });
  const [addressDetails, setAddressDetails] = useState({
    fullname: "",
    phone: "",
    orderId: "",
    custId: "",
    district: "",
    city: "",
    states: "",
    area: "",
    shipping: "",
    pincode: "",
    id: "",
  });

  const [addressErrors, setAddressErrors] = useState({
    fullname: "",
    phone: "",
    district: "",
    city: "",
    states: "",
    area: "",
    shipping: "",
    pincode: "",
  });

  const [estimatedDeliveryText, setEstimatedDeliveryText] = React.useState<string>("");
  const [estimatedByStore, setEstimatedByStore] = React.useState<Record<string, string>>({});
  const [fetchServiceability, { isFetching: isFetchingServiceability }] =
    useLazyShiprocketServiceabilityQuery();
  const [fetchStoresByIds] = useGetStoresByIdsMutation();
  const [fetchProductById] = useLazyGetProductsByIdQuery();
  const [fetchOneDayProducts] = useLazyGetOneDayProductsQuery();
  const [fetchOneDaySettings] = useLazyGetOneDaySettingsQuery();
  const [quoteOneDayDelivery, { isLoading: isQuotingOneDay }] = useQuoteOneDayDeliveryMutation();

  const storeIds = React.useMemo<number[]>(() => {
    const ids: number[] = (cart?.data || [])
      .map((c: any) => Number(c.storeId ?? c.store_id))
      .filter((n: number) => Number.isFinite(n) && n > 0);
    return [...new Set<number>(ids)];
  }, [cart?.data]);

  const [storesById, setStoresById] = React.useState<Record<string, any>>({});

  React.useEffect(() => {
    const run = async () => {
      if (!storeIds.length) {
        setStoresById({});
        return;
      }
      try {
        const out = await fetchStoresByIds({ ids: storeIds }).unwrap();
        const rows = out?.data || [];
        const map: Record<string, any> = {};
        for (const r of rows) map[String(r.id)] = r;
        setStoresById(map);
      } catch {
        setStoresById({});
      }
    };
    run();
  }, [fetchStoresByIds, storeIds]);

  React.useEffect(() => {
    const load = async () => {
      const map: Record<string, any[]> = {};
      for (const sid of storeIds) {
        try {
          const res: any = await fetchOneDayProducts(Number(sid)).unwrap();
          map[String(sid)] = res?.data || [];
        } catch {
          map[String(sid)] = [];
        }
      }
      setOneDayProductsByStore(map);
    };
    if (storeIds.length) load();
    else setOneDayProductsByStore({});
  }, [storeIds, fetchOneDayProducts]);

  React.useEffect(() => {
    let cancelled = false;
    const loadSettings = async () => {
      const next: Record<string, boolean> = {};
      const dataMap: Record<string, any> = {};
      await Promise.all(
        storeIds.map(async (sid) => {
          const key = String(sid);
          const store = storesById[key];
          if (isStoreOneDayEnabled(store)) {
            next[key] = true;
          }
          try {
            const res: any = await fetchOneDaySettings(sid).unwrap();
            dataMap[key] = res?.data || null;
            next[key] =
              next[key] ||
              isTruthyOneDayFlag(res?.data?.oneDayDeliveryEnabled);
          } catch {
            if (!next[key]) next[key] = false;
            dataMap[key] = null;
          }
        })
      );
      if (!cancelled) {
        setOneDaySettingsByStore(next);
        setOneDaySettingsDataByStore(dataMap);
      }
    };
    if (storeIds.length) loadSettings();
    else setOneDaySettingsByStore({});
    return () => {
      cancelled = true;
    };
  }, [storeIds, storesById, fetchOneDaySettings]);

  const expandedCartItems = React.useMemo(
    () => expandCartByDelivery(cart?.data || []),
    [cart?.data]
  );

  const { oneDayCartItems, standardCartItems } = React.useMemo(() => {
    const oneDay: any[] = [];
    const standard: any[] = [];
    expandedCartItems.forEach((item: any) => {
      if (item?._deliveryLine === "oneday") {
        oneDay.push(item);
      } else {
        standard.push(item);
      }
    });
    return { oneDayCartItems: oneDay, standardCartItems: standard };
  }, [expandedCartItems]);

  const hasMixedCart =
    oneDayCartItems.length > 0 && standardCartItems.length > 0;

  React.useEffect(() => {
    if (oneDayCartItems.length > 0 && standardCartItems.length === 0) {
      setCheckoutBatch("one_day");
    } else if (standardCartItems.length > 0 && oneDayCartItems.length === 0) {
      setCheckoutBatch("standard");
    }
  }, [oneDayCartItems.length, standardCartItems.length]);

  const buildCheckoutLines = React.useCallback(
    (batch: "one_day" | "standard") => {
      const items = batch === "one_day" ? oneDayCartItems : standardCartItems;
      let oneDayChargeApplied = false;
      const deliveryCharge =
        batch === "one_day" ? Number(oneDayQuote?.deliveryCharge ?? 0) : 0;
      return items.map((item: any) => {
        const usesOneDay = batch === "one_day";
        const addOneDayCharge =
          usesOneDay && !oneDayChargeApplied ? deliveryCharge : 0;
        if (usesOneDay) oneDayChargeApplied = true;
        const lineTotal = Number(item?.qty * item?.price) + addOneDayCharge;
        return { item, usesOneDay, addOneDayCharge, lineTotal };
      });
    },
    [oneDayCartItems, standardCartItems, oneDayQuote?.deliveryCharge]
  );

  const oneDayCartStoreIds = React.useMemo(() => {
    const ids = oneDayCartItems
      .map((c: any) => Number(c.storeId ?? c.store_id))
      .filter((n: number) => Number.isFinite(n) && n > 0);
    return [...new Set<number>(ids)];
  }, [oneDayCartItems]);

  const oneDayEligible =
    oneDayCartItems.length > 0 && oneDayCartStoreIds.length === 1;

  const isOneDayCheckout =
    oneDayCartItems.length > 0 && oneDayDeliveryChoice === "one_day";

  const isPlacingOneDayOrder = hasMixedCart
    ? checkoutBatch === "one_day"
    : isOneDayCheckout;
  const isPlacingStandardOrder = hasMixedCart
    ? checkoutBatch === "standard"
    : standardCartItems.length > 0 && !isOneDayCheckout;

  const activeCheckoutItems = React.useMemo(
    () => (isPlacingOneDayOrder ? oneDayCartItems : standardCartItems),
    [isPlacingOneDayOrder, oneDayCartItems, standardCartItems]
  );

  const activeCheckoutBatch: "one_day" | "standard" = isPlacingOneDayOrder
    ? "one_day"
    : "standard";

  React.useEffect(() => {
    if (isOneDayShopping && oneDayCartItems.length > 0) {
      setOneDayDeliveryChoice("one_day");
    }
  }, [isOneDayShopping, oneDayCartItems.length]);

  React.useEffect(() => {
    setDeliveryMethod(isOneDayCheckout ? "one_day" : "standard");
    if (isOneDayCheckout) setSelectedPaymentMethod("3");
  }, [isOneDayCheckout]);

  React.useEffect(() => {
    if (searchParams.get("delivery") === "oneday" && oneDayCartItems.length > 0) {
      setOneDayDeliveryChoice("one_day");
    }
  }, [searchParams, oneDayCartItems.length]);

  React.useEffect(() => {
    if (
      isOpenCartModal?.isOpen &&
      oneDayCartItems.length > 0 &&
      (isOneDayShopping || searchParams.get("delivery") !== "standard")
    ) {
      setOneDayDeliveryChoice("one_day");
    }
  }, [isOpenCartModal?.isOpen, oneDayCartItems.length, searchParams, isOneDayShopping]);

  React.useEffect(() => {
    if (!oneDayCartItems.length && oneDayDeliveryChoice === "one_day" && !isOneDayShopping) {
      setOneDayDeliveryChoice("standard");
      setOneDayQuote(null);
    }
  }, [oneDayCartItems.length, oneDayDeliveryChoice, isOneDayShopping]);

  React.useEffect(() => {
    if (isOneDayCheckout && standardCartItems.length === 0) {
      setSelectedPaymentMethod("3");
    }
  }, [isOneDayCheckout, standardCartItems.length]);

  const shiprocketStoreIds = React.useMemo<number[]>(() => {
    if (!storeIds.length) return [];
    return storeIds.filter((sid) => {
      const partner = String(storesById[String(sid)]?.deliveryPartner || "").toLowerCase();
      return partner === "shiprocket";
    });
  }, [storeIds, storesById]);

  const localStoreIds = React.useMemo<number[]>(() => {
    if (!storeIds.length) return [];
    return storeIds.filter((sid) => {
      const row = storesById[String(sid)];
      if (!row) return false; // wait until store list loads
      const partner = String(row?.deliveryPartner || "").toLowerCase();
      return partner !== "shiprocket";
    });
  }, [storeIds, storesById]);

  const cartStoreId = React.useMemo(() => {
    const first = cart?.data?.[0];
    return first?.storeId ?? first?.store_id ?? null;
  }, [cart?.data]);

  const pickupStoreId = React.useMemo(() => {
    // Prefer store from cart item; fallback to route param (selected store page)
    const fromCart = cartStoreId != null ? Number(cartStoreId) : NaN;
    if (Number.isFinite(fromCart) && fromCart > 0) return fromCart;
    const fromRoute = id != null ? Number(id) : NaN;
    if (Number.isFinite(fromRoute) && fromRoute > 0) return fromRoute;
    return null;
  }, [cartStoreId, id]);

  const { data: pickupStore } = useGetStoresByIdQuery(pickupStoreId, { skip: !pickupStoreId });

  const extractPincode = (text: any) => {
    const m = String(text ?? "").match(/\b(\d{6})\b/);
    return m ? m[1] : "";
  };

  const pickupPincode = React.useMemo(() => {
    const s = pickupStore?.data;
    // Prefer pincode present in the shop/store address text (Shiprocket pickup pincode).
    const fromAddress = extractPincode(
      s?.storeaddress ||
        s?.shopaddress ||
        s?.owneraddress ||
        s?.location
    );
    if (fromAddress) return fromAddress;

    // Fallback: area zipcode (may represent a broader region, not the exact pickup pincode)
    const z = s?.areaZipcode ?? s?.zipcode ?? s?.area?.zipcode;
    if (z != null && String(z).trim() !== "") return String(z).trim();
    return "";
  }, [pickupStore]);

  const getPickupPincodeForStore = React.useCallback(
    (storeId: number | string) => {
      const s = storesById[String(storeId)];
      if (!s) return "";
      const fromAddress = extractPincode(
        s?.storeaddress || s?.shopaddress || s?.owneraddress || s?.location
      );
      if (fromAddress) return fromAddress;
      const z = s?.areaZipcode ?? s?.zipcode ?? s?.area?.zipcode;
      return z != null && String(z).trim() !== "" ? String(z).trim() : "";
    },
    [storesById]
  );

  const [selectedAddress, setSelectedAddress] = useState(null);
  const [scriptLoaded, setScriptLoaded] = React.useState(false);
  // Razorpay script loading logic (kept as is)
  React.useEffect(() => {
    
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      setScriptLoaded(true);
    };
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };

  }, []);

  React.useEffect(() => {
    cartRefetch()
    onRefresh && dispatch(onRefreshCart(false));
  }, [userId, onRefresh, isOpenCartModal]);

  React.useEffect(() => {
    if (userId) {
      setAddressDetails((prevDetails) => ({
        ...prevDetails,
        custId: userId,
      }));
    }
    if (cart?.data && cart.data.length > 0) {
      setAddressDetails((prevDetails) => ({
        ...prevDetails,
        orderId: cart.data[0].orderId,
      }));
    }
  }, [userId, cart]);

  React.useEffect(() => {
    if (addresses?.data?.length > 0) {
      setSelectedAddress(addresses.data[0]);
    }
  }, [addresses]);

  React.useEffect(() => {
    if (selectedAddress) {
      setAddressDetails({
        fullname: selectedAddress.fullname || "",
        phone: selectedAddress.phone || "",
        orderId: selectedAddress.orderId || "",
        custId: selectedAddress.custId || "",
        district: selectedAddress.district || selectedAddress.discrict || "",
        city: selectedAddress.city || "",
        states: selectedAddress.states || "",
        area: selectedAddress.area || "",
        shipping: selectedAddress.shipping || "",
        pincode: selectedAddress.pincode || "",
        id: selectedAddress.id || "",
      });
    }
  }, [selectedAddress]);

  React.useEffect(() => {
    if (userId) {
      refetchAddresses();
    }
  }, [userId]);

  const syncCartFromDeliverySplit = async (product: any) => {
    const pid = product?.productId;
    const split = getProductDeliverySplit(pid);
    const totalQty = split.oneday.qty + split.standard.qty;
    const rawCartRow = (cart?.data || []).find(
      (row: any) => Number(row?.productId) === Number(pid)
    );

    if (totalQty < 1) {
      await deleteCartItem({
        orderId: userId,
        productId: pid,
      });
      removeCartDeliverySplit(pid);
    } else {
      const apiPrice =
        split.standard.qty > 0
          ? split.standard.price
          : split.oneday.price || Number(product?.price) || Number(rawCartRow?.price);
      const remainingMode = split.oneday.qty > 0 ? "oneday" : "standard";

      await updateCart({
        productId: pid,
        name: product?.name ?? rawCartRow?.name,
        orderId: userId,
        price: apiPrice,
        total: totalQty * apiPrice,
        qty: totalQty,
        photo: product?.photo ?? rawCartRow?.photo,
        storeId: product?.storeId ?? product?.store_id ?? rawCartRow?.storeId,
        size: product?.size ?? rawCartRow?.size ?? "",
        weight: product?.weight ?? rawCartRow?.weight ?? "",
        unitSize: product?.unitSize ?? rawCartRow?.unitSize ?? "",
        ...(remainingMode === "oneday"
          ? { deliveryMode: "oneday", isOneDayDelivery: true }
          : { deliveryMode: "standard", isOneDayDelivery: false }),
      });
    }
    cartRefetch();
    dispatch(onRefreshCart(true));
  };

  const removeCartLine = async (lineItem: any) => {
    if (!lineItem?.productId) return;
    const lineMode = lineItem?._deliveryLine === "oneday" ? "oneday" : "standard";
    const lineQty = Number(lineItem?.qty) || 0;
    setCartDeliveryLineQty(
      lineItem.productId,
      lineMode,
      0,
      Number(lineItem?.price) || 0
    );
    await syncCartFromDeliverySplit(lineItem);
  };

  const handleAddCart = async (type, product) => {
    const lineMode = product?._deliveryLine === "oneday" ? "oneday" : "standard";
    const lineQty = Number(product?.qty) || 0;
    const delta = type === "add" ? 1 : -1;
    const newLineQty = lineQty + delta;

    const rawCartRow = (cart?.data || []).find(
      (row: any) => Number(row?.productId) === Number(product?.productId)
    );
    const totalCartQty = Number(rawCartRow?.qty) || lineQty;

    let availableStock = Number(product?.unitSize) || 0;

    if (product?.size && product?.sizeUnitSizeMap) {
      try {
        const sizeMap = typeof product.sizeUnitSizeMap === "string"
          ? JSON.parse(product.sizeUnitSizeMap)
          : product.sizeUnitSizeMap;
        if (sizeMap[product.size]) {
          availableStock = Number(sizeMap[product.size].unitSize) || 0;
        } else {
          const matched = findMatchingVariantKey(sizeMap, product.size);
          if (matched) {
            availableStock = Number(sizeMap[matched].unitSize) || 0;
          }
        }
      } catch (e) {
        console.warn("Failed to parse sizeUnitSizeMap for stock check:", e);
      }
    }

    if (type === "add" && totalCartQty + 1 > availableStock) {
      toast.error(`Only ${availableStock} items available in stock!`);
      return;
    }

    if (newLineQty < 1) {
      adjustCartDeliveryQty(product?.productId, lineMode, -lineQty, Number(product?.price));
    } else {
      adjustCartDeliveryQty(product?.productId, lineMode, delta, Number(product?.price));
    }

    try {
      await syncCartFromDeliverySplit(product);
      if (newLineQty >= 1) {
        toast.success(type === "add" ? "Quantity increased!" : "Quantity decreased!");
      }
    } catch (error) {
      console.log(error);
      toast.error("Failed to update cart!");
    }
  };


  // Helper function to update product unitSize (size-specific or default)
  const updateProductUnitSize = async (productId: number, quantity: number, size?: string) => {
    try {
      // Use authenticated headers for API call
      const headers = getAuthHeaders();
      const productResponse = await fetch(
        `${infoData.baseApi}/product/getProductById/${productId}`,
        {
          method: 'GET',
          headers: headers,
        }
      );

      if (!productResponse.ok) {
        console.warn(`Failed to fetch product ${productId}. Status: ${productResponse.status}`);
        return;
      }

      const productResult = await productResponse.json();
      const product = productResult?.data;

      if (!product) {
        console.warn(`Product ${productId} not found`);
        return;
      }

      // Check if product has sizeUnitSizeMap and size is provided
      if (size && size.trim() !== '' && product.sizeUnitSizeMap) {
        try {
          let sizeUnitSizeMap: Record<string, any>;
          if (typeof product.sizeUnitSizeMap === 'string') {
            sizeUnitSizeMap = JSON.parse(product.sizeUnitSizeMap);
          } else {
            sizeUnitSizeMap = product.sizeUnitSizeMap;
          }

          // Find matching size key (case-insensitive + color||size)
          let matchingSizeKey: string | null = findMatchingVariantKey(
            sizeUnitSizeMap,
            size
          );

          if (matchingSizeKey) {
            const sizeData = sizeUnitSizeMap[matchingSizeKey];
            let currentSizeUnitSize = 0;

            if (typeof sizeData === 'object' && sizeData !== null) {
              currentSizeUnitSize = Number(sizeData.unitSize) || 0;
            } else if (typeof sizeData === 'string') {
              currentSizeUnitSize = Number(sizeData) || 0;
            }

            if (currentSizeUnitSize > 0) {
              const newSizeUnitSize = currentSizeUnitSize - quantity;

              if (newSizeUnitSize < 0) {
                console.warn(`Size ${size} stock would be negative, skipping update`);
                return;
              }

              // Update the size-specific unitSize in the map
              if (typeof sizeData === 'object' && sizeData !== null) {
                const updatedSizeData = { ...sizeData };
                updatedSizeData.unitSize = newSizeUnitSize.toString();
                sizeUnitSizeMap[matchingSizeKey] = updatedSizeData;
              } else {
                sizeUnitSizeMap[matchingSizeKey] = {
                  unitSize: newSizeUnitSize.toString(),
                  price: '',
                  qty: '',
                  discount: '',
                  discountPer: '',
                  total: '',
                  grandTotal: '',
                };
              }

              // Update the product with modified sizeUnitSizeMap
              await updateProduct({
                id: productId,
                sizeUnitSizeMap: JSON.stringify(sizeUnitSizeMap),
              }).unwrap();

              console.log(`✅ Successfully updated product ${productId} size ${size} unitSize to ${newSizeUnitSize}`);
              return; // Exit early since we updated size-specific stock
            }
          }
        } catch (e) {
          console.warn(`Error parsing sizeUnitSizeMap for product ${productId}:`, e);
          // Fall through to default flow
        }
      }

      // Default flow: Update main product unitSize (if no size or sizeUnitSizeMap doesn't exist)
      const currentUnitSize = Number(product.unitSize) || 0;

      if (currentUnitSize <= 0) {
        return;
      }

      const newUnitSize = currentUnitSize - quantity;

      if (newUnitSize < 0) {
        return;
      }

      await updateProduct({
        id: productId,
        unitSize: newUnitSize.toString(),
      }).unwrap();

      console.log(`✅ Successfully updated product ${productId} unit size to ${newUnitSize}`);
    } catch (e) {
      console.error(`❌ Error updating product unitSize:`, e);
      // Don't throw error as order was successful
    }
  };

  const razorpayHandleSubmit = async (_amountInRupees, apiParams, paymentResult) => {
    try {
      const options = {
        key: infoData.razorpayKey,
        amount: paymentResult?.data?.amount,
        currency: paymentResult?.data?.currency,
        order_id: paymentResult?.data?.id,
        name: "Nickname Infotech",
        description:
          apiParams?.checkoutPayPercent >= 100
            ? "Full order payment"
            : `Order advance (${ORDER_ADVANCE_PERCENT}%)`,
        handler: function (response: any) {
          const paymentId = response.razorpay_payment_id;
          if (paymentId) {
            afterPaymentSuccess(apiParams, paymentId, paymentResult);
          } else {
            afterPaymentSuccess(apiParams, "TEMP_PAYMENT_ID_DEV", paymentResult);
          }
        },
        theme: {
          color: "#49a84c",
        },
      };
      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (error) {
      console.log(error);
    }
  };

  const afterPaymentSuccess = async (apiParams, paymentId, paymentResult) => {
    const razorpayPaymentUpdate = await addOrderlist({
      orderCreationId: apiParams?.orderId,
      razorpayPaymentId: paymentId,
      razorpayOrderId: paymentResult?.data?.id,
    });
      if (razorpayPaymentUpdate?.data?.success) {
      if (isOpenCartModal?.type === "Product") {
        const batch: "one_day" | "standard" =
          apiParams?.checkoutBatch === "standard" ? "standard" : "one_day";
        const rawLines = buildCheckoutLines(batch);
        const payPercent = apiParams?.checkoutPayPercent ?? ORDER_ADVANCE_PERCENT;
        const split = splitAdvanceAcrossLines(
          rawLines.map((line) => ({ lineTotal: line.lineTotal })),
          payPercent
        );
        const orderPromises = rawLines.map(async (line, idx) => {
          const { item, usesOneDay, addOneDayCharge, lineTotal } = line;
          const advanceLine = split.items[idx];
          const itemStoreId =
            item?.storeId ?? item?.store_id ?? apiParams?.storeId ?? id;
          const itemApiParams = {
            ...apiParams,
            storeId: itemStoreId,
            grandTotal: lineTotal,
            productIds: item?.productId,
            qty: item?.qty,
            paymentmethod: payPercent >= 100 ? "1" : "3",
            size: item?.size || "",
            weight: item?.weight || "",
            orderAdvancePercent: advanceLine.orderAdvancePercent,
            orderAdvanceAmount: advanceLine.orderAdvanceAmount,
            orderBalanceAmount: advanceLine.orderBalanceAmount,
            orderAdvancePaidAt: new Date().toISOString(),
            razorpayPaymentId: paymentId,
            razorpayOrderId: paymentResult?.data?.id,
            ...(usesOneDay
              ? buildOneDayOrderExtras(
                  addOneDayCharge,
                  true,
                  Boolean(item?.isOneDayTrial)
                )
              : {}),
            deliveryAddress: usesOneDay
              ? getOneDayDeliveryAddress()
              : apiParams?.deliveryAddress,
          };

          await updateProductUnitSize(item?.productId, Number(item?.qty), item?.size);
          await addOrder(itemApiParams);
          await removeCartLine(item);
        });
        await Promise.all(orderPromises);
        const otherBatchRemaining =
          batch === "one_day" ? standardCartItems.length : oneDayCartItems.length;
        setIsSelectAddress(false);
        setSelectedAddress(null);
        await cartRefetch();
        if (otherBatchRemaining > 0) {
          setCheckoutBatch(batch === "one_day" ? "standard" : "one_day");
          MySwal.fire({
            title: (
              <p>
                {batch === "one_day"
                  ? "One-day order placed! Your standard items are still in the cart — checkout separately when ready."
                  : "Standard order placed! Your one-day items are still in the cart — checkout separately when ready."}
              </p>
            ),
          });
          return;
        }
        MySwal.fire({
          title: (
            <p>
              {batch === "one_day"
                ? "Your one-day order was placed! Track it from your orders."
                : "Your order placed please vist your order page"}
            </p>
          ),
        });
        if (batch === "one_day" && oneDayCartStoreIds[0]) {
          navigate("/Orders");
        }
      } else {
        const result = await addOrder(apiParams);
        if (result?.data?.success) {
          setIsSelectAddress(false);
          setSelectedAddress(null);
          MySwal.fire({
            title: <p>Your order placed please vist your order page</p>,
          });
        }
      }
    } else {
      setIsSelectAddress(false);
      return { error: razorpayPaymentUpdate?.data?.message || "Failed to add order" };
    }
  }

  const handleAddOrder = async () => {
    // Validation: Check if cart is empty
    if (isOpenCartModal.type === "Product" && (!cart?.data || cart.data.length === 0)) {
      toast.error("Your cart is empty!");
      return;
    }

    // Validation: address for standard batch; GPS for one-day batch
    if (isOpenCartModal.type === "Product") {
      if (activeCheckoutItems.length === 0) {
        toast.error("No items selected for this order.");
        return;
      }

      if (isPlacingStandardOrder) {
        const hasAddress =
          selectedAddress ||
          (addressDetails.fullname &&
            addressDetails.phone &&
            addressDetails.shipping &&
            addressDetails.city &&
            addressDetails.district &&
            addressDetails.states);

        if (!hasAddress) {
          toast.error("Please add a delivery address for standard delivery!");
          setIsSelectAddress(true);
          return;
        }
      }

      if (isPlacingOneDayOrder) {
        if (!hasOneDayLocation) {
          toast.error("Please use current location for one-day delivery");
          captureCurrentLocation();
          return;
        }
      }
    }

    // Validation: payment method (service bookings only)
    if (isOpenCartModal.type !== "Product" && !selectedPaymentMethod) {
      toast.error("Please select a payment method!");
      return;
    }

    if (isPlacingOneDayOrder) {
      if (!oneDayEligible) {
        toast.error("One-day delivery is not available for these cart items.");
        return;
      }
      if (!oneDayQuote?.serviceable) {
        toast.error(oneDayQuote?.reason || "One-day delivery is not available at your current location.");
        return;
      }
    }

    // Validation: Check stock availability for checkout items
    if (isOpenCartModal.type === "Product") {
      const productCache = new Map<string, any>();
      for (const item of activeCheckoutItems) {
        const parseSizeMap = (raw: any) => {
          if (!raw) return null;
          try {
            return typeof raw === "string" ? JSON.parse(raw) : raw;
          } catch {
            return null;
          }
        };

        const itemSize = String(item?.size || "").trim();
        let availableStock = Number(item?.unitSize) || 0;
        
        // Check size-specific stock if applicable
        if (item?.size && item?.sizeUnitSizeMap) {
          try {
            const sizeMap = parseSizeMap(item.sizeUnitSizeMap);
            if (sizeMap[item.size]) {
              availableStock = Number(sizeMap[item.size].unitSize) || 0;
            }
          } catch (e) {
            console.warn('Failed to parse sizeUnitSizeMap for stock check:', e);
          }
        }

        // If cart item doesn't have reliable stock, fetch latest product from API
        if (availableStock <= 0 || !Number.isFinite(availableStock)) {
          const pid = item?.productId ?? item?.productid ?? item?.id;
          if (pid != null) {
            const key = String(pid);
            let prod = productCache.get(key);
            if (!prod) {
              try {
                const out: any = await fetchProductById(pid).unwrap();
                prod = out?.data ?? out?.product ?? out;
                productCache.set(key, prod);
              } catch {
                prod = null;
              }
            }
            if (prod) {
              const prodSizeMap = parseSizeMap(prod?.sizeUnitSizeMap);
              if (itemSize && prodSizeMap && prodSizeMap[itemSize]) {
                availableStock = Number(prodSizeMap[itemSize]?.unitSize) || 0;
              } else {
                availableStock = Number(prod?.unitSize ?? prod?.qty) || 0;
              }
            }
          }
        }

        if (Number(item.qty) > availableStock) {
          toast.error(`Insufficient stock for ${item.name}! Only ${availableStock} items available.`);
          return;
        }

        if (availableStock <= 0) {
          toast.error(`${item.name} is out of stock!`);
          return;
        }
      }
    }

    dispatch(onUpdateCartModal({
      isOpen: false,
      item: null,
      qty: 0,
      type: null,
    }));
    dispatch(
      onUpdateProductDetailsModal({
        isOpen: false,
        item: null,
      })
    );
    if (!scriptLoaded && isOpenCartModal?.type === "Product") {
      console.error("Razorpay script not loaded");
      toast.error("Payment system is not ready. Please try again.");
      return;
    }
    if (isOpenCartModal?.type === "Product") {
      const grandTotal = orderGrandTotal;
      const payPercent = checkoutPayMode === "full" ? 100 : ORDER_ADVANCE_PERCENT;
      const payNow =
        checkoutPayMode === "full"
          ? grandTotal
          : calcOrderAdvance(grandTotal, payPercent).advance;
      if (payNow <= 0) {
        toast.error("Invalid order total.");
        return;
      }

      const baseApiParams = {
        custId: userId,
        paymentmethod: payPercent >= 100 ? "1" : "3",
        orderId: Number(userId),
        grandTotal: grandTotal,
        storeId: id,
        cutomerDeliveryDate: deliveryDate,
        deliveryAddress: selectedAddress || addressDetails,
        orderType: "Product",
        size: cart?.data?.size || "",
        checkoutPayPercent: payPercent,
        checkoutBatch: activeCheckoutBatch,
        orderAdvancePercent: payPercent,
        ...(isPlacingOneDayOrder
          ? buildOneDayOrderExtras(
              oneDayDeliveryCharge,
              true,
              activeCheckoutItems.some((item: any) => item?.isOneDayTrial)
            )
          : {}),
      };

      try {
        const paymentResult = await addPayment({
          amount: payNow,
          currency: "INR",
          order_id: userId,
          payment_capture: 1,
        });

        if (paymentResult?.data?.success) {
          await razorpayHandleSubmit(payNow, baseApiParams, paymentResult?.data);
        } else {
          toast.error(paymentResult?.data?.message || "Failed to create payment order.");
          return;
        }
      } catch (error) {
        console.error("Razorpay initiation error:", error);
        toast.error("Failed to start payment process.");
        return;
      }
    } else if (isOpenCartModal?.type === "Service") {
      try {
        const serviceItem: any = isOpenCartModal?.item;
        if (!serviceItem) {
          toast.error("Service item not found!");
          return;
        }
        const apiParams = {
          custId: userId,
          paymentmethod: selectedPaymentMethod,
          orderId: Number(userId),
          grandTotal: serviceItem?.product?.total || serviceItem?.total || 0,
          productIds: serviceItem?.product?.id || serviceItem?.id || "",
          qty: serviceItem?.product?.qty || serviceItem?.qty || 0,
          storeId: id,
          cutomerDeliveryDate: deliveryDate,
          deliveryAddress: selectedAddress || addressDetails, // Include selected or entered address details
          orderType: "Service",
        };
        if (String(selectedPaymentMethod) === "1" || String(selectedPaymentMethod) === "2" || String(selectedPaymentMethod) === "4") {
          try {
            const paymentResult = await addPayment({
              "amount": apiParams.grandTotal,
              "currency": "INR",
              "order_id": userId,
              "payment_capture": 1
            });
            if (paymentResult?.data?.success) {
              await razorpayHandleSubmit(apiParams.grandTotal, apiParams, paymentResult?.data);
            } else {
              return { error: paymentResult?.data?.message || "Failed to add payment" };
            }
          } catch (error) {
            console.log(error, "afdsadf");
          }
        } else {
          const result = await addOrder(apiParams);
          if (result?.data?.success) {
            setIsSelectAddress(false);
            setSelectedAddress(null);
            MySwal.fire({
              title: <p>Your order placed please vist your order page</p>,
            });
          } else {
            return { error: result?.data?.message || "Failed to add order" };
          }
        }
      } catch (error) {
        console.error("Failed to add order for item:", error);
        return { error: "Failed to add order" }; // Return null for failed orders
      }
    }
  };

  const onDeleteCartItems = async () => {
    const targetLine = deleteLineItem;
    const pid = targetLine?.productId ?? deletId;
    if (!pid) return;

    try {
      if (targetLine?._deliveryLine) {
        await removeCartLine(targetLine);
      } else {
        await deleteCartItem({
          orderId: userId,
          productId: pid,
        });
        removeCartDeliverySplit(pid);
        cartRefetch();
        dispatch(onRefreshCart(true));
      }
      onClose();
      setDeleteId(null);
      setDeleteLineItem(null);
    } catch (error) {
      console.log(error);
      toast.error("Failed to remove item from cart!");
    }
  };

  const validateAddressField = (name: string, value: string): string => {
    switch (name) {
      case "fullname":
        if (!value.trim()) {
          return "Full name is required";
        }
        if (value.trim().length < 2) {
          return "Full name must be at least 2 characters";
        }
        if (!/^[a-zA-Z\s]+$/.test(value.trim())) {
          return "Full name should only contain letters and spaces";
        }
        return "";
      case "phone":
        if (!value.trim()) {
          return "Phone number is required";
        }
        if (!/^[0-9]{10}$/.test(value.trim())) {
          return "Phone number must be 10 digits";
        }
        return "";
      case "district":
        if (!value.trim()) {
          return "District is required";
        }
        if (value.trim().length < 2) {
          return "District must be at least 2 characters";
        }
        return "";
      case "city":
        if (!value.trim()) {
          return "City is required";
        }
        if (value.trim().length < 2) {
          return "City must be at least 2 characters";
        }
        return "";
      case "states":
        if (!value.trim()) {
          return "State is required";
        }
        if (value.trim().length < 2) {
          return "State must be at least 2 characters";
        }
        return "";
      case "area":
        if (!value.trim()) {
          return "Area is required";
        }
        if (value.trim().length < 2) {
          return "Area must be at least 2 characters";
        }
        return "";
      case "shipping":
        if (!value.trim()) {
          return "Shipping address is required";
        }
        if (value.trim().length < 5) {
          return "Shipping address must be at least 5 characters";
        }
        return "";
      case "pincode":
        if (!value.trim()) return "Pincode is required";
        if (!/^[0-9]{6}$/.test(value.trim())) return "Pincode must be 6 digits";
        return "";
      default:
        return "";
    }
  };

  const handleAddressChange = (e) => {
    const { name, value } = e.target;
    // If pincode becomes valid while typing, auto-fetch delivery estimate
    if (name === "pincode") {
      const pin = String(value ?? "").trim();
      if (/^[0-9]{6}$/.test(pin)) {
        updateEstimatedDelivery(pin);
        updateEstimatedDeliveryForStores(pin);
      } else {
        setEstimatedDeliveryText("");
        setEstimatedByStore({});
      }
    }
    setAddressDetails({
      ...addressDetails,
      [name]: value,
    });
    // Clear error when user starts typing
    if (addressErrors[name]) {
      setAddressErrors({
        ...addressErrors,
        [name]: "",
      });
    }
  };

  const validateAllAddressFields = (): boolean => {
    const errors = {
      fullname: validateAddressField("fullname", addressDetails.fullname),
      phone: validateAddressField("phone", addressDetails.phone),
      district: validateAddressField("district", addressDetails.district),
      city: validateAddressField("city", addressDetails.city),
      states: validateAddressField("states", addressDetails.states),
      area: validateAddressField("area", addressDetails.area),
      shipping: validateAddressField("shipping", addressDetails.shipping),
      pincode: validateAddressField("pincode", addressDetails.pincode),
    };
    setAddressErrors(errors);
    return !Object.values(errors).some((error) => error !== "");
  };

  const updateEstimatedDelivery = async (pin: string) => {
    const delivery = String(pin ?? "").trim();
    if (!/^[0-9]{6}$/.test(delivery)) {
      setEstimatedDeliveryText("");
      return;
    }
    if (pickupStoreId && !pickupStore?.data) {
      setEstimatedDeliveryText("Checking store...");
      return;
    }
    const pickupPartner = String(pickupStore?.data?.deliveryPartner || "").toLowerCase();
    if (pickupPartner !== "shiprocket") {
      setEstimatedDeliveryText("Local delivery (Shiprocket not enabled for this store)");
      return;
    }
    if (!pickupPincode) {
      setEstimatedDeliveryText("Pickup pincode missing in store address");
      return;
    }
    try {
      const out = await fetchServiceability({
        pickup_postcode: pickupPincode,
        delivery_postcode: delivery,
        cod: checkoutPayMode === "advance" ? 1 : 0,
        weight: 0.5,
      }).unwrap();
      const sr = out?.data ?? out; // backend wraps in {success:true,data:<shiprocket>}
      const list =
        sr?.data?.available_courier_companies ||
        sr?.available_courier_companies ||
        [];

      if (!Array.isArray(list) || list.length === 0) {
        setEstimatedDeliveryText("Delivery estimate not available");
        return;
      }

      // Prefer minimum estimated_delivery_days if present
      const withDays = list
        .map((c: any) => ({
          company: c?.courier_name || c?.courier_company_name || c?.name,
          days: Number(c?.estimated_delivery_days),
          etd: c?.etd,
        }))
        .filter((x: any) => Number.isFinite(x.days) && x.days >= 0);

      if (withDays.length) {
        const min = withDays.reduce((a: any, b: any) => (b.days < a.days ? b : a), withDays[0]);
        const d = new Date();
        d.setDate(d.getDate() + min.days);
        setEstimatedDeliveryText(
          `Estimated delivery: ${d.toLocaleDateString()} (${min.days} day(s))${min.company ? ` • ${min.company}` : ""}`
        );
        return;
      }

      // Fallback: Shiprocket sometimes returns `etd` as a date string
      const etd = list.map((c: any) => c?.etd).find(Boolean);
      if (etd) {
        setEstimatedDeliveryText(`Estimated delivery: ${String(etd)}`);
        return;
      }

      setEstimatedDeliveryText("Delivery estimate not available");
    } catch {
      setEstimatedDeliveryText("Delivery estimate not available");
    }
  };

  const updateEstimatedDeliveryForStores = React.useCallback(
    async (deliveryPin: string) => {
      const delivery = String(deliveryPin ?? "").trim();
      if (!/^[0-9]{6}$/.test(delivery)) {
        setEstimatedByStore({});
        return;
      }
      if (!storeIds.length) {
        setEstimatedByStore({});
        return;
      }

      const entries = storeIds.map((sid) => ({ sid, pickup: getPickupPincodeForStore(sid) }));
      const next: Record<string, string> = {};

      await Promise.all(
        entries.map(async ({ sid, pickup }) => {
          const storeRow = storesById[String(sid)];
          if (!storeRow) {
            next[String(sid)] = "Checking store...";
            return;
          }
          const partner = String(storeRow?.deliveryPartner || "").toLowerCase();
          if (partner !== "shiprocket") {
            next[String(sid)] = "Local delivery";
            return;
          }
          if (!pickup) {
            next[String(sid)] = "Pickup pincode missing in shop address";
            return;
          }
          try {
            const out = await fetchServiceability({
              pickup_postcode: pickup,
              delivery_postcode: delivery,
              cod: checkoutPayMode === "advance" ? 1 : 0,
              weight: 0.5,
            }).unwrap();
            const sr = out?.data ?? out;
            const list =
              sr?.data?.available_courier_companies ||
              sr?.available_courier_companies ||
              [];
            const withDays = (Array.isArray(list) ? list : [])
              .map((c: any) => ({
                company: c?.courier_name || c?.courier_company_name || c?.name,
                days: Number(c?.estimated_delivery_days),
                etd: c?.etd,
              }))
              .filter((x: any) => Number.isFinite(x.days) && x.days >= 0);
            if (withDays.length) {
              const min = withDays.reduce((a: any, b: any) => (b.days < a.days ? b : a), withDays[0]);
              const d = new Date();
              d.setDate(d.getDate() + min.days);
              next[String(sid)] = `${d.toLocaleDateString()} (${min.days} day(s))${min.company ? ` • ${min.company}` : ""}`;
              return;
            }
            const etd = (Array.isArray(list) ? list : []).map((c: any) => c?.etd).find(Boolean);
            next[String(sid)] = etd ? String(etd) : "Not available";
          } catch {
            next[String(sid)] = "Not available";
          }
        })
      );

      setEstimatedByStore(next);
    },
    [fetchServiceability, getPickupPincodeForStore, selectedPaymentMethod, storeIds, storeIds.length, storesById]
  );

  const deliveryPincode = React.useMemo(() => {
    // Prefer selected address pincode; fallback to typed input
    const fromSelected = (selectedAddress as any)?.pincode;
    const fromForm = addressDetails.pincode;
    return String(fromSelected || fromForm || "").trim();
  }, [addressDetails.pincode, selectedAddress]);

  React.useEffect(() => {
    if (!/^[0-9]{6}$/.test(deliveryPincode)) return;
    // Single-store ETA (uses pickupStore query); if store isn't loaded yet it will show "Checking store..."
    updateEstimatedDelivery(deliveryPincode);
    // Multi-store ETA needs storesById (public/by-ids) to be loaded; otherwise it gets stuck at "Checking store..."
    if (Object.keys(storesById || {}).length > 0) {
      updateEstimatedDeliveryForStores(deliveryPincode);
    }
  }, [
    deliveryPincode,
    pickupPincode,
    selectedPaymentMethod,
    storeIds.length,
    storesById,
    updateEstimatedDeliveryForStores,
  ]);

  React.useEffect(() => {
    const pin = String(addressDetails.pincode ?? "").trim();
    if (/^[0-9]{6}$/.test(pin) && pickupPincode) {
      updateEstimatedDelivery(pin);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickupPincode]);

  const hasOneDayItemsForCheckout =
    oneDayCartItems.length > 0 && oneDayDeliveryChoice === "one_day";
  const hasStandardItemsForCheckout = standardCartItems.length > 0;
  const hasOneDayLocation = Boolean(oneDayCustomerLat && oneDayCustomerLng);

  const captureCurrentLocation = React.useCallback(() => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported on this device.");
      return;
    }
    setIsFetchingOneDayLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = String(position.coords.latitude);
        const lng = String(position.coords.longitude);
        localStorage.setItem("latitude", lat);
        localStorage.setItem("longitude", lng);
        setOneDayCustomerLat(lat);
        setOneDayCustomerLng(lng);
        setOneDayLocationInput(`${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`);
        setIsFetchingOneDayLocation(false);
        toast.success("Current location captured for one-day delivery");
      },
      (err) => {
        setIsFetchingOneDayLocation(false);
        toast.error(err?.message || "Could not get your current location");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }, []);

  const applyOneDayLocationFromInput = React.useCallback(
    (inputText?: string) => {
      const source = String(inputText ?? oneDayLocationInput ?? "").trim();
      if (!source) {
        toast.error("Paste a Google Maps link or coordinates like 13.08, 80.21");
        return false;
      }
      if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(source)) {
        toast.error(
          "Short Google Maps links are not supported. Open the link in your browser, copy the full URL from the address bar, then paste it here."
        );
        return false;
      }
      const parsed = parseCustomerLocationInput(source);
      if (!parsed) {
        toast.error("Could not read that location. Paste a full Google Maps URL or lat, lng coordinates.");
        return false;
      }
      const lat = String(parsed.lat);
      const lng = String(parsed.lng);
      localStorage.setItem("latitude", lat);
      localStorage.setItem("longitude", lng);
      setOneDayCustomerLat(lat);
      setOneDayCustomerLng(lng);
      setOneDayLocationInput(`${parsed.lat}, ${parsed.lng}`);
      toast.success("Delivery location updated");
      return true;
    },
    [oneDayLocationInput]
  );

  const handleOneDayLocationPaste = React.useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      e.stopPropagation();
      const pasted = e.clipboardData?.getData("text/plain")?.trim();
      if (!pasted) return;
      e.preventDefault();
      setOneDayLocationInput(pasted);
      window.setTimeout(() => applyOneDayLocationFromInput(pasted), 0);
    },
    [applyOneDayLocationFromInput]
  );

  React.useEffect(() => {
    if (!isOpenCartModal?.isOpen || !hasOneDayItemsForCheckout) return;
    const lat = localStorage.getItem("latitude");
    const lng = localStorage.getItem("longitude");
    if (lat && lng && !oneDayCustomerLat && !oneDayCustomerLng) {
      setOneDayCustomerLat(lat);
      setOneDayCustomerLng(lng);
      setOneDayLocationInput(`${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`);
    }
  }, [
    isOpenCartModal?.isOpen,
    hasOneDayItemsForCheckout,
    oneDayCustomerLat,
    oneDayCustomerLng,
  ]);

  const getOneDayDeliveryAddress = React.useCallback(() => {
    const name =
      selectedAddress?.fullname ||
      addressDetails.fullname ||
      "Customer";
    const phone = selectedAddress?.phone || addressDetails.phone || "";
    return {
      fullname: name,
      phone,
      shipping: "Current GPS location",
      ...(addressDetails.city ? { city: addressDetails.city } : {}),
      ...(addressDetails.pincode || deliveryPincode
        ? { pincode: addressDetails.pincode || deliveryPincode }
        : {}),
      latitude: oneDayCustomerLat,
      longitude: oneDayCustomerLng,
    };
  }, [
    selectedAddress,
    addressDetails,
    oneDayCustomerLat,
    oneDayCustomerLng,
    deliveryPincode,
  ]);

  const runOneDayQuote = React.useCallback(async () => {
    if (!oneDayCartItems.length || !oneDayCartStoreIds[0]) return;
    const lat = oneDayCustomerLat || localStorage.getItem("latitude");
    const lng = oneDayCustomerLng || localStorage.getItem("longitude");
    if (!lat || !lng) return;

    const storeKey = String(oneDayCartStoreIds[0]);
    let settingsData = oneDaySettingsDataByStore[storeKey];
    if (!settingsData) {
      try {
        const res: any = await fetchOneDaySettings(oneDayCartStoreIds[0]).unwrap();
        settingsData = res?.data || null;
        if (settingsData) {
          setOneDaySettingsDataByStore((prev) => ({
            ...prev,
            [storeKey]: settingsData,
          }));
        }
      } catch {
        settingsData = null;
      }
    }

    const customerLat = Number(lat);
    const customerLng = Number(lng);
    const clientQuote = settingsData
      ? computeClientOneDayQuote(
          settingsData,
          customerLat,
          customerLng,
          storesById[storeKey]
        )
      : null;
    const effectiveMaxRadius = settingsData
      ? getEffectiveMaxRadiusKm(settingsData)
      : undefined;

    let apiQuote: any = null;
    try {
      const res: any = await quoteOneDayDelivery({
        storeId: Number(oneDayCartStoreIds[0]),
        customerLat,
        customerLng,
        ...(effectiveMaxRadius != null
          ? { maxDeliveryRadiusKm: effectiveMaxRadius }
          : {}),
        address: getOneDayDeliveryAddress(),
      }).unwrap();
      apiQuote = res?.data ?? res;
    } catch {
      apiQuote = null;
    }

    if (shouldPreferClientQuote(apiQuote, clientQuote)) {
      setOneDayQuote(clientQuote);
    } else if (apiQuote) {
      setOneDayQuote(apiQuote);
    } else if (clientQuote) {
      setOneDayQuote(clientQuote);
    } else {
      setOneDayQuote(null);
      toast.error("Could not calculate one-day delivery charge");
    }
  }, [
    oneDayCartItems.length,
    isOneDayCheckout,
    oneDayCartStoreIds,
    oneDayCustomerLat,
    oneDayCustomerLng,
    oneDaySettingsDataByStore,
    storesById,
    fetchOneDaySettings,
    getOneDayDeliveryAddress,
    quoteOneDayDelivery,
  ]);

  React.useEffect(() => {
    if (oneDayCartItems.length > 0 && hasOneDayLocation) {
      runOneDayQuote();
    } else if (!oneDayCartItems.length) {
      setOneDayQuote(null);
    }
  }, [oneDayCartItems.length, hasOneDayLocation, oneDayCustomerLat, oneDayCustomerLng, oneDaySettingsDataByStore, runOneDayQuote]);

  const oneDayProductIdSet = React.useMemo(
    () => new Set(oneDayCartItems.map((i: any) => Number(i.productId))),
    [oneDayCartItems]
  );

  const oneDaySubtotal = React.useMemo(
    () =>
      oneDayCartItems.reduce(
        (sum: number, item: any) => sum + Number(item.price) * Number(item.qty),
        0
      ) || 0,
    [oneDayCartItems]
  );

  const standardSubtotal = React.useMemo(
    () =>
      standardCartItems.reduce(
        (sum: number, item: any) => sum + Number(item.price) * Number(item.qty),
        0
      ) || 0,
    [standardCartItems]
  );

  const cartSubtotal = oneDaySubtotal + standardSubtotal;

  const oneDayDeliveryCharge =
    isPlacingOneDayOrder ? Number(oneDayQuote?.deliveryCharge ?? 0) : 0;
  const activeSubtotal = isPlacingOneDayOrder ? oneDaySubtotal : standardSubtotal;
  const orderGrandTotal = activeSubtotal + oneDayDeliveryCharge;
  const orderAdvanceSummary = React.useMemo(
    () => calcOrderAdvance(orderGrandTotal),
    [orderGrandTotal]
  );
  const checkoutPaymentSummary = React.useMemo(() => {
    if (checkoutPayMode === "full") {
      return {
        percent: 100,
        payNow: orderGrandTotal,
        balance: 0,
        label: "100% online",
      };
    }
    return {
      percent: ORDER_ADVANCE_PERCENT,
      payNow: orderAdvanceSummary.advance,
      balance: orderAdvanceSummary.balance,
      label: `${ORDER_ADVANCE_PERCENT}% advance`,
    };
  }, [checkoutPayMode, orderGrandTotal, orderAdvanceSummary]);

  const activeOneDayStoreId = oneDayCartStoreIds[0];
  const activeOneDaySettings = activeOneDayStoreId
    ? oneDaySettingsDataByStore[String(activeOneDayStoreId)]
    : null;
  const activeOneDayStoreName = activeOneDayStoreId
    ? storesById[String(activeOneDayStoreId)]?.storename
    : null;
  const activeOneDayStoreRow = activeOneDayStoreId
    ? storesById[String(activeOneDayStoreId)]
    : null;
  const storeCoords = React.useMemo(
    () => resolveStoreCoordinates(activeOneDayStoreRow, activeOneDaySettings),
    [activeOneDayStoreRow, activeOneDaySettings]
  );
  const activeStoreLat = storeCoords?.lat;
  const activeStoreLng = storeCoords?.lng;
  const hasStoreGps = storeCoords != null;
  const activeOneDayStoreMapsUrl = storeCoords?.locationUrl || null;

  const oneDayDistanceKm = React.useMemo(() => {
    if (oneDayQuote?.distanceKm != null) {
      return Number(oneDayQuote.distanceKm);
    }
    if (!hasOneDayLocation || !hasStoreGps) return null;
    const customerLat = Number(oneDayCustomerLat);
    const customerLng = Number(oneDayCustomerLng);
    if (!Number.isFinite(customerLat) || !Number.isFinite(customerLng)) {
      return null;
    }
    return (
      Math.round(
        haversineKm(activeStoreLat, activeStoreLng, customerLat, customerLng) * 100
      ) / 100
    );
  }, [
    oneDayQuote?.distanceKm,
    hasOneDayLocation,
    hasStoreGps,
    activeStoreLat,
    activeStoreLng,
    oneDayCustomerLat,
    oneDayCustomerLng,
  ]);

  const maxOneDayRadiusKm = activeOneDaySettings
    ? getEffectiveMaxRadiusKm(activeOneDaySettings)
    : oneDayQuote?.maxDeliveryRadiusKm ?? null;

  const getItemUsesOneDayDelivery = React.useCallback(
    (item: any) => {
      if (oneDayDeliveryChoice !== "one_day") return false;
      if (item?._deliveryLine === "oneday") return true;
      if (
        isOneDayShopping &&
        oneDayProductIdSet.has(Number(item?.productId))
      ) {
        return true;
      }
      return isOneDayCartProduct(item?.productId);
    },
    [oneDayDeliveryChoice, isOneDayShopping, oneDayProductIdSet]
  );

  const buildOneDayOrderExtras = (
    deliveryCharge = 0,
    forOneDayItem = true,
    isTrial = false
  ) => {
    if (!forOneDayItem) return {};
    return {
      deliveryType: "one_day",
      deliveryCharge: Number(deliveryCharge) || 0,
      ...(isTrial ? { isOneDayTrial: true } : {}),
      customerLat: oneDayCustomerLat ? Number(oneDayCustomerLat) : undefined,
      customerLng: oneDayCustomerLng ? Number(oneDayCustomerLng) : undefined,
    };
  };

  const getCheckoutButtonLabel = () => {
    const payLabel = checkoutPayMode === "full" ? "100%" : `${ORDER_ADVANCE_PERCENT}%`;
    if (isSelectAddress) {
      return isPlacingOneDayOrder
        ? `Pay ${payLabel} & confirm one-day order`
        : `Pay ${payLabel} & confirm standard order`;
    }
    if (isPlacingOneDayOrder && !hasOneDayLocation) return "Use current location";
    if (isPlacingStandardOrder) return "Select address for standard order";
    if (isPlacingOneDayOrder) return `Pay ${payLabel} & confirm one-day order`;
    return `Pay ${payLabel} & confirm order`;
  };

  const handleCheckoutClick = () => {
    if (isPlacingOneDayOrder && !hasOneDayLocation) {
      captureCurrentLocation();
      return;
    }
    if (isPlacingStandardOrder) {
      if (isSelectAddress) {
        handleAddOrder();
      } else {
        setIsSelectAddress(true);
      }
      return;
    }
    handleAddOrder();
  };

  const handleUpdateAddress = async () => {
    if (!validateAllAddressFields()) {
      toast.error("Please fix the errors in the address form");
      return;
    }

    if (!selectedAddress || !selectedAddress.id) {
      toast.error("Please select an address to update");
      return;
    }

    try {
      const apiInfo = {
        ...addressDetails,
        custId: userId,
        id: selectedAddress.id,
      };
      const result = await updateAddress(apiInfo);
      if (result?.data?.success) {
        toast.success("Address updated successfully!");
        refetchAddresses();
        setAddressErrors({
          fullname: "",
          phone: "",
          district: "",
          city: "",
          states: "",
          area: "",
          shipping: "",
          pincode: "",
        });
      } else {
        toast.error("Failed to update address.");
      }
    } catch (error) {
      toast.error("Error updating address.");
      console.error("Address update error:", error);
    }
  };
  const handleAddAddress = async () => {
    if (!validateAllAddressFields()) {
      toast.error("Please fix the errors in the address form");
      return;
    }

    try {
      const apiInfo = {
        ...addressDetails,
        custId: userId,
      };
      const result = await addAddress(apiInfo);
      if (result?.data?.success) {
        toast.success("Address added successfully!");
        refetchAddresses();
        // Reset form
        setAddressDetails({
          fullname: "",
          phone: "",
          orderId: addressDetails.orderId,
          custId: userId,
          district: "",
          city: "",
          states: "",
          area: "",
          shipping: "",
          pincode: "",
          id: "",
        });
        setAddressErrors({
          fullname: "",
          phone: "",
          district: "",
          city: "",
          states: "",
          area: "",
          shipping: "",
          pincode: "",
        });
      } else {
        toast.error("Failed to add address.");
      }
    } catch (error) {
      toast.error("Error adding address.");
      console.error("Address add error:", error);
    }
  };

  const renderCell = React.useCallback((data, columnKey) => {
    const isOneDayItem = data?._deliveryLine === "oneday";
    switch (columnKey) {
      case "photo":
        return (
          <div className="flex flex-col items-center gap-1">
            <User
              className="p-0 m-0"
              avatarProps={{
                radius: "lg",
                src: `${data.photo}`,
              }}
              name={null}
            ></User>
            {isOneDayItem ? (
              <Chip size="sm" color="success" variant="flat" className="h-5 text-[10px]">
                1-Day
              </Chip>
            ) : (
              <Chip size="sm" color="default" variant="flat" className="h-5 text-[10px]">
                Normal
              </Chip>
            )}
          </div>
        );
      case "store": {
        const sid = data?.storeId ?? data?.store_id;
        const name = sid != null ? storesById[String(sid)]?.storename : "";
        return <p className="m-0 p-0 text-xs font-medium">{name || "—"}</p>;
      }
      case "actions":
        return (
          <div className=" flex items-center">
            <div className="rounded-lg bg-gray-200 flex justify-between items-center mr-1">
              <Button
                className="bg-gray-200 3xl:w-unit-10 3xl:h-unit-8 3xl:min-h-unit-8 2xl:w-unit-10 2xl:h-unit-8 2xl:min-h-unit-8 xl:w-unit-10 xl:h-unit-8 xl:min-h-unit-8 lg:w-unit-10 lg:h-unit-8 lg:min-h-unit-8 xm:min-w-unit-6 ml:min-h-unit-6 xm:min-h-unit-6 mm:min-h-unit-6 xm:w-unit-4 xm:h-unit-4 mm:min-w-unit-6 mm:w-unit-4 mm:h-unit-4 ml:min-w-unit-6 ml:w-unit-4 ml:h-unit-4"
                radius="full"
                isIconOnly
                size="md"
                onClick={() => handleAddCart("remove", data)}
              >
                -
              </Button>
              <p className="bg-gray-200 p-0 m-0 text-sm font-semibold ">
                {data?.qty ? data?.qty : 0}
              </p>

              <Button
                className="bg-gray-200 3xl:w-unit-10 3xl:h-unit-8 3xl:min-h-unit-8 2xl:w-unit-10 2xl:h-unit-8 2xl:min-h-unit-8 xl:w-unit-10 xl:h-unit-8 xl:min-h-unit-8 lg:w-unit-10 lg:h-unit-8 lg:min-h-unit-8 ml:min-h-unit-6 xm:min-h-unit-6 mm:min-h-unit-6 xm:min-w-unit-6 xm:w-unit-4 xm:h-unit-4 mm:min-w-unit-6 mm:w-unit-4 mm:h-unit-4 ml:min-w-unit-6 ml:w-unit-4 ml:h-unit-4"
                radius="full"
                isIconOnly
                size="md"
                onClick={() => handleAddCart("add", data)}
              >
                +
              </Button>
            </div>
            <Button
              className=" bg-gray-200 lg:w-unit-10 lg:h-unit-10 lg:min-h-unit-8 ml:min-h-unit-6 xm:min-h-unit-6 mm:min-h-unit-6 xm:min-w-unit-6 xm:w-unit-4 xm:h-unit-4 mm:min-w-unit-6 mm:w-unit-4 mm:h-unit-4 ml:min-w-unit-6 ml:w-unit-4 ml:h-unit-4"
              isIconOnly
              onPress={onOpen}
              onClick={() => {
                setDeleteLineItem(data);
                setDeleteId(data.productId);
                onOpen();
              }}
              size="md"
            >
              <IconDelete fill="#ff0000" />
            </Button>
          </div>
        );
      default:
        return <p className="m-0 p-0">{data?.[columnKey]}</p>;
    }
  }, [storesById, oneDayProductIdSet, isOneDayShopping]);

  useEffect(() => {
    if (userId) {
      setAddressDetails((prevDetails) => ({
        ...prevDetails,
        custId: userId,
      }));
    }
    if (cart?.data && cart.data.length > 0) {
      setAddressDetails((prevDetails) => ({
        ...prevDetails,
        orderId: cart.data[0].orderId,
      }));
    }
  }, [userId, cart]);

  const renderCartTable = (items: any[], title: string, accentClass: string) => (
    <div className={`mb-3 rounded-lg border ${accentClass} overflow-hidden`}>
      <div className="px-3 py-2 text-sm font-semibold bg-white/80">{title}</div>
      <Table
        isHeaderSticky
        classNames={{
          base: "max-h-[200px] overflow-hidden",
          table: "w-full",
        }}
      >
        <TableHeader columns={columns} className="sticky top-0 bg-white z-10">
          {(column) => (
            <TableColumn
              className="ps-0 m-0"
              key={column.uid}
              align={column.uid === "actions" ? "center" : "start"}
            >
              {column.name}
            </TableColumn>
          )}
        </TableHeader>
        <TableBody items={items} className="max-h-[200px] overflow-y-auto p-0 m-0">
          {(item: any) => (
            <TableRow key={item?._lineKey ?? item?.id ?? item?.productId} className="p-0 m-0">
              {(columnKey) => (
                <TableCell className="p-1 m-0">
                  {renderCell(item, columnKey)}
                </TableCell>
              )}
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <>
      <Modal
        isOpen={isOpenCartModal.isOpen}
        onClose={() => {
          if (isOpenCartModal.isOpen) {
            dispatch(onUpdateCartModal({
              isOpen: false,
              item: null,
              qty: 0,
              type: null,
            }));
          }
        }}
        size={"5xl"}
        shadow="md"
        placement="center"
        backdrop="blur"
        scrollBehavior="inside"
        hideCloseButton
      >
        <ModalContent className="pb-3">
          <>
            <ModalCloseIcon
              onClick={() => {
                dispatch(onUpdateCartModal({
                  isOpen: false,
                  item: null,
                  qty: 0,
                  type: null,
                }));
              }}
              className="modalIconClose"
            />
            <ModalBody className="p-0 m-0 mt-1 pt-2">
              <div className="grid xm:grid-cols-1 mm:grid-cols-1  sm:grid-cols-1 ml:grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-2 3xl:grid-cols-2 4xl:grid-cols-2">
                {!isSelectAddress && isOpenCartModal.type === "Product" ? <div className="">
                  {cart?.data?.length > 0 && (
                    <>
                      {oneDayCartItems.length > 0 &&
                        renderCartTable(
                          oneDayCartItems,
                          `One-Day Delivery (${oneDayCartItems.length} item${oneDayCartItems.length === 1 ? "" : "s"})`,
                          "border-emerald-200"
                        )}
                      {standardCartItems.length > 0 &&
                        renderCartTable(
                          standardCartItems,
                          `Standard Delivery (${standardCartItems.length} item${standardCartItems.length === 1 ? "" : "s"})`,
                          "border-slate-200"
                        )}
                    </>
                  )}
                  {cart?.data?.length <= 0 && (
                    <p className="text-center my-3">No Item in Your Cart</p>
                  )}
                  <div className="items-center flex justify-center ">
                    <Button
                      size="sm"
                      color="primary"
                      variant="bordered"
                      className={`ms-3 ${cart?.data?.length <= 0 ? "cursor-not-allowed" : ""
                        }`}
                      onClick={() => navigate(-1)}
                      disabled={cart?.data?.length <= 0}
                    >
                      Buy More Items
                    </Button>
                  </div>
                </div> :
                  <div className="BuycarBg mx-3">
                    {/* Address Update Form */}
                    <div className="p-4 border-t dark:border-gray-700">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                        {isPlacingStandardOrder
                          ? "Standard delivery address"
                          : "Delivery Address"}
                      </h3>
                      {hasMixedCart && isPlacingOneDayOrder && (
                        <p className="text-xs text-amber-800 mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                          Switch to <strong>Standard delivery</strong> in the cart panel to order standard items. One-day items use GPS only.
                        </p>
                      )}
                      {oneDayCartItems.length > 0 && isPlacingStandardOrder && (
                        <p className="text-xs text-emerald-800 mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                          One-day items stay in your cart — checkout them separately after this standard order.
                        </p>
                      )}
                      {addresses?.data?.length > 0 && (
                        <div className="space-y-3 mb-4">
                          <RadioGroup
                            value={selectedAddress?.id}
                            onValueChange={(value) => {
                              const address = addresses.data.find(
                                (addr) => String(addr.id) === String(value)
                              );
                              setSelectedAddress(address);
                            }}
                          >
                            {addresses.data.map((address) => (
                              <Radio key={address.id} value={address.id}>
                                {`${address.fullname}, ${address.shipping}, ${address.area}, ${address.city}, ${address.district || address.discrict || ""}, ${address.states}, ${address.phone}`}
                              </Radio>
                            ))}
                          </RadioGroup>
                        </div>
                      )}
                      <div className="space-y-3">
                        <div>
                          <input
                            type="text"
                            name="fullname"
                            placeholder="Full Name *"
                            value={addressDetails.fullname}
                            onChange={handleAddressChange}
                            onBlur={(e) => {
                              const error = validateAddressField("fullname", e.target.value);
                              setAddressErrors({ ...addressErrors, fullname: error });
                            }}
                            className={`w-full p-2 border rounded-md dark:bg-gray-700 dark:text-white ${
                              addressErrors.fullname
                                ? "border-red-500 dark:border-red-500"
                                : "border-gray-300 dark:border-gray-600"
                            }`}
                          />
                          {addressErrors.fullname && (
                            <p className="text-red-500 text-xs mt-1">{addressErrors.fullname}</p>
                          )}
                        </div>
                        <div>
                          <input
                            type="tel"
                            name="phone"
                            placeholder="Phone *"
                            value={addressDetails.phone}
                            onChange={handleAddressChange}
                            onBlur={(e) => {
                              const error = validateAddressField("phone", e.target.value);
                              setAddressErrors({ ...addressErrors, phone: error });
                            }}
                            maxLength={10}
                            className={`w-full p-2 border rounded-md dark:bg-gray-700 dark:text-white ${
                              addressErrors.phone
                                ? "border-red-500 dark:border-red-500"
                                : "border-gray-300 dark:border-gray-600"
                            }`}
                          />
                          {addressErrors.phone && (
                            <p className="text-red-500 text-xs mt-1">{addressErrors.phone}</p>
                          )}
                        </div>
                        <div>
                          <input
                            type="text"
                            name="district"
                            placeholder="District *"
                            value={addressDetails.district}
                            onChange={handleAddressChange}
                            onBlur={(e) => {
                              const error = validateAddressField("district", e.target.value);
                              setAddressErrors({ ...addressErrors, district: error });
                            }}
                            className={`w-full p-2 border rounded-md dark:bg-gray-700 dark:text-white ${
                              addressErrors.district
                                ? "border-red-500 dark:border-red-500"
                                : "border-gray-300 dark:border-gray-600"
                            }`}
                          />
                          {addressErrors.district && (
                            <p className="text-red-500 text-xs mt-1">{addressErrors.district}</p>
                          )}
                        </div>
                        <div>
                          <input
                            type="text"
                            name="city"
                            placeholder="City *"
                            value={addressDetails.city}
                            onChange={handleAddressChange}
                            onBlur={(e) => {
                              const error = validateAddressField("city", e.target.value);
                              setAddressErrors({ ...addressErrors, city: error });
                            }}
                            className={`w-full p-2 border rounded-md dark:bg-gray-700 dark:text-white ${
                              addressErrors.city
                                ? "border-red-500 dark:border-red-500"
                                : "border-gray-300 dark:border-gray-600"
                            }`}
                          />
                          {addressErrors.city && (
                            <p className="text-red-500 text-xs mt-1">{addressErrors.city}</p>
                          )}
                        </div>
                        <div>
                          <input
                            type="text"
                            name="states"
                            placeholder="State *"
                            value={addressDetails.states}
                            onChange={handleAddressChange}
                            onBlur={(e) => {
                              const error = validateAddressField("states", e.target.value);
                              setAddressErrors({ ...addressErrors, states: error });
                            }}
                            className={`w-full p-2 border rounded-md dark:bg-gray-700 dark:text-white ${
                              addressErrors.states
                                ? "border-red-500 dark:border-red-500"
                                : "border-gray-300 dark:border-gray-600"
                            }`}
                          />
                          {addressErrors.states && (
                            <p className="text-red-500 text-xs mt-1">{addressErrors.states}</p>
                          )}
                        </div>
                        <div>
                          <input
                            type="text"
                            name="area"
                            placeholder="Area *"
                            value={addressDetails.area}
                            onChange={handleAddressChange}
                            onBlur={(e) => {
                              const error = validateAddressField("area", e.target.value);
                              setAddressErrors({ ...addressErrors, area: error });
                            }}
                            className={`w-full p-2 border rounded-md dark:bg-gray-700 dark:text-white ${
                              addressErrors.area
                                ? "border-red-500 dark:border-red-500"
                                : "border-gray-300 dark:border-gray-600"
                            }`}
                          />
                          {addressErrors.area && (
                            <p className="text-red-500 text-xs mt-1">{addressErrors.area}</p>
                          )}
                        </div>
                        <div>
                          <input
                            type="text"
                            name="shipping"
                            placeholder="Shipping Address *"
                            value={addressDetails.shipping}
                            onChange={handleAddressChange}
                            onBlur={(e) => {
                              const error = validateAddressField("shipping", e.target.value);
                              setAddressErrors({ ...addressErrors, shipping: error });
                            }}
                            className={`w-full p-2 border rounded-md dark:bg-gray-700 dark:text-white ${
                              addressErrors.shipping
                                ? "border-red-500 dark:border-red-500"
                                : "border-gray-300 dark:border-gray-600"
                            }`}
                          />
                          {addressErrors.shipping && (
                            <p className="text-red-500 text-xs mt-1">{addressErrors.shipping}</p>
                          )}
                        </div>
                        <div>
                          <p className="text-xs text-default-500 mb-1">Pincode *</p>
                          <input
                            type="tel"
                            name="pincode"
                            placeholder="Pincode *"
                            value={addressDetails.pincode}
                            onChange={handleAddressChange}
                            onBlur={(e) => {
                              const v = e.target.value;
                              const error = validateAddressField("pincode", v);
                              setAddressErrors({ ...addressErrors, pincode: error });
                              if (!error) updateEstimatedDelivery(v);
                            }}
                            maxLength={6}
                            className={`w-full p-2 border rounded-md dark:bg-gray-700 dark:text-white ${
                              addressErrors.pincode
                                ? "border-red-500 dark:border-red-500"
                                : "border-gray-300 dark:border-gray-600"
                            }`}
                          />
                          {addressErrors.pincode && (
                            <p className="text-red-500 text-xs mt-1">{addressErrors.pincode}</p>
                          )}
                          {/* {!addressErrors.pincode && estimatedDeliveryText && (
                            <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                                  ETA
                                </span>
                                <span className="font-semibold">
                                  {isFetchingServiceability ? "Checking delivery..." : estimatedDeliveryText}
                                </span>
                              </div>
                            </div>
                          )} */}
                          {/* {Object.keys(estimatedByStore).length > 1 && (
                            <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900">
                              <div className="font-semibold mb-1">Estimated delivery by store</div>
                              <div className="space-y-1">
                                {storeIds.map((sid) => (
                                  <div key={String(sid)} className="flex justify-between gap-3">
                                    <span className="text-slate-700">
                                      {storesById[String(sid)]?.storename || `Store ${sid}`}
                                    </span>
                                    <span className="font-medium">
                                      {estimatedByStore[String(sid)] || "—"}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )} */}
                        </div>
                        <div className="flex justify-between">
                          <Button
                            onClick={handleAddAddress}
                            className="px-5 rounded-md bg-blue-600 py-2 text-white hover:bg-blue-700"
                          >
                            {"Add Address"}
                          </Button>
                          {selectedAddress && <Button
                            onClick={handleUpdateAddress}
                            variant="ghost"
                            className="px-5 rounded-md bg-blue-600 py-2 text-white hover:bg-blue-700"
                          >
                            {"Update Address"}
                          </Button>}
                        </div>
                      </div>
                    </div>
                  </div>}
                <div>
                  <div className=" BuycarBg mx-3">
                    {isOpenCartModal.type === "Product" ? (
                      <>
                        <div className="flex justify-between py-1 mx-3 font-medium text-sm m-1">
                          <div>
                            {hasMixedCart ? (
                              <>
                                This order (
                                <b>{activeCheckoutItems.length}</b>{" "}
                                {isPlacingOneDayOrder ? "one-day" : "standard"} item
                                {activeCheckoutItems.length === 1 ? "" : "s"})
                              </>
                            ) : (
                              <>
                                Total Products (<b>{activeCheckoutItems.length}</b> Items )
                              </>
                            )}
                          </div>
                          <div>
                            Rs :{" "}
                            {activeSubtotal
                              .toFixed(2)
                              .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                          </div>
                        </div>
                        {hasMixedCart && (
                          <div className="mx-3 mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-3">
                            <p className="text-sm font-semibold text-amber-950 mb-2 m-0">
                              Order separately — choose which items to checkout now
                            </p>
                            <RadioGroup
                              size="sm"
                              value={checkoutBatch}
                              onValueChange={(v) => {
                                setCheckoutBatch(v as "one_day" | "standard");
                                setIsSelectAddress(false);
                              }}
                            >
                              <Radio value="one_day" color="success">
                                One-day delivery ({oneDayCartItems.length} item
                                {oneDayCartItems.length === 1 ? "" : "s"}) — ₹
                                {(
                                  oneDaySubtotal +
                                  Number(oneDayQuote?.deliveryCharge ?? 0)
                                ).toLocaleString("en-IN")}
                              </Radio>
                              <Radio value="standard" color="primary">
                                Standard delivery ({standardCartItems.length} item
                                {standardCartItems.length === 1 ? "" : "s"}) — ₹
                                {standardSubtotal.toLocaleString("en-IN")}
                              </Radio>
                            </RadioGroup>
                          </div>
                        )}

                        <div className="flex justify-between py-1 mx-3 font-medium text-sm m-1">
                          <div>Delivery Charge</div>
                          <div>
                            {isPlacingOneDayOrder ? (
                              isQuotingOneDay ? (
                                "Calculating..."
                              ) : oneDayQuote?.serviceable ? (
                                oneDayDeliveryCharge > 0 ? (
                                  `₹${oneDayDeliveryCharge.toLocaleString()}`
                                ) : (
                                  "Free"
                                )
                              ) : hasOneDayLocation ? (
                                "Check location"
                              ) : (
                                "Use location"
                              )
                            ) : (
                              "Free"
                            )}
                          </div>
                        </div>
                        {isPlacingOneDayOrder && (
                          <div className="mx-3 mb-2 text-xs text-emerald-800 font-medium">
                            One-day order — delivered today to your location.
                          </div>
                        )}
                        {isPlacingStandardOrder && hasMixedCart && (
                          <div className="mx-3 mb-2 text-xs text-slate-600 font-medium">
                            Standard order — ships to your delivery address.
                          </div>
                        )}
                        <Divider orientation="horizontal" className="my-3.5" />
                        <div className="flex justify-between py-1 mx-3 text-sm text-primary m-1">
                          <div>Pay now ({checkoutPaymentSummary.label})</div>
                          <div>
                            Rs.{" "}
                            {checkoutPaymentSummary.payNow
                              .toFixed(2)
                              .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                          </div>
                        </div>
                        {checkoutPaymentSummary.balance > 0 && (
                          <div className="flex justify-between py-0.5 mx-3 text-xs text-slate-600 m-1">
                            <div>Balance on delivery</div>
                            <div>
                              Rs.{" "}
                              {checkoutPaymentSummary.balance
                                .toFixed(2)
                                .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                            </div>
                          </div>
                        )}
                        {checkoutPayMode === "full" && (
                          <div className="mx-3 mb-1 text-xs text-emerald-700 font-medium">
                            Fully paid online — nothing to pay on delivery.
                          </div>
                        )}
                        <div className="flex justify-between py-1 mx-3 text-base font-medium  m-1">
                          <div>Total Amount</div>
                          <div>
                            {" "}
                            Rs.{" "}
                            {orderGrandTotal
                              .toFixed(2)
                              .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                          </div>
                        </div>
                      </>) : <>
                      <p className="text-sm text-default-500 p-3">To move forward with your request, please book your service. This will help us begin the next steps smoothly.</p>
                    </>}
                    <>
                      <Divider orientation="horizontal" className="my-2" />
                      <div className="paymetoptionBg mx-3 mt-2 rounded-lg relative pb-2">
                        {isOneDayShopping && (
                          <div className="mx-3 mt-2 mb-1 rounded-lg border border-emerald-300 bg-emerald-100 px-3 py-2 text-xs font-medium text-emerald-900">
                            Pay {ORDER_ADVANCE_PERCENT}% or 100% online to place your one-day order.
                          </div>
                        )}
                        {oneDayCartItems.length > 0 && isPlacingOneDayOrder && (
                          <div className="mx-3 mt-2 mb-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-3">
                            <p className="text-sm font-semibold text-emerald-900 mb-2">
                              One-Day Delivery ({oneDayCartItems.length} item
                              {oneDayCartItems.length === 1 ? "" : "s"})
                            </p>
                            {!hasMixedCart && (
                            <RadioGroup
                              size="sm"
                              value={oneDayDeliveryChoice}
                              onValueChange={(v) =>
                                setOneDayDeliveryChoice(v as "one_day" | "standard")
                              }
                            >
                              <Radio value="one_day" color="success">
                                Deliver today (1-Day)
                              </Radio>
                              {!isOneDayShopping && (
                                <Radio value="standard">Use standard delivery</Radio>
                              )}
                            </RadioGroup>
                            )}
                            {(hasMixedCart || oneDayDeliveryChoice === "one_day") && (
                              <div className="mt-2 text-xs text-emerald-800">
                                <div className="rounded-lg border border-emerald-200 bg-white/90 px-3 py-2 mb-2 space-y-2">
                                  <div className="flex items-start gap-2">
                                    <Tooltip content="Use my current location" showArrow>
                                      <Button
                                        isIconOnly
                                        size="sm"
                                        color="success"
                                        variant="flat"
                                        aria-label="Use current location"
                                        isLoading={isFetchingOneDayLocation}
                                        onPress={captureCurrentLocation}
                                      >
                                        <IconLocation fill="#16a34a" width={20} height={20} />
                                      </Button>
                                    </Tooltip>
                                    <div className="flex-1 min-w-0">
                                      <p className="font-semibold text-emerald-900">
                                        Current location
                                      </p>
                                      {hasOneDayLocation ? (
                                        <p className="truncate font-mono text-[11px]">
                                          {Number(oneDayCustomerLat).toFixed(5)},{" "}
                                          {Number(oneDayCustomerLng).toFixed(5)}
                                        </p>
                                      ) : (
                                        <p className="text-emerald-700">
                                          Use GPS or paste a Google Maps link below
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="border-t border-emerald-100 pt-2">
                                    <p className="font-semibold text-emerald-900 mb-1">
                                      Google Maps location
                                    </p>
                                    <p className="text-[10px] text-emerald-700 mb-1.5">
                                      Paste a Google Maps link or coordinates (lat, lng)
                                    </p>
                                    <div className="flex gap-2 items-start">
                                      <textarea
                                        rows={2}
                                        placeholder="Paste full Google Maps URL or lat, lng (e.g. 13.08, 80.21)"
                                        value={oneDayLocationInput}
                                        onChange={(e) => setOneDayLocationInput(e.target.value)}
                                        onPaste={handleOneDayLocationPaste}
                                        onKeyDown={(e) => {
                                          e.stopPropagation();
                                          if (e.key === "Enter" && !e.shiftKey) {
                                            e.preventDefault();
                                            applyOneDayLocationFromInput();
                                          }
                                        }}
                                        className="flex-1 min-w-0 rounded-lg border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-emerald-950 placeholder:text-emerald-600/70 focus:outline-none focus:ring-2 focus:ring-emerald-300 resize-y"
                                      />
                                      <Button
                                        size="sm"
                                        color="success"
                                        variant="flat"
                                        className="shrink-0"
                                        onPress={() => applyOneDayLocationFromInput()}
                                      >
                                        Apply
                                      </Button>
                                    </div>
                                  </div>
                                  <div className="border-t border-emerald-100 pt-2">
                                    <p className="font-semibold text-emerald-900">
                                      Shop location
                                      {activeOneDayStoreName
                                        ? ` · ${activeOneDayStoreName}`
                                        : ""}
                                    </p>
                                    {hasStoreGps ? (
                                      <>
                                        <p className="truncate font-mono text-[11px]">
                                          {activeStoreLat.toFixed(5)}, {activeStoreLng.toFixed(5)}
                                        </p>
                                        {activeOneDayStoreMapsUrl && (
                                          <a
                                            href={activeOneDayStoreMapsUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-[11px] text-emerald-700 underline"
                                          >
                                            Open in Google Maps
                                          </a>
                                        )}
                                      </>
                                    ) : (
                                      <p className="text-amber-700">
                                        Add a Google Maps link in store details or GPS in one-day settings
                                      </p>
                                    )}
                                  </div>
                                  {oneDayDistanceKm != null && (
                                    <div className="border-t border-emerald-100 pt-2">
                                      <p className="font-semibold text-emerald-900">
                                        Distance to shop
                                      </p>
                                      <p className="text-sm font-bold text-emerald-800">
                                        {oneDayDistanceKm.toFixed(2)} km
                                        {maxOneDayRadiusKm != null && (
                                          <span className="font-normal text-emerald-700">
                                            {" "}
                                            · max {maxOneDayRadiusKm} km
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                  )}
                                </div>
                                {isQuotingOneDay ? (
                                  "Checking delivery to your location..."
                                ) : oneDayQuote?.serviceable ? (
                                  <>
                                    <p>
                                      {oneDayQuote.promiseText ||
                                        (oneDayQuote.outsideWorkingHours
                                          ? "Delivery scheduled for next working day."
                                          : "Your order will be delivered today.")}
                                    </p>
                                    {oneDayQuote.outsideWorkingHours && (
                                      <p className="text-amber-700 text-xs">
                                        Store is closed now — order will be processed when the store opens.
                                      </p>
                                    )}
                                    <p>
                                      Delivery charge: ₹
                                      {oneDayDeliveryCharge.toLocaleString()}
                                      {oneDayDistanceKm != null
                                        ? ` · ${oneDayDistanceKm.toFixed(2)} km from shop`
                                        : ""}
                                    </p>
                                    <p className="font-semibold mt-1 text-emerald-900">
                                      Pay {ORDER_ADVANCE_PERCENT}% or 100% online below to confirm this order.
                                    </p>
                                  </>
                                ) : oneDayQuote?.reason ? (
                                  <p className="text-red-600">
                                    {oneDayQuote.reason}
                                    {oneDayDistanceKm != null &&
                                    maxOneDayRadiusKm != null &&
                                    /radius|km away/i.test(String(oneDayQuote.reason || ""))
                                      ? ` · You are ${oneDayDistanceKm.toFixed(2)} km away (max ${maxOneDayRadiusKm} km)`
                                      : ""}
                                  </p>
                                ) : hasOneDayLocation ? (
                                  <p>Checking one-day availability...</p>
                                ) : (
                                  <p>Use current location to check one-day availability.</p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                        {standardCartItems.length > 0 && isPlacingStandardOrder && (
                          <p className="mx-3 mt-2 text-xs font-medium text-slate-600">
                            Standard delivery ({standardCartItems.length} item
                            {standardCartItems.length === 1 ? "" : "s"})
                          </p>
                        )}
                        {isOpenCartModal.type === "Product" && (
                          <div className="mx-3 mt-2 mb-2 rounded-lg border border-primary-200 bg-primary-50/40 px-3 py-3">
                            <p className="text-sm font-semibold text-slate-900 mb-2">
                              How would you like to pay?
                            </p>
                            <RadioGroup
                              size="sm"
                              value={checkoutPayMode}
                              onValueChange={(v) =>
                                setCheckoutPayMode(v as "advance" | "full")
                              }
                            >
                              <Radio value="advance" color="primary">
                                Pay {ORDER_ADVANCE_PERCENT}% now (₹
                                {orderAdvanceSummary.advance.toLocaleString("en-IN")}) — balance ₹
                                {orderAdvanceSummary.balance.toLocaleString("en-IN")} on delivery
                              </Radio>
                              <Radio value="full" color="success">
                                Pay 100% now (₹
                                {orderGrandTotal.toLocaleString("en-IN")}) — fully paid, nothing on
                                delivery
                              </Radio>
                            </RadioGroup>
                          </div>
                        )}
                        {isOpenCartModal.type === "Service" && (
                          <>
                        <div className="font-medium paymetoption text-base mx-3 pb-2 pt-2">
                          Payment Options
                        </div>
                        <RadioGroup className="w-full" value={selectedPaymentMethod} onChange={(e) => setSelectedPaymentMethod(e.target.value)}>
                          <div className="flex  justify-between items-center mx-3 w-full">
                            <div className="w-2/4 m-1 items-center flex">
                              <Radio
                                value="1"
                                size="sm"
                                className="items-center mr-1"
                              >
                                Online payment
                              </Radio>
                              <Tooltip content={"We accept online payments using credit/debit cards, net banking, and mobile wallets."} showArrow className="w-80"><span><IconInfo fill="#FF0000" width={15} className={"mr-2"} /></span></Tooltip>
                            </div>
                            <div className="w-2/4 m-1 items-center flex">
                              <Radio
                                value="2"
                                size="sm"
                                className="items-center mr-1"
                              >
                                Pre Order
                              </Radio>
                              <Tooltip content={"Pre Order means you can order the product before your going to shop directly and you have to pay the 15% of the total amount to place order."} showArrow className="w-80"><span><IconInfo fill="#FF0000" width={15} className={"mr-2"} /></span></Tooltip>
                            </div>
                          </div>
                          <div className="flex  justify-between items-center mx-3 w-full">
                            <div className="w-2/4 m-1 items-center flex">
                              <Radio
                                value="3"
                                size="sm"
                                className="items-center mr-1"
                              >
                                Cash on Delivery
                              </Radio>
                              <Tooltip content={"Pay when your order is delivered to your address."} showArrow className="w-80"><span><IconInfo fill="#FF0000" width={15} className={"mr-2"} /></span></Tooltip>
                            </div>
                            <div className="w-2/4 m-1 items-center flex">
                              <Radio
                                value="4"
                                size="sm"
                                className="items-center mr-1"
                              >
                                Delivery in future
                              </Radio>
                              <Tooltip content={"Delivery in future means you can order the product and we will deliver it to you in selected date. and you have to pay the 30% of the total amount to place order."} showArrow className="w-80"><span><IconInfo fill="#FF0000" width={15} className={"mr-2"} /></span></Tooltip>
                            </div>
                          </div>
                          {selectedPaymentMethod === '4' && (
                            <div className="flex  justify-between items-center mx-3 w-full">
                              <div className="w-4/6 m-1 items-center flex">
                                <Input
                                  value={deliveryDate}
                                  onChange={(e) => setDeliveryDate(e.target.value)}
                                  type="date"
                                  className="w-2/4 m-1"
                                />
                              </div>
                            </div>
                          )}
                        </RadioGroup>
                          </>
                        )}
                        {isPlacingOneDayOrder && isSelectAddress && hasOneDayLocation && (
                          <div className="mx-3 mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-3">
                            <p className="text-sm font-semibold text-emerald-900">
                              One-day delivery uses your current location
                            </p>
                            <p className="text-xs text-emerald-800 mt-2">
                              GPS: {Number(oneDayCustomerLat).toFixed(5)},{" "}
                              {Number(oneDayCustomerLng).toFixed(5)}
                            </p>
                          </div>
                        )}
                        {isPlacingStandardOrder && isSelectAddress && (
                          <div className="mx-3 mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
                            <p className="text-sm font-semibold text-slate-900">
                              Standard delivery address
                            </p>
                            <p className="text-xs text-slate-700 mt-2">
                              {formatDeliveryAddressLine(selectedAddress || addressDetails)}
                            </p>
                          </div>
                        )}
                        {isOpenCartModal.type === "Product" && shiprocketStoreIds.length > 0 && isPlacingStandardOrder && !isOneDayShopping && (
                          <div className="mx-3 mt-3 rounded-lg border border-slate-200 bg-white/70 p-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="font-semibold text-sm text-slate-900">
                                Delivery info (by store)
                              </div>
                              <div className="text-xs text-slate-500">
                                Delivery pincode: <span className="font-medium">{deliveryPincode || "—"}</span>
                              </div>
                            </div>
                            <div className="mt-2 space-y-2">
                              {shiprocketStoreIds.map((sid) => {
                                const s = storesById[String(sid)];
                                const pickupPin = getPickupPincodeForStore(sid);
                                const eta = estimatedByStore[String(sid)] || (estimatedDeliveryText && storeIds.length === 1 ? estimatedDeliveryText : "");
                                const itemsForStore = (cart?.data || []).filter((c: any) => String(c.storeId ?? c.store_id) === String(sid));
                                return (
                                  <div
                                    key={String(sid)}
                                    className="rounded-md border border-emerald-100 bg-emerald-50 px-3 py-2"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="text-sm font-semibold text-slate-900">
                                        {s?.storename || `Store ${sid}`}
                                      </div>
                                      <div className="text-xs text-slate-600">
                                        Pickup: <span className="font-medium">{pickupPin || "—"}</span>
                                      </div>
                                    </div>
                                    {itemsForStore.length > 0 && (
                                      <div className="mt-2 rounded-md bg-white/70 border border-slate-200 px-2 py-2">
                                        <div className="text-xs font-semibold text-slate-700 mb-1">
                                          Products
                                        </div>
                                        <div className="space-y-1">
                                          {itemsForStore.map((it: any) => (
                                            <div
                                              key={`${sid}-${it.id ?? it.productId}`}
                                              className="flex items-center justify-between gap-3 text-xs text-slate-800"
                                            >
                                              <div className="min-w-0">
                                                <span className="font-medium truncate block max-w-[220px]">
                                                  {it.name || `Product ${it.productId ?? ""}`}
                                                </span>
                                                <span className="text-[11px] text-slate-500">
                                                  Qty: {it.qty ?? 1}
                                                  {it.size
                                                    ? ` • ${formatVariantLabel(
                                                        String(it.size),
                                                        typeof it.sizeUnitSizeMap === "object"
                                                          ? it.sizeUnitSizeMap?.[it.size]
                                                          : parseVariantKey(String(it.size))
                                                      )}`
                                                    : ""}
                                                </span>
                                                <span className="text-[11px] text-emerald-700 font-semibold">
                                                  Delivery:{" "}
                                                  {isFetchingServiceability
                                                    ? "Checking..."
                                                    : eta || "Enter pincode"}
                                                </span>
                                              </div>
                                              <div className="shrink-0 font-semibold">
                                                ₹{Number(it.price ?? 0) * Number(it.qty ?? 1)}
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                    <div className="mt-1 text-sm text-emerald-900">
                                      <span className="inline-flex items-center gap-2">
                                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                                          ETA
                                        </span>
                                        <span className="font-semibold">
                                          {isFetchingServiceability ? "Checking delivery..." : eta || "Enter pincode to calculate"}
                                        </span>
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {isOpenCartModal.type === "Product" && localStoreIds.length > 0 && !isOneDayCheckout && !isOneDayShopping && (
                          <div className="mx-3 mt-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="font-semibold text-sm text-amber-900">
                                Local delivery (by store)
                              </div>
                              <div className="text-xs text-amber-800">
                                Delivery will be updated by the store
                              </div>
                            </div>
                            <div className="mt-2 space-y-2">
                              {localStoreIds.map((sid) => {
                                const s = storesById[String(sid)];
                                const itemsForStore = (cart?.data || []).filter((c: any) => String(c.storeId ?? c.store_id) === String(sid));
                                if (!itemsForStore.length) return null;
                                return (
                                  <div
                                    key={`local-${String(sid)}`}
                                    className="rounded-md border border-amber-200 bg-white/70 px-3 py-2"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="text-sm font-semibold text-slate-900">
                                        {s?.storename || `Store ${sid}`}
                                      </div>
                                      <div className="text-xs font-semibold text-amber-900">
                                        Your order update will get from store
                                      </div>
                                    </div>
                                    <div className="mt-2 rounded-md bg-white border border-slate-200 px-2 py-2">
                                      <div className="text-xs font-semibold text-slate-700 mb-1">
                                        Products
                                      </div>
                                      <div className="space-y-1">
                                        {itemsForStore.map((it: any) => (
                                          <div
                                            key={`local-${sid}-${it.id ?? it.productId}`}
                                            className="flex items-center justify-between gap-3 text-xs text-slate-800"
                                          >
                                            <div className="min-w-0">
                                              <span className="font-medium truncate block max-w-[220px]">
                                                {it.name || `Product ${it.productId ?? ""}`}
                                              </span>
                                              <span className="text-[11px] text-slate-500">
                                                Qty: {it.qty ?? 1}
                                                {it.size
                                                  ? ` • ${formatVariantLabel(
                                                      String(it.size),
                                                      typeof it.sizeUnitSizeMap === "object"
                                                        ? it.sizeUnitSizeMap?.[it.size]
                                                        : parseVariantKey(String(it.size))
                                                    )}`
                                                  : ""}
                                              </span>
                                              <span className="text-[11px] text-amber-800 font-semibold">
                                                Delivery:{" "}
                                                {deliveryMethod === "one_day" && oneDayQuote?.serviceable
                                                  ? `One-day • ${oneDayQuote.promiseText || "Same/next day"}`
                                                  : "Store will contact / update"}
                                              </span>
                                            </div>
                                            <div className="shrink-0 font-semibold">
                                              ₹{Number(it.price ?? 0) * Number(it.qty ?? 1)}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        <div className="sticky bottom-0 mt-4 -mx-3 bg-white/95 backdrop-blur border-t border-slate-200 px-3 py-3 flex items-center justify-center">
                          {isOpenCartModal.type === "Product" ?
                            <Button
                              size="sm"
                              color="primary"
                              className={`me-5 ${cart?.data?.length > 0 ? "" : "cursor-not-allowed"
                                }`}
                              disabled={cart?.data?.length > 0 ? false : true}
                              onClick={handleCheckoutClick}
                            >
                              {getCheckoutButtonLabel()}
                            </Button> :
                            <Button
                              size="sm"
                              color="primary"
                              className={`me-5 ${!selectedAddress ? "cursor-not-allowed" : ""
                                }`}
                              disabled={!selectedAddress}
                              onClick={() => handleAddOrder()}
                            >
                              {"Book Service"}
                            </Button>}
                          {isOpenCartModal.type === "Product" && isSelectAddress && (
                            <Button
                              size="sm"
                              color="default"
                              variant="flat"
                              className="me-5"
                              onClick={() => setIsSelectAddress(false)}
                            >
                              Back to Cart
                            </Button>
                          )}
                          <Button
                            size="sm"
                            color="primary"
                            variant="bordered"
                            onClick={() => navigate(-1)}
                          >
                            Back To Shop
                          </Button>
                        </div>
                      </div>
                    </>

                  </div>
                </div>
              </div>
            </ModalBody>
          </>
        </ModalContent>
      </Modal>

      <>
        <Modal
          isOpen={isOpen}
          onOpenChange={onOpenChange}
          size="md"
          placement="center"
          backdrop="blur"
        >
          <ModalContent>
            {(onClose) => (
              <>
                <ModalHeader className="flex flex-col gap-1">
                  Delete Product
                </ModalHeader>
                <ModalBody>
                  {deleteLineItem?._deliveryLine === "oneday"
                    ? "Remove this one-day item from your cart? Your standard delivery item will stay in the cart."
                    : deleteLineItem?._deliveryLine === "standard"
                      ? "Remove this standard delivery item from your cart? Your one-day item will stay in the cart."
                      : "Are you sure you want to delete this product?"}
                </ModalBody>
                <ModalFooter>
                  <Button
                    variant="ghost"
                    color="default"
                    size="sm"
                    onPress={onClose}
                  >
                    Cancel
                  </Button>
                  <Button
                    color="danger"
                    size="sm"
                    onPress={onClose}
                    onClick={() => onDeleteCartItems()}
                  >
                    Delete
                  </Button>
                </ModalFooter>
              </>
            )}
          </ModalContent>
        </Modal>
      </>
    </>
  );
};
