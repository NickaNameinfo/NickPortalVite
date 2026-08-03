import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  useDisclosure,
  Image,
  Tabs,
  Tab,
  Textarea,
  Tooltip,
  CardFooter,
  Select,
  SelectItem,
  Input,
  Chip,
} from "@nextui-org/react";
import React from "react";
import {
  formatVariantLabel,
  getUniqueVariantColors,
  getVariantColor,
  getVariantKeysForColor,
  getVariantSize,
  mapHasColors,
} from "../../utils/sizeVariantHelpers";
import {
  IconHeart,
  IconLocation,
  IconMapRound,
  IconNext,
  IconPrev,
  IconShare,
  IconTick,
  ModalCloseIcon,
} from "../Icons";
import { infoData } from "../../configData";
import { useAppDispatch, useAppSelector } from "../Common/hooks";
import { Link, useParams } from "react-router-dom";
import Lightbox from "yet-another-react-lightbox";
import { RowsPhotoAlbum } from "react-photo-album";
import {
  useGetCartByProductIdQuery,
  useAddCartMutation,
  useUpdateCartMutation,
  useGetStoresByIdQuery,
  useGetStoresQuery,
  useAddOrderMutation,
  useAddProductFeedbackMutation,
  useGetProductFeedbackByIdQuery,
  useGetOneDaySettingsQuery,
  useQuoteOneDayDeliveryMutation,
} from "../../views/pages/Store/Service.mjs";
import {
  onRefreshCart,
  onUpdateCartModal,
  onUpdateProductDetailsModal,
} from "../Common/globalSlice";
import StoreCard from "../Card/StoreCard";
import { toast } from "react-toastify";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import StarRating from "../Input/Ratings";
import { BuyCard } from "../Card/BuyCard";
import {
  adjustCartDeliveryQty,
  removeCartDeliverySplit,
  getProductDeliveryTotalQty,
  getProductDeliverySplit,
} from "../../utils/shoppingMode.mjs";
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
  resolveOneDayLinePrice,
  resolveOneDayTrialPrice,
} from "../../utils/productOneDay.mjs";

interface ProductDetailProps {
  isOpen: any;
  item: any;
}

export const ProductDetail = (props: ProductDetailProps) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [customization, setCustomization] = React.useState(null);
  const [selectedSize, setSelectedSize] = React.useState<string>("");
  const [selectedColor, setSelectedColor] = React.useState<string>("");
  const [selectedWeight, setSelectedWeight] = React.useState<string>("");
  const [currentPrice, setCurrentPrice] = React.useState<number>(0);
  const [currentStock, setCurrentStock] = React.useState<number>(0);
  const [currentDiscount, setCurrentDiscount] = React.useState<number>(0);
  const [originalPrice, setOriginalPrice] = React.useState<number>(0);
  const [sizeUnitSizeMap, setSizeUnitSizeMap] = React.useState<Record<string, { color?: string; size?: string; unitSize: string; qty: string; price: string; discount: string; discountPer?: string; total: string; grandTotal: string }> | null>(null);
  const [feedback, setFeedback] = React.useState<string>("");
  const [rating, setRating] = React.useState<number>(0);
  const [orderDeliveryType, setOrderDeliveryType] = React.useState<"oneday" | "standard">("standard");
  const [oneDayCustomerLat, setOneDayCustomerLat] = React.useState("");
  const [oneDayCustomerLng, setOneDayCustomerLng] = React.useState("");
  const [oneDayLocationInput, setOneDayLocationInput] = React.useState("");
  const [oneDayQuote, setOneDayQuote] = React.useState<any>(null);
  const [isFetchingOneDayLocation, setIsFetchingOneDayLocation] = React.useState(false);
  const [orderTabKey, setOrderTabKey] = React.useState<string>("standardOrder");
  const onRefresh = useAppSelector((state) => state.globalConfig.onRefreshCart);
  const shoppingDeliveryMode = useAppSelector(
    (state) => state.globalConfig.shoppingDeliveryMode
  );
  const useOneDayPrice = shoppingDeliveryMode === "oneday";
  const notify = (value) => toast(value);
  const MySwal = withReactContent(Swal);
  const userId = getCookie("id") || localStorage.getItem("id");

  const storeId = Number(
    props?.item?.supplierId ??
      props?.item?.storeId ??
      props?.item?.store_id ??
      props?.item?.product?.createdId ??
      props?.item?.product?.supplierId ??
      0
  );

  const {
    data: storeDetails,
    error,
    refetch,
  } = useGetStoresByIdQuery(storeId, { skip: !storeId });

  const storeRow = React.useMemo(
    () => normalizeStoreRow(storeDetails),
    [storeDetails]
  );

  let productId = {
    id: userId,
    productId: props?.item?.product?.id
      ? props?.item?.product?.id
      : props?.item?.id,
  };
  const {
    data: cart,
    error: cartError,
    refetch: cartRefetch,
  } = useGetCartByProductIdQuery(productId, { skip: !productId });

  const isOpenCartModal = useAppSelector(
    (state) => state.globalConfig.isOpenCartModal
  );

  const [addCart] = useAddCartMutation();
  const [updateCart] = useUpdateCartMutation();
  const [addProductFeedback] = useAddProductFeedbackMutation();
  const [quoteOneDayDelivery, { isLoading: isQuotingOneDay }] =
    useQuoteOneDayDeliveryMutation();
  const dispatch = useAppDispatch();
  const [index, setIndex] = React.useState(-1);
  const [productImageIndex, setProductImageIndex] = React.useState(-1);

  // Get product photos for gallery
  const product = props?.item?.product || props?.item;

  const { data: oneDaySettingsRes } = useGetOneDaySettingsQuery(storeId, {
    skip: !storeId,
  });

  const oneDayStoreEnabled =
    oneDaySettingsRes?.data?.oneDayDeliveryEnabled === true ||
    oneDaySettingsRes?.data?.oneDayDeliveryEnabled === 1 ||
    oneDaySettingsRes?.data?.oneDayDeliveryEnabled === "1";

  const resolveOneDayPrice = React.useCallback(() => {
    const p = props?.item?.product || props?.item;
    if (isOneDayTrialOnlyProduct(p)) {
      return resolveOneDayTrialPrice(p);
    }
    const oneDay = Number(p?.oneDayPrice);
    return oneDay > 0 ? oneDay : null;
  }, [props?.item]);

  const isTrialOnlyProduct = isOneDayTrialOnlyProduct(
    props?.item?.product || props?.item
  );

  const showOneDayOption =
    oneDayStoreEnabled &&
    (isTrialOnlyProduct ||
      isOneDayProductItem(props?.item) ||
      resolveOneDayLinePrice(props?.item?.product || props?.item) != null ||
      Number(product?.oneDayPrice) > 0);

  React.useEffect(() => {
    if (!showOneDayOption) {
      setOrderDeliveryType("standard");
      setOrderTabKey("standardOrder");
      return;
    }
    if (isTrialOnlyProduct) {
      setOrderDeliveryType("oneday");
      setOrderTabKey("oneDayOrder");
      return;
    }
    if (useOneDayPrice || shoppingDeliveryMode === "oneday") {
      setOrderDeliveryType("oneday");
      setOrderTabKey("oneDayOrder");
    }
  }, [showOneDayOption, isTrialOnlyProduct, useOneDayPrice, shoppingDeliveryMode, props?.item?.product?.id]);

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
        toast.success("Current location captured");
      },
      (err) => {
        setIsFetchingOneDayLocation(false);
        toast.error(err?.message || "Could not get your location");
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
    if (!props?.isOpen?.isOpen || !showOneDayOption) return;
    const lat = localStorage.getItem("latitude");
    const lng = localStorage.getItem("longitude");
    if (lat && lng && !oneDayCustomerLat && !oneDayCustomerLng) {
      setOneDayCustomerLat(lat);
      setOneDayCustomerLng(lng);
      setOneDayLocationInput(`${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`);
    }
  }, [props?.isOpen?.isOpen, showOneDayOption, oneDayCustomerLat, oneDayCustomerLng]);

  const runOneDayQuote = React.useCallback(async () => {
    if (!storeId || !oneDayCustomerLat || !oneDayCustomerLng) return;
    const settingsData = oneDaySettingsRes?.data;
    const customerLat = Number(oneDayCustomerLat);
    const customerLng = Number(oneDayCustomerLng);
    const clientQuote = settingsData
      ? computeClientOneDayQuote(
          settingsData,
          customerLat,
          customerLng,
          storeRow
        )
      : null;
    const effectiveMaxRadius = settingsData
      ? getEffectiveMaxRadiusKm(settingsData)
      : undefined;

    let apiQuote: any = null;
    try {
      const res: any = await quoteOneDayDelivery({
        storeId,
        customerLat,
        customerLng,
        ...(effectiveMaxRadius != null
          ? { maxDeliveryRadiusKm: effectiveMaxRadius }
          : {}),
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
    }
  }, [
    storeId,
    oneDayCustomerLat,
    oneDayCustomerLng,
    oneDaySettingsRes?.data,
    storeRow,
    quoteOneDayDelivery,
  ]);

  React.useEffect(() => {
    if (orderDeliveryType === "oneday" && oneDayCustomerLat && oneDayCustomerLng) {
      runOneDayQuote();
    } else if (orderDeliveryType !== "oneday") {
      setOneDayQuote(null);
    }
  }, [orderDeliveryType, oneDayCustomerLat, oneDayCustomerLng, runOneDayQuote]);

  const oneDaySettingsData = oneDaySettingsRes?.data;
  const storeCoords = React.useMemo(
    () => resolveStoreCoordinates(storeRow, oneDaySettingsData),
    [storeRow, oneDaySettingsData]
  );
  const storeLat = storeCoords?.lat;
  const storeLng = storeCoords?.lng;
  const hasStoreGps = storeCoords != null;
  const storeMapsUrl = storeCoords?.locationUrl || null;
  const hasOneDayLocation = Boolean(oneDayCustomerLat && oneDayCustomerLng);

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
        haversineKm(storeLat, storeLng, customerLat, customerLng) * 100
      ) / 100
    );
  }, [
    oneDayQuote?.distanceKm,
    hasOneDayLocation,
    hasStoreGps,
    storeLat,
    storeLng,
    oneDayCustomerLat,
    oneDayCustomerLng,
  ]);

  const maxOneDayRadiusKm = oneDaySettingsData
    ? getEffectiveMaxRadiusKm(oneDaySettingsData)
    : oneDayQuote?.maxDeliveryRadiusKm ?? null;

  const productPhotos = React.useMemo(() => {
    const photos: Array<{ src: string; width: number; height: number }> = [];

    // Add main photo first
    const mainPhoto = product?.photo || props?.item?.photo;
    if (mainPhoto) {
      photos.push({
        src: mainPhoto,
        width: 3840,
        height: 3840,
      });
    }

    // Add sub photos (productphotos)
    if (product?.productphotos && Array.isArray(product.productphotos)) {
      product.productphotos.forEach((photo: any) => {
        const imgUrl = photo?.imgUrl || photo?.url || photo;
        if (imgUrl && typeof imgUrl === 'string') {
          photos.push({
            src: imgUrl,
            width: 3840,
            height: 3840,
          });
        }
      });
    }

    return photos;
  }, [product, props?.item]);

  // Get product ID for feedback
  const productIdForFeedback = props?.item?.product?.id || props?.item?.id;

  const deliverySplit = React.useMemo(
    () => getProductDeliverySplit(productIdForFeedback),
    [productIdForFeedback, cart?.data?.qty, onRefresh]
  );

  const lineCartQty =
    orderDeliveryType === "oneday"
      ? deliverySplit.oneday.qty
      : deliverySplit.standard.qty;

  const selectDeliveryType = (type: "oneday" | "standard") => {
    setOrderDeliveryType(type);
    setOrderTabKey(type === "oneday" ? "oneDayOrder" : "standardOrder");
  };

  // Get feedback by product ID (optional - to show existing feedbacks)
  const {
    data: productFeedbackData,
    refetch: refetchFeedback,
  } = useGetProductFeedbackByIdQuery(productIdForFeedback, {
    skip: !productIdForFeedback
  });

  // Parse sizeUnitSizeMap and set initial price
  React.useEffect(() => {
    const product = props?.item?.product || props?.item;
    if (orderDeliveryType === "oneday") {
      const oneDay = resolveOneDayPrice();
      if (oneDay != null) {
        setCurrentPrice(oneDay);
        setOriginalPrice(oneDay);
        setCurrentDiscount(0);
        return;
      }
    }
    if (product?.sizeUnitSizeMap) {
      try {
        const parsed = typeof product.sizeUnitSizeMap === 'string'
          ? JSON.parse(product.sizeUnitSizeMap)
          : product.sizeUnitSizeMap;
        setSizeUnitSizeMap(parsed);

        // Check if product is already in cart and has a size
        const cartSize = cart?.data?.size;
        let sizeToSelect = cartSize;

        // If no size in cart, use first size as default
        if (!sizeToSelect || !parsed[sizeToSelect]) {
          sizeToSelect = Object.keys(parsed)[0];
        }

        if (sizeToSelect && parsed[sizeToSelect]) {
          setSelectedSize(sizeToSelect);
          setSelectedColor(getVariantColor(sizeToSelect, parsed[sizeToSelect]));
          const sizeData = parsed[sizeToSelect];
          // Prioritize total/grandTotal (discounted price) over price
          const sizePrice = Number(sizeData.total) || Number(sizeData.grandTotal) || Number(sizeData.price) || 0;
          if (sizePrice > 0) {
            setCurrentPrice(sizePrice);
          } else {
            // Fallback: prioritize product price over item price (item.price can be 0)
            const initialPrice = product?.total || product?.price || props?.item?.price || 0;
            setCurrentPrice(Number(initialPrice));
          }
        } else {
          // Set initial price if no sizes available
          // Fallback: prioritize product price over item price (item.price can be 0)
          const initialPrice = product?.total || product?.price || props?.item?.price || 0;
          setCurrentPrice(Number(initialPrice));
        }
      } catch (e) {
        console.warn('Failed to parse sizeUnitSizeMap:', e);
        setSizeUnitSizeMap(null);
        // Fallback: prioritize product price over item price (item.price can be 0)
        const initialPrice = product?.total || product?.price || props?.item?.price || 0;
        const initialOriginalPrice = product?.price || product?.total || props?.item?.price || 0;
        setCurrentPrice(Number(initialPrice));
        setOriginalPrice(Number(initialOriginalPrice));
        setCurrentDiscount(Number(product?.discount) || 0);
        setCurrentStock(Number(product?.unitSize) || 0);
      }
    } else {
      // Set initial price if no sizeUnitSizeMap
      // Fallback: prioritize product price over item price (item.price can be 0)
      const initialPrice = product?.total || product?.price || props?.item?.price || 0;
      const initialOriginalPrice = product?.price || product?.total || props?.item?.price || 0;
      setCurrentPrice(Number(initialPrice));
      setOriginalPrice(Number(initialOriginalPrice));
      setCurrentDiscount(Number(product?.discount) || 0);
      setCurrentStock(Number(product?.unitSize) || 0);
    }
  }, [props?.item, cart?.data?.size, orderDeliveryType, resolveOneDayPrice]);

  // Update price, discount, and stock when size changes
  React.useEffect(() => {
    if (orderDeliveryType === "oneday") {
      const oneDay = resolveOneDayPrice();
      if (oneDay != null) {
        setCurrentPrice(oneDay);
        return;
      }
    }
    if (selectedSize && sizeUnitSizeMap && sizeUnitSizeMap[selectedSize]) {
      const sizeData = sizeUnitSizeMap[selectedSize];
      const product = props?.item?.product || props?.item;

      // Prioritize total/grandTotal (discounted price) over price
      const sizePrice = Number(sizeData.total) || Number(sizeData.grandTotal) || Number(sizeData.price) || 0;
      const sizeOriginalPrice = Number(sizeData.price) || Number(product?.price) || Number(product?.total) || 0;
      const sizeDiscount = Number(sizeData.discount) || Number(sizeData.discount) || 0;
      const sizeStock = Number(sizeData.unitSize) || 0;

      if (sizePrice > 0) {
        setCurrentPrice(sizePrice);
        setOriginalPrice(sizeOriginalPrice);
        setCurrentDiscount(sizeDiscount);
        setCurrentStock(sizeStock);
      }
    } else if (!selectedSize) {
      // Reset to original price when size is cleared
      const product = props?.item?.product || props?.item;
      // Fallback: prioritize product price over item price (item.price can be 0)
      const originalPrice = product?.total || product?.price || props?.item?.price || 0;
      const originalOriginalPrice = product?.price || product?.total || props?.item?.price || 0;
      setCurrentPrice(Number(originalPrice));
      setOriginalPrice(Number(originalOriginalPrice));
      setCurrentDiscount(Number(product?.discount) || 0);
      setCurrentStock(Number(product?.unitSize) || 0);
    }
  }, [selectedSize, sizeUnitSizeMap, props?.item, orderDeliveryType, resolveOneDayPrice]);

  // React.useEffect(() => {
  //   onRefresh && dispatch(onRefreshCart(false));
  //   refetch();
  //   storesRefetch();
  // }, [onRefresh]);

  const handleAddCart = async (type) => {
    const product = props?.item?.product || props?.item;
    const productId = productIdForFeedback;
    const deliveryLine = orderDeliveryType;
    const standardPrice =
      currentPrice > 0
        ? currentPrice
        : Number(product?.total) ||
          Number(product?.price) ||
          Number(props?.item?.price) ||
          0;
    const priceToUse =
      deliveryLine === "oneday"
        ? resolveOneDayPrice() ?? standardPrice
        : standardPrice;

    const storeIdToUse =
      props?.item?.supplierId ??
      props?.item?.storeId ??
      props?.item?.store_id ??
      props?.item?.product?.createdId ??
      props?.item?.product?.supplierId ??
      "";

    const split = getProductDeliverySplit(productId);
    const currentLineQty =
      deliveryLine === "oneday" ? split.oneday.qty : split.standard.qty;
    const totalQty = split.oneday.qty + split.standard.qty;
    const delta = type === "add" ? 1 : -1;
    const newLineQty = currentLineQty + delta;
    const newTotalQty = totalQty + delta;

    if (type === "add" && sizeUnitSizeMap && Object.keys(sizeUnitSizeMap).length > 0 && !selectedSize) {
      toast.error(`Please select a ${mapHasColors(sizeUnitSizeMap) ? "color and size" : "size"}`);
      return;
    }

    const stockAvailable =
      currentStock > 0
        ? currentStock
        : selectedSize && sizeUnitSizeMap?.[selectedSize]
          ? Number(sizeUnitSizeMap[selectedSize].unitSize) || 0
          : Number(product?.unitSize) || 0;

    if (type === "add" && newTotalQty > stockAvailable) {
      toast.error(`Only ${stockAvailable} items available in stock!`);
      return;
    }

    const buildCartPayload = (qty: number) => ({
      productId,
      name: product?.name ?? props?.item?.name,
      orderId: userId,
      price: priceToUse,
      total: qty * priceToUse,
      qty,
      unitSize: selectedSize && sizeUnitSizeMap?.[selectedSize]
        ? sizeUnitSizeMap[selectedSize].unitSize
        : product?.unitSize,
      photo: product?.photo ?? props?.item?.photo,
      storeId: storeIdToUse,
      size: selectedSize || "",
      weight: selectedWeight || "",
      ...(deliveryLine === "oneday"
        ? {
            deliveryMode: "oneday",
            isOneDayDelivery: true,
            ...(isOneDayTrialOnlyProduct(product) ? { isOneDayTrial: true } : {}),
          }
        : { deliveryMode: "standard", isOneDayDelivery: false }),
    });

    const syncRemainingCart = async () => {
      const remaining = getProductDeliveryTotalQty(productId);
      if (remaining < 1) {
        if (cart?.data) {
          await updateCart(buildCartPayload(0));
        }
        removeCartDeliverySplit(productId);
      } else if (cart?.data) {
        const nextSplit = getProductDeliverySplit(productId);
        const remQty = nextSplit.oneday.qty + nextSplit.standard.qty;
        const remMode = nextSplit.oneday.qty > 0 ? "oneday" : "standard";
        const remPrice =
          remMode === "standard"
            ? nextSplit.standard.price || standardPrice
            : nextSplit.oneday.price || priceToUse;
        await updateCart({
          ...buildCartPayload(remQty),
          price: remPrice,
          total: remQty * remPrice,
          ...(remMode === "oneday"
            ? { deliveryMode: "oneday", isOneDayDelivery: true }
            : { deliveryMode: "standard", isOneDayDelivery: false }),
        });
      }
      cartRefetch();
    };

    try {
      if (newLineQty < 1) {
        adjustCartDeliveryQty(productId, deliveryLine, -currentLineQty, priceToUse);
        await syncRemainingCart();
        return;
      }

      adjustCartDeliveryQty(productId, deliveryLine, delta, priceToUse);

      if (cart?.data) {
        const result = await updateCart(buildCartPayload(newTotalQty));
        if (result?.data?.success) {
          cartRefetch();
        }
      } else {
        const result = await addCart(buildCartPayload(1));
        if (result?.data?.success) {
          cartRefetch();
        }
      }
    } catch (error: any) {
      MySwal.fire({
        title: (
          <p>
            {error?.data?.message ||
              error?.data?.error ||
              "Could not update cart"}
          </p>
        ),
      });
    }
  };

  const handleShare = () => {
    const url = window.location.href; // Get the current URL
    navigator.clipboard
      .writeText(url)
      .then(() => {
        notify("URL copied to clipboard!");
      })
      .catch((err) => {
        console.error("Failed to copy the URL: ", err);
      });
  };

  const slides = [
    {
      src: "https://nicknameinfotech.com/img/new-logo.png",
      width: 3840,
      height: 3840,
    },
    {
      src: "https://yet-another-react-lightbox.com/images/image02.jpeg",
      width: 3840,
      height: 3840,
    },
    {
      src: "https://yet-another-react-lightbox.com/images/image03.jpeg",
      width: 3840,
      height: 3840,
    },
  ];

  const handlePlaceOrder = (deliveryType: "oneday" | "standard" = orderDeliveryType) => {
    if (!userId) {
      toast.error("Please login to place order!");
      return;
    }

    if (Number(props?.item?.product?.isBooking)) {
      dispatch(
        onUpdateCartModal({
          isOpen: true,
          item: props?.item,
          qty: cart?.data?.qty,
          type: "Service",
        })
      );
      return;
    }

    const split = getProductDeliverySplit(productIdForFeedback);
    const lineQty =
      deliveryType === "oneday" ? split.oneday.qty : split.standard.qty;

    if (lineQty < 1) {
      toast.error(
        `Add quantity for ${deliveryType === "oneday" ? "one-day" : "standard"} delivery first`
      );
      selectDeliveryType(deliveryType);
      return;
    }

    if (deliveryType === "oneday") {
      if (!oneDayCustomerLat || !oneDayCustomerLng) {
        toast.error("Set your location using GPS or paste a Google Maps link");
        return;
      }
      if (oneDayQuote && oneDayQuote.serviceable === false) {
        toast.error(oneDayQuote.reason || oneDayQuote.message || "Outside one-day delivery radius");
        return;
      }
    }

    dispatch(
      onUpdateCartModal({
        isOpen: true,
        item: props?.item,
        qty: lineQty,
        type: "Product",
      })
    );
  };

  const handleAddOrder = async () => {
    handlePlaceOrder(orderDeliveryType);
  };

  const handleSubmitFeedback = async () => {
    if (!userId) {
      toast.error("Please login to submit feedback!");
      return;
    }

    if (!feedback || feedback.trim() === "") {
      toast.error("Please enter your feedback");
      return;
    }

    if (rating === 0) {
      toast.error("Please select a rating");
      return;
    }

    try {
      const product = props?.item?.product || props?.item;
      const feedbackData = {
        customerId: userId,
        productId: productIdForFeedback,
        vendorId: product?.createdType === "Vendor" ? product?.createdId : null,
        storeId: product?.createdType === "Store" ? product?.createdId : (props?.item?.supplierId || null),
        feedBack: feedback.trim(),
        rating: rating,
        customizedMessage: feedback.trim(),
      };

      const result = await addProductFeedback(feedbackData).unwrap();

      if (result?.success) {
        toast.success("Feedback submitted successfully!");
        setFeedback("");
        setRating(0);
        refetchFeedback();
      } else {
        toast.error("Failed to submit feedback. Please try again.");
      }
    } catch (error) {
      console.error("Error submitting feedback:", error);
      toast.error(error?.data?.msg || "Failed to submit feedback. Please try again.");
    }
  };

  return (
    <>
      <Modal
        size={"5xl"}
        isOpen={props?.isOpen}
        onClose={() => {
          if (props?.isOpen && cart?.data?.qty && cart?.data?.qty !== 0) {
            dispatch(
              onUpdateProductDetailsModal({
                isOpen: false,
                item: null,
              })
            );
          }
        }}
        placement="center"
        scrollBehavior="inside"
        backdrop="blur"
        hideCloseButton
      >
        <ModalContent>
          {(onClose) => (
            <>
              <ModalCloseIcon
                onClick={() => {
                  dispatch(
                    onUpdateProductDetailsModal({
                      isOpen: false,
                      item: null,
                    })
                  );
                }}
                className="modalIconClose"
              />
              <ModalBody className="p-5">
                <div className="grid xm:grid-cols-2 mm:grid-cols-2  sm:grid-cols-2 ml:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-3 3xl:grid-cols-3 gap-4">
                  <div className="">
                    <Card className="p-4 bg-default/40 mm:w-full ml:w-full">
                      <CardBody className="overflow-visible p-0 relative">
                        {showOneDayOption && (
                          <Chip
                            size="sm"
                            color="warning"
                            variant="flat"
                            className="absolute top-2 left-2 z-10 font-semibold"
                          >
                            1-Day Available
                          </Chip>
                        )}
                        <Image
                          alt="Card background"
                          src={`${props?.item?.product?.photo ?? props?.item?.photo}`}
                          width="100%"
                          radius="lg"
                          className="w-full object-contain md:h-[222px] xm:h-[150px] mm:h-[150px]  ml:h-[150px] cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={() => {
                            if (productPhotos.length > 0) {
                              setProductImageIndex(0);
                            }
                          }}
                        />
                      </CardBody>
                    </Card>
                    {/* Product Photos Thumbnail Gallery */}
                    {productPhotos.length > 1 && (
                      <div className="mt-2 flex gap-2 overflow-x-auto pb-2 justify-center items-center">
                        {productPhotos.slice(0, 5).map((photo, idx) => (
                          <div
                            key={idx}
                            className="flex-shrink-0 cursor-pointer border-2 rounded-lg overflow-hidden hover:border-blue-500 transition-colors flex items-center justify-center"
                            style={{
                              borderColor: productImageIndex === idx ? '#3b82f6' : '#e5e7eb',
                            }}
                            onClick={() => setProductImageIndex(idx)}
                          >
                            <Image
                              alt={`Product photo ${idx + 1}`}
                              src={photo.src}
                              width={30}
                              height={30}
                              className="object-cover"
                              radius="sm"
                            />
                          </div>
                        ))}
                        {productPhotos.length > 5 && (
                          <div className="flex-shrink-0 flex items-center justify-center w-[30px] h-[30px] border-2 border-dashed border-gray-300 rounded-lg text-xs text-gray-500">
                            +{productPhotos.length - 5}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="sm:px-2 xl:col-span-1 lg:col-span-1 md:order-3 xm:order-3 mm:order-3 ml:order-3 md:col-span-2 xm:col-span-2 mm:col-span-2 ml:col-span-2 ">
                    <div className="">
                      <h2 className="text-xl truncate font-bold">
                        {props?.item?.product?.name
                          ? props?.item?.product?.name
                          : props?.item?.name}
                      </h2>
                      {/* Discount Badge */}
                      {currentDiscount > 0 && (
                        <div className="my-2">
                          <span className="inline-block px-3 py-1 bg-red-100 text-red-700 text-xs font-bold rounded border border-red-300">
                            {currentDiscount.toFixed(0)}% OFF
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between items-center mt-2">
                        <div className="flex items-center gap-2">
                          <p className="text-black text-lg font-normal">
                            Rs: {currentPrice > 0 ? currentPrice.toFixed(0) : (() => {
                              const product = props?.item?.product || props?.item;
                              return product?.total || product?.price || props?.item?.price || 0;
                            })()}
                          </p>
                          {/* Show original price with strikethrough if there's a discount */}
                          {currentDiscount > 0 && originalPrice > currentPrice && (
                            <p className="text-gray-400 text-sm line-through">
                              Rs: {originalPrice.toFixed(0)}
                            </p>
                          )}
                        </div>
                        <div className="text-sm">
                          <small
                            style={{
                              color: "#999",
                              paddingLeft: "10px",
                            }}
                          >
                            {currentStock > 0 ? currentStock : (selectedSize && sizeUnitSizeMap && sizeUnitSizeMap[selectedSize]
                              ? sizeUnitSizeMap[selectedSize].unitSize
                              : (props?.item?.product?.unitSize ? props?.item?.product?.unitSize : props?.item?.product?.qty) || 0)}
                          </small>{" "}
                          Stocks
                        </div>
                      </div>
                      {showOneDayOption && (
                        <div className="mt-3 p-3 rounded-xl border-2 border-primary/30 bg-primary/5 shadow-sm">
                          <p className="text-sm font-semibold text-gray-800 mb-2">
                            {isTrialOnlyProduct ? "Trial delivery" : "Delivery type"}
                          </p>
                          {isTrialOnlyProduct ? (
                            <p className="text-xs font-medium text-amber-800 px-1">
                              Trial only · ₹{resolveOneDayTrialPrice(product)} trial fee + delivery charge
                            </p>
                          ) : (
                          <>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => selectDeliveryType("oneday")}
                              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border-2 text-sm font-semibold transition-all ${
                                orderDeliveryType === "oneday"
                                  ? "border-amber-500 bg-amber-100 text-amber-900 shadow-md ring-2 ring-amber-300/50"
                                  : "border-gray-200 bg-white text-gray-600 hover:border-amber-300 hover:bg-amber-50"
                              }`}
                            >
                              <span
                                className={`w-3 h-3 rounded-full border-2 flex-shrink-0 ${
                                  orderDeliveryType === "oneday"
                                    ? "border-amber-600 bg-amber-600"
                                    : "border-gray-300 bg-white"
                                }`}
                              />
                              One-Day
                            </button>
                            <button
                              type="button"
                              onClick={() => selectDeliveryType("standard")}
                              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border-2 text-sm font-semibold transition-all ${
                                orderDeliveryType === "standard"
                                  ? "border-primary bg-primary/15 text-primary shadow-md ring-2 ring-primary/30"
                                  : "border-gray-200 bg-white text-gray-600 hover:border-primary/40 hover:bg-primary/5"
                              }`}
                            >
                              <span
                                className={`w-3 h-3 rounded-full border-2 flex-shrink-0 ${
                                  orderDeliveryType === "standard"
                                    ? "border-primary bg-primary"
                                    : "border-gray-300 bg-white"
                                }`}
                              />
                              Standard
                            </button>
                          </div>
                          {orderDeliveryType === "oneday" && resolveOneDayPrice() != null && (
                            <p className="text-xs font-medium text-amber-800 mt-2 px-1">
                              One-day price · Cash on delivery only
                            </p>
                          )}
                          {orderDeliveryType === "standard" && (
                            <p className="text-xs font-medium text-primary mt-2 px-1">
                              Standard delivery · saved address at checkout
                            </p>
                          )}
                          </>
                          )}
                        </div>
                      )}
                      {/* Color + Size Selection */}
                      {sizeUnitSizeMap && Object.keys(sizeUnitSizeMap).length > 0 && (
                        <div className="mt-3">
                          {mapHasColors(sizeUnitSizeMap) && (
                            <div className="mb-3">
                              <div className="mb-2">
                                <span className="text-gray-600 text-sm">Color: </span>
                                <span className="font-semibold text-black text-sm">
                                  {selectedColor ? selectedColor.toUpperCase() : "Select"}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {getUniqueVariantColors(sizeUnitSizeMap).map((color) => {
                                  const isSelected =
                                    selectedColor.trim().toLowerCase() ===
                                    color.trim().toLowerCase();
                                  return (
                                    <button
                                      key={color}
                                      type="button"
                                      onClick={() => {
                                        setSelectedColor(color);
                                        const keys = getVariantKeysForColor(
                                          sizeUnitSizeMap,
                                          color
                                        );
                                        const nextKey =
                                          keys.find((k) => k === selectedSize) ||
                                          keys[0] ||
                                          "";
                                        if (nextKey) {
                                          setSelectedSize(nextKey);
                                          if (orderDeliveryType === "oneday") return;
                                          const sizeData = sizeUnitSizeMap[nextKey];
                                          const sizePrice =
                                            Number(sizeData.total) ||
                                            Number(sizeData.grandTotal) ||
                                            Number(sizeData.price) ||
                                            0;
                                          const sizeOriginalPrice = Number(sizeData.price) || 0;
                                          const sizeDiscount = Number(sizeData.discount) || 0;
                                          const sizeStock = Number(sizeData.unitSize) || 0;
                                          if (sizePrice > 0) {
                                            setCurrentPrice(sizePrice);
                                            setOriginalPrice(sizeOriginalPrice);
                                            setCurrentDiscount(sizeDiscount);
                                            setCurrentStock(sizeStock);
                                          }
                                        }
                                      }}
                                      className={`
                                        px-4 py-2 rounded border-2 transition-all text-sm
                                        ${isSelected
                                          ? "border-blue-600 bg-blue-50 text-black font-medium"
                                          : "border-dashed border-gray-300 bg-white text-black hover:border-gray-400"
                                        }
                                        min-w-[80px] text-center
                                      `}
                                    >
                                      {color.toUpperCase()}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                          <div className="mb-2">
                            <span className="text-gray-600 text-sm">Size: </span>
                            <span className="font-semibold text-black text-sm">
                              {selectedSize
                                ? formatVariantLabel(
                                    selectedSize,
                                    sizeUnitSizeMap[selectedSize]
                                  ).toUpperCase()
                                : "Select"}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {(mapHasColors(sizeUnitSizeMap) && selectedColor
                              ? getVariantKeysForColor(sizeUnitSizeMap, selectedColor)
                              : Object.keys(sizeUnitSizeMap)
                            ).map((size) => {
                              const sizeData = sizeUnitSizeMap[size];
                              const isSelected = selectedSize === size;
                              const unitSize = sizeData.unitSize || "";
                              const sizeOnly = getVariantSize(size, sizeData);

                              return (
                                <button
                                  key={size}
                                  type="button"
                                  onClick={() => {
                                    setSelectedSize(size);
                                    setSelectedColor(getVariantColor(size, sizeData));
                                    if (orderDeliveryType === "oneday") return;
                                    const sizePrice = Number(sizeData.total) || Number(sizeData.grandTotal) || Number(sizeData.price) || 0;
                                    const sizeOriginalPrice = Number(sizeData.price) || 0;
                                    const sizeDiscount = Number(sizeData.discount) || Number(sizeData.discount) || 0;
                                    const sizeStock = Number(sizeData.unitSize) || 0;

                                    if (sizePrice > 0) {
                                      setCurrentPrice(sizePrice);
                                      setOriginalPrice(sizeOriginalPrice);
                                      setCurrentDiscount(sizeDiscount);
                                      setCurrentStock(sizeStock);
                                    }
                                  }}
                                  className={`
                                    px-4 py-2 rounded border-2 transition-all text-sm
                                    ${isSelected
                                      ? 'border-blue-600 bg-blue-50 text-black font-medium'
                                      : 'border-dashed border-gray-300 bg-white text-black hover:border-gray-400'
                                    }
                                    min-w-[80px] text-center
                                  `}
                                >
                                  {unitSize
                                    ? `${sizeOnly.toUpperCase()}: ${unitSize}`
                                    : sizeOnly.toUpperCase()}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {(Number(props?.item?.product?.isEnableEcommerce) === 1 ||
                        Number(props?.item?.isEnableEcommerce) === 1) && (
                          <div className="flex items-center justify-between mt-2">
                            <div className="">
                              <div className="flex justify-between items-center rounded-xl bg-gray-100 lg:h-unit-xl">
                                <Button
                                  className="bg-gray-100 p-0 m-0 text-base font-semibold xm:h-unit-8 xm:px-4 lg:px-3"
                                  radius="full"
                                  isIconOnly
                                  size="md"
                                  onClick={() => handleAddCart("remove")}
                                >
                                  -
                                </Button>
                                <p className="bg-gray-100 text-sm font-semibold p-0 m-0">
                                  {lineCartQty}
                                </p>
                                <Button
                                  className="bg-gray-100 p-0 m-0 text-base font-semibold xm:h-unit-8 xm:px-4 lg:px-3"
                                  radius="full"
                                  isIconOnly
                                  size={"md"}
                                  onClick={() => handleAddCart("add")}
                                >
                                  +
                                </Button>
                              </div>
                            </div>
                            <div className="">
                              <Button
                                className="xm:h-unit-8 xm:px-4 lg:px-3 lg:h-unit-xl"
                                color="primary"
                                variant="ghost"
                                radius="lg"
                                size={"md"}
                                onClick={() => {
                                  if (userId) {
                                    dispatch(onUpdateCartModal({
                                      isOpen: true,
                                      item: props?.item,
                                      qty: cart?.data?.qty ? cart?.data?.qty : 0,
                                      type: "Product",
                                    }));
                                  } else {
                                    toast.error("Please login to add to cart!");
                                  }
                                }}
                              >
                                View Cart
                              </Button>
                            </div>
                          </div>
                        )}
                      <div className="grid grid-cols-12 justify-between items-center mt-4">
                        <div className="col-span-8">
                          <div className="flex items-center justify-between pb-2.5">
                            <p className="text-sm font-normal">Per Order</p>
                            <IconTick
                              fill={
                                props?.item?.product?.paymentMode?.includes(
                                  "1"
                                ) || props?.item?.paymentMode?.includes("1")
                                  ? "#49A84C"
                                  : "red"
                              }
                            />
                          </div>
                          <div className="flex items-center justify-between pb-2.5">
                            <p className="text-sm font-normal">
                              Online Payment
                            </p>
                            <IconTick
                              fill={
                                props?.item?.product?.paymentMode?.includes(
                                  "2"
                                ) || props?.item?.paymentMode?.includes("2")
                                  ? "#49A84C"
                                  : "red"
                              }
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-normal">
                              Cash On Delivery
                            </p>
                            <IconTick
                              fill={
                                props?.item?.product?.paymentMode?.includes(
                                  "2"
                                ) || props?.item?.paymentMode?.includes("2")
                                  ? "#49A84C"
                                  : "red"
                              }
                            />
                          </div>
                        </div>
                        <div className="col-span-4 ms-4 flex flex-col justify-between h-full">
                          <div className="flex items-center justify-end ">
                            <div className="flex gap-5 items-center">
                              <Link to={storeRow?.location} target="_blank">
                                <Button
                                  size="sm"
                                  isIconOnly
                                  aria-label="Like"
                                  color="primary"
                                  variant="bordered"
                                >
                                  <IconLocation fill="#4C86F9" />
                                </Button>
                              </Link>
                              <Button
                                size="sm"
                                color="success"
                                variant="bordered"
                                isIconOnly
                                onClick={() => handleShare()}
                              >
                                <IconShare fill="#49A84C" />
                              </Button>
                            </div>
                          </div>
                          <div className="flex items-center justify-end mb-1.5">
                            <div className="flex gap-5 items-center">
                              <Link to={storeRow?.website} target="_blank">
                                <Button
                                  size="sm"
                                  isIconOnly
                                  aria-label="Like"
                                  color="danger"
                                  variant="bordered"
                                >
                                  <IconMapRound fill="#FF0000" />
                                </Button>
                              </Link>
                              <Button
                                size="sm"
                                color="danger"
                                variant="bordered"
                                isIconOnly
                              >
                                <IconHeart fill="#FF0000" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex xl:order-3 lg:order-3">
                    <div className="relative mm:w-10/12 ml:w-10/12 ">
                      <span className="bg-red z-50 right-0 absolute text-white text-xs font-medium px-2.5 py-1 rounded-se-xl rounded-es-xl dark:bg-gray-700 dark:text-gray-300">
                        Ad
                      </span>
                      <Image
                        isZoomed
                        className="w-full object-contain md:h-[222px] xm:h-[150px] mm:h-[145px] ml:h-[145px]"
                        height={300}
                        alt="Here no Image"
                        src="https://nicknameinfotech.com/img/new-logo.png"
                      />
                    </div>
                  </div>

                </div>

                <div className="grid grid-cols-2">
                  <div className="">
                    <div className="description me-2">
                      <div className="flex w-full flex-col">
                        <Tabs
                          aria-label="Options"
                          color="default"
                          variant="solid"
                        // className="flex-col"
                        >
                          <Tab
                            key="photos"
                            title={
                              <div className="flex items-center space-x-2 ">
                                {/* <GalleryIcon /> */}
                                <span>Description</span>
                              </div>
                            }
                          >
                            <Card className="min-h-[170px]">
                              <CardBody>
                                {props?.item?.product?.sortDesc
                                  ? props?.item?.product?.sortDesc
                                  : props?.item?.sortDesc}
                              </CardBody>

                            </Card>
                            {Number(props?.item?.product?.isBooking) ?
                              <div className="flex justify-end mt-2">
                                <Button
                                  variant="ghost"
                                  color={"success"}
                                  className={"mr-3"}
                                  onClick={() => {
                                    if (userId) {
                                      handleAddOrder()
                                    } else {
                                      toast.error("Please login to place order!");
                                    }
                                  }}
                                >Book Service</Button>
                              </div> : null
                            }
                          </Tab>
                          {/* <Tab
                            key="music"
                            title={
                              <div className="flex items-center space-x-2">
                                <span>Product Images</span>
                              </div>
                            }
                          >
                            <Card className="min-h-[170px]">
                              <CardBody>
                                {" "}
                                <RowsPhotoAlbum
                                  photos={slides}
                                  targetRowHeight={150}
                                  onClick={({ index: current }) =>
                                    setIndex(current)
                                  }
                                />
                              </CardBody>
                            </Card>
                          </Tab> */}
                        </Tabs>
                      </div>
                    </div>
                  </div>
                  <div className="min-h-[170px]">
                    <Tabs
                      aria-label="Options"
                      color="default"
                      variant="solid"
                      selectedKey={orderTabKey}
                      onSelectionChange={(key) => {
                        const tabKey = String(key);
                        setOrderTabKey(tabKey);
                        if (tabKey === "oneDayOrder") selectDeliveryType("oneday");
                        else if (tabKey === "standardOrder") selectDeliveryType("standard");
                      }}
                    >

                      {Number(props?.item?.product?.isEnableEcommerce) && showOneDayOption && (
                        <Tab
                          key="oneDayOrder"
                          title={
                            <div className="flex items-center space-x-2">
                              <span>One-Day Order</span>
                            </div>
                          }
                        >
                          <Card className="min-h-[170px]">
                            <CardBody>
                              <h2 className="font-bold my-2">
                                {isTrialOnlyProduct ? "Trial delivery" : "One-day delivery"}
                              </h2>
                              <p className="text-sm text-gray-600 mb-3">
                                {isTrialOnlyProduct
                                  ? "Order a trial unit. Pay trial fee (if set) plus delivery charge."
                                  : "Delivered today. Pay online advance at checkout."}
                              </p>
                              <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-3 mb-3 space-y-2">
                                <div className="flex items-start gap-2">
                                  <Button
                                    size="sm"
                                    color="success"
                                    variant="flat"
                                    isIconOnly
                                    isLoading={isFetchingOneDayLocation}
                                    onClick={captureCurrentLocation}
                                  >
                                    <IconLocation fill="#16a34a" />
                                  </Button>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-emerald-900">
                                      Current location
                                    </p>
                                    {hasOneDayLocation ? (
                                      <p className="text-xs font-mono text-emerald-800 truncate">
                                        {Number(oneDayCustomerLat).toFixed(5)},{" "}
                                        {Number(oneDayCustomerLng).toFixed(5)}
                                      </p>
                                    ) : (
                                      <p className="text-xs text-emerald-700">
                                        Use GPS or paste a Google Maps link below
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <div className="border-t border-emerald-200 pt-2">
                                  <p className="text-sm font-semibold text-emerald-900 mb-1">
                                    Google Maps location
                                  </p>
                                  <p className="text-xs text-emerald-700 mb-2">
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
                                      className="flex-1 min-w-0 rounded-lg border border-emerald-200 bg-white px-2 py-1.5 text-xs text-emerald-950 placeholder:text-emerald-600/70 focus:outline-none focus:ring-2 focus:ring-emerald-300 resize-y"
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
                                <div className="border-t border-emerald-200 pt-2">
                                  <p className="text-sm font-semibold text-emerald-900">
                                    Shop location
                                    {storeRow?.storename
                                      ? ` · ${storeRow.storename}`
                                      : ""}
                                  </p>
                                  {hasStoreGps ? (
                                    <>
                                      <p className="text-xs font-mono text-emerald-800 truncate">
                                        {storeLat.toFixed(5)}, {storeLng.toFixed(5)}
                                      </p>
                                      {storeMapsUrl && (
                                        <a
                                          href={storeMapsUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="text-xs text-emerald-700 underline"
                                        >
                                          Open in Google Maps
                                        </a>
                                      )}
                                    </>
                                  ) : (
                                    <p className="text-xs text-amber-700">
                                      Add a Google Maps link in store details or GPS in one-day settings
                                    </p>
                                  )}
                                </div>
                                {oneDayDistanceKm != null && (
                                  <div className="border-t border-emerald-200 pt-2">
                                    <p className="text-sm font-semibold text-emerald-900">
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
                              {isQuotingOneDay && (
                                <p className="text-sm text-gray-500 mb-2">Checking delivery...</p>
                              )}
                              {oneDayQuote && (
                                <div
                                  className={`text-sm mb-3 p-2 rounded ${
                                    oneDayQuote.serviceable === false
                                      ? "bg-red-50 text-red-700"
                                      : "bg-green-50 text-green-700"
                                  }`}
                                >
                                  {oneDayQuote.serviceable === false ? (
                                    <>
                                      {oneDayQuote.reason ||
                                        oneDayQuote.message ||
                                        "Outside delivery radius"}
                                      {oneDayDistanceKm != null &&
                                      maxOneDayRadiusKm != null &&
                                      /radius|km away/i.test(
                                        String(oneDayQuote.reason || oneDayQuote.message || "")
                                      )
                                        ? ` · You are ${oneDayDistanceKm.toFixed(2)} km away (max ${maxOneDayRadiusKm} km)`
                                        : ""}
                                    </>
                                  ) : (
                                    <>
                                      Delivery charge: Rs{" "}
                                      {Number(
                                        oneDayQuote.deliveryCharge ??
                                          oneDayQuote.deliveryFee ??
                                          0
                                      ).toFixed(0)}
                                      {oneDayDistanceKm != null
                                        ? ` · ${oneDayDistanceKm.toFixed(2)} km from shop`
                                        : ""}
                                      {" · "}
                                      Cash on delivery only
                                    </>
                                  )}
                                </div>
                              )}
                              {deliverySplit.oneday.qty > 0 && (
                                <p className="text-xs text-gray-500 mb-2">
                                  One-day qty in cart: {deliverySplit.oneday.qty}
                                </p>
                              )}
                              <div className="flex justify-end mt-2">
                                <Button
                                  variant="ghost"
                                  color={deliverySplit.oneday.qty < 1 ? "default" : "success"}
                                  disabled={deliverySplit.oneday.qty < 1}
                                  className={
                                    deliverySplit.oneday.qty < 1
                                      ? "cursor-not-allowed mr-3"
                                      : "mr-3"
                                  }
                                  onClick={() => handlePlaceOrder("oneday")}
                                >
                                  Place One-Day Order
                                </Button>
                              </div>
                            </CardBody>
                          </Card>
                        </Tab>
                      )}

                      {Number(props?.item?.product?.isEnableEcommerce) && !isTrialOnlyProduct && (
                        <Tab
                          key="standardOrder"
                          title={
                            <div className="flex items-center space-x-2">
                              <span>Standard Order</span>
                            </div>
                          }
                        >
                        <Card className="min-h-[170px]">
                          <CardBody>
                            <h2 className="font-bold my-2">Give delivery details</h2>
                            <Textarea
                              classNames={{
                                base: "max-w-[100%]",
                                input: "resize-y min-h-[120px]",
                              }}
                              placeholder="Enter your delivery address and details"
                              onChange={(e) => setCustomization(e.target.value)}
                              errorMessage={
                                !customization
                                  ? "Please enter your customization details"
                                  : null
                              }
                            />
                            {deliverySplit.standard.qty > 0 && (
                              <p className="text-xs text-gray-500 mt-2">
                                Standard qty in cart: {deliverySplit.standard.qty}
                              </p>
                            )}
                            <div className="flex justify-end mt-2">
                              <Button
                                variant="ghost"
                                color={deliverySplit.standard.qty < 1 ? "default" : "success"}
                                disabled={deliverySplit.standard.qty < 1}
                                className={deliverySplit.standard.qty < 1 ? "cursor-not-allowed mr-3" : "mr-3"}
                                onClick={() => handlePlaceOrder("standard")}
                              >Place Standard Order</Button>
                            </div>
                          </CardBody>
                        </Card>
                      </Tab>
                      )}

                      {Number(props?.item?.product?.isEnableCustomize) && <Tab
                        key="Customize"
                        title={
                          <div className="flex items-center space-x-2">
                            {/* <GalleryIcon /> */}
                            <span>Customize Order</span>
                          </div>
                        }
                      >
                        <Card className="min-h-[170px]">
                          <CardBody>
                            <h2 className="font-bold my-2">Please enter your customization details</h2>
                            <Textarea
                              classNames={{
                                base: "max-w-[100%]",
                                input: "resize-y min-h-[120px]",
                              }}
                              placeholder="Enter your details"
                              onChange={(e) => setCustomization(e.target.value)}
                              errorMessage={
                                !customization
                                  ? "Please enter your customization details"
                                  : null
                              }
                            />
                            <div className="flex justify-end mt-2">
                              <Button
                                variant="ghost"
                                color={!cart?.data?.qty ? "default" : "success"}
                                disabled={true}
                                className={!cart?.data?.qty ? "cursor-not-allowed mr-3" : "mr-3"}
                                onClick={() => {
                                  if (userId) {
                                    handleAddOrder();
                                  } else {
                                    toast.error("Please login to place order!");
                                  }
                                }}
                              >Place Order</Button>
                            </div>
                          </CardBody>
                        </Card>
                      </Tab>}

                      <Tab
                        key="Feedback"
                        title={
                          <div className="flex items-center space-x-2">
                            {/* <GalleryIcon /> */}
                            <span>Feedback</span>
                          </div>
                        }
                      >
                        <Card className="min-h-[170px]">
                          <CardBody>
                            <h2 className="font-bold my-2">Write your feedback</h2>
                            <div className="mb-3">
                              <p className="text-sm font-medium mb-2">Rating:</p>
                              <div className="flex space-x-2">
                                {[1, 2, 3, 4, 5].map((starValue) => (
                                  <button
                                    key={starValue}
                                    type="button"
                                    onClick={() => setRating(starValue)}
                                    className="focus:outline-none"
                                  >
                                    <svg
                                      className={`w-8 h-8 ${starValue <= rating
                                          ? "text-yellow-400 fill-current"
                                          : "text-gray-300"
                                        }`}
                                      fill="currentColor"
                                      viewBox="0 0 20 20"
                                    >
                                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                    </svg>
                                  </button>
                                ))}
                              </div>
                              {rating > 0 && (
                                <p className="text-xs text-gray-500 mt-1">
                                  Selected: {rating} star{rating !== 1 ? "s" : ""}
                                </p>
                              )}
                            </div>
                            <Textarea
                              classNames={{
                                base: "max-w-[100%]",
                                input: "resize-y min-h-[120px]",
                              }}
                              placeholder="Enter your feedback"
                              value={feedback}
                              onChange={(e) => setFeedback(e.target.value)}
                              errorMessage={
                                !feedback || feedback.trim() === ""
                                  ? "Please enter your feedback"
                                  : null
                              }
                            />
                            <div className="flex justify-end mt-2">
                              <Button
                                variant="ghost"
                                color={!feedback || rating === 0 ? "default" : "success"}
                                disabled={!feedback || feedback.trim() === "" || rating === 0}
                                className={(!feedback || rating === 0) ? "cursor-not-allowed mr-3" : "mr-3"}
                                onClick={handleSubmitFeedback}
                              >Submit Feedback</Button>
                            </div>
                          </CardBody>
                        </Card>
                      </Tab>
                    </Tabs>

                  </div>
                </div>
              </ModalBody>

              <Lightbox
                index={index}
                slides={slides}
                open={index >= 0}
                close={() => setIndex(-1)}
              />
              <Lightbox
                index={productImageIndex}
                slides={productPhotos}
                open={productImageIndex >= 0}
                close={() => setProductImageIndex(-1)}
              />
            </>
          )}
        </ModalContent>
      </Modal>

      {/* {isOpenCartModal && <BuyCard />} */}
    </>
  );
};
