import { useNavigate, useParams } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import {
  Autocomplete,
  AutocompleteItem,
  Badge,
  Button,
  Checkbox,
  CheckboxGroup,
  Chip,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Image,
  Input,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  RadioGroup,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  User,
} from "@nextui-org/react";
import React, { createContext } from "react";
import {
  useAddProductMutation,
  useAddStoreProductMutation,
  useAddVendorProductMutation,
  useGetProductsByIdQuery,
  useUpdateProductMutation,
  useUploadProductPhotosMutation,
} from "./Service.mjs";
import { useUploadFileMutation } from "../../Service.mjs"
import { useGetCategoriesQuery } from "../Categories/Service.mjs";
import { getCookie } from "../.././JsFiles//CommonFunction.mjs";
import InputNextUI from "../../Components/Common/Input/input";
import { useGetVendorsProductByIdQuery } from "../VendorProducts/Service.mjs";
import { useGetStoresProductByIDQuery } from "../Store/Service.mjs";
import { SubscriptionExpiredModal } from "../../Components/SubscriptionExpiredModal";
import { CustomRadio } from "../../Components/CustomRadio";
import CategoryModal from "../../Components/CategoryModal";
import JsBarcode from "jsbarcode";
import { useGetStoresByIDQuery } from "../Store/Service.mjs";
import { useAppSelector } from "../../Common/hooks";
import { useDispatch } from "react-redux";
import { OneDayApi } from "../OneDayDelivery/Service.mjs";

function isOneDayTruthy(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function parseOptionalNumber(value: unknown) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function buildOneDayPayload(form: Record<string, unknown>) {
  const oneDayEnabled = isOneDayTruthy(form?.isOneDayEnabled);
  const trialOnly = oneDayEnabled && isOneDayTruthy(form?.oneDayTrialOnly);
  return {
    isOneDayEnabled: oneDayEnabled ? "1" : "0",
    oneDayPrice: form?.oneDayPrice ? Number(form.oneDayPrice) : null,
    oneDayMaxQty: form?.oneDayMaxQty ? Number(form.oneDayMaxQty) : null,
    oneDayTrialOnly: trialOnly ? "1" : "0",
    oneDayTrialPrice: trialOnly ? parseOptionalNumber(form?.oneDayTrialPrice) : null,
  };
}

function generateProductSku(storeOrVendorId: string | number | null | undefined) {
  const prefix = storeOrVendorId ? String(storeOrVendorId) : "0";
  return `P${prefix}-${Date.now().toString(36).toUpperCase()}`;
}

function FormSection({
  title,
  description,
  badge,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-default-200 bg-content1 shadow-sm p-4 md:p-5 mb-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4 pb-3 border-b border-default-100">
        <div>
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          {description ? (
            <p className="text-xs text-default-500 mt-1 max-w-2xl">{description}</p>
          ) : null}
        </div>
        {badge}
      </div>
      {children}
    </section>
  );
}

function SubscriptionStat({
  label,
  total,
  used,
  accent = "primary",
}: {
  label: string;
  total: React.ReactNode;
  used: number;
  accent?: "primary" | "secondary" | "warning";
}) {
  const accentClass =
    accent === "secondary"
      ? "border-secondary/30 bg-secondary/5"
      : accent === "warning"
        ? "border-warning/30 bg-warning/5"
        : "border-primary/30 bg-primary/5";
  return (
    <div className={`rounded-lg border px-3 py-2 min-w-[150px] ${accentClass}`}>
      <p className="text-[11px] font-medium text-default-500 uppercase tracking-wide">
        {label}
      </p>
      <p className="text-sm mt-1 flex items-center gap-2 flex-wrap">
        <span>
          Total{" "}
          <Chip size="sm" variant="flat" color="success">
            {total}
          </Chip>
        </span>
        <span>
          Used{" "}
          <Chip size="sm" variant="flat" color="danger">
            {used}
          </Chip>
        </span>
      </p>
    </div>
  );
}

const FREE_ECOMMERCE_FOR_ALL_STORES = true;

function getPlanAccess(
  subscription: any,
  usedCount: number,
  opts?: { alreadyEnabled?: boolean; freeForAll?: boolean; isAdmin?: boolean }
) {
  const used = usedCount ?? 0;
  const paid = Number(subscription?.subscriptionCount ?? 0);
  const free = Number(subscription?.freeCount ?? 0);
  const total = paid + free;

  if (opts?.freeForAll || opts?.isAdmin) {
    return {
      total: total > 0 ? total : "Unlimited",
      remaining: Infinity,
      canEnable: true,
      remainingLabel: "Free",
    };
  }

  const remaining = total - used;
  const canEnable =
    total > 0 &&
    (remaining > 0 || opts?.alreadyEnabled === true);

  return {
    total,
    remaining: Math.max(0, remaining),
    canEnable,
    remainingLabel: String(Math.max(0, remaining)),
  };
}

const VARIANT_KEY_SEP = "||";

type SizeEntryRow = {
  size: string;
  color: string;
  legacyKey?: string;
  unitSize: string;
  qty: string;
  price: string;
  discount: string;
  discountPer: string;
  total: string;
  grandTotal: string;
  id: string;
};

type SizeMapValue = {
  color?: string;
  size?: string;
  unitSize: string;
  qty: string;
  price: string;
  discount: string;
  discountPer: string;
  total: string;
  grandTotal: string;
};

function makeVariantKey(color: string, size: string): string {
  const c = String(color || "").trim();
  const s = String(size || "").trim();
  return c ? `${c}${VARIANT_KEY_SEP}${s}` : s;
}

function parseVariantKey(key: string): { color: string; size: string } {
  const raw = String(key || "").trim();
  const idx = raw.indexOf(VARIANT_KEY_SEP);
  if (idx === -1) return { color: "", size: raw };
  return {
    color: raw.slice(0, idx).trim(),
    size: raw.slice(idx + VARIANT_KEY_SEP.length).trim(),
  };
}

function getEntryMapKey(entry: Pick<SizeEntryRow, "color" | "size" | "legacyKey">): string {
  const size = String(entry.size || "").trim();
  if (size) return makeVariantKey(entry.color || "", size);
  return String(entry.legacyKey || "").trim();
}

function variantKeysMatch(
  aColor: string,
  aSize: string,
  bColor: string,
  bSize: string
): boolean {
  return (
    String(aColor || "").trim().toLowerCase() === String(bColor || "").trim().toLowerCase() &&
    String(aSize || "").trim().toLowerCase() === String(bSize || "").trim().toLowerCase()
  );
}

function buildSizeEntryFromData(
  sizeKey: string,
  data: unknown,
  index: number
): { size: string; color: string; legacyKey: string; value: SizeMapValue } | null {
  let entryData: Partial<SizeMapValue> & { label?: string; name?: string } = {};
  if (typeof data === "object" && data !== null) {
    entryData = data as typeof entryData;
  } else {
    entryData = { unitSize: String(data ?? ""), qty: "1", price: "", discount: "0" };
  }

  const legacyKey = String(sizeKey ?? index).trim();
  const parsedKey = parseVariantKey(legacyKey);
  // Prefer explicit fields; fall back to composite key (color||size) or plain size key.
  const color = String(entryData.color ?? parsedKey.color ?? "").trim();
  const size = String(
    entryData.size || entryData.label || entryData.name || parsedKey.size || legacyKey || ""
  ).trim();

  if (!size && !String(entryData.unitSize ?? "").trim() && !String(entryData.price ?? "").trim()) {
    return null;
  }

  const price = Number(entryData.price || 0);
  const discount = Number(entryData.discount || 0);
  const discountAmount = (price * discount) / 100;
  const discountedPrice = price - discountAmount;
  const qtyNum = Number(entryData.qty);
  const qty =
    Number.isFinite(qtyNum) && qtyNum > 0
      ? qtyNum
      : 1;
  const total = Number(entryData.total) || discountedPrice * qty;

  const value: SizeMapValue = {
    color,
    size: size || parsedKey.size || legacyKey,
    unitSize: String(entryData.unitSize ?? ""),
    qty: String(entryData.qty ?? qty),
    price: String(entryData.price ?? ""),
    discount: String(entryData.discount ?? "0"),
    discountPer: String(entryData.discountPer ?? discountAmount.toFixed(2)),
    total: String(entryData.total ?? total.toFixed(2)),
    grandTotal: String(entryData.grandTotal ?? total.toFixed(2)),
  };

  return { size: value.size || legacyKey, color, legacyKey, value };
}

function parseSizeUnitSizeMapForEditor(raw: unknown): {
  map: Record<string, SizeMapValue>;
  entries: SizeEntryRow[];
} {
  let parsed: unknown = raw;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return { map: {}, entries: [] };
    }
  }
  if (!parsed || typeof parsed !== "object") {
    return { map: {}, entries: [] };
  }

  const map: Record<string, SizeMapValue> = {};
  const entries: SizeEntryRow[] = [];
  const rows = Array.isArray(parsed) ? parsed : Object.entries(parsed as Record<string, unknown>);

  rows.forEach((row, index) => {
    const sizeKey = Array.isArray(parsed)
      ? String((row as { size?: string })?.size ?? index)
      : String((row as [string, unknown])[0]);
    const data = Array.isArray(parsed) ? row : (row as [string, unknown])[1];
    const built = buildSizeEntryFromData(sizeKey, data, index);
    if (!built) return;
    const { size, color, legacyKey, value } = built;
    const mapKey = makeVariantKey(color, size) || legacyKey;
    if (map[mapKey]) return;
    map[mapKey] = value;
    entries.push({
      size,
      color,
      legacyKey: mapKey,
      unitSize: value.unitSize,
      qty: value.qty,
      price: value.price,
      discount: value.discount,
      discountPer: value.discountPer,
      total: value.total,
      grandTotal: value.grandTotal,
      id: `size-${index}-${mapKey}`,
    });
  });

  return { map, entries };
}

function buildSizeMapFromEntries(entries: SizeEntryRow[]): Record<string, SizeMapValue> {
  const map: Record<string, SizeMapValue> = {};
  entries.forEach((entry, index) => {
    const size = String(entry.size || "").trim() || `size-${index + 1}`;
    const color = String(entry.color || "").trim();
    const key = makeVariantKey(color, size);
    map[key] = {
      color,
      size,
      unitSize: entry.unitSize,
      qty: entry.qty || "1",
      price: entry.price,
      discount: entry.discount || "0",
      discountPer: entry.discountPer,
      total: entry.total,
      grandTotal: entry.grandTotal,
    };
  });
  return map;
}

function serializeExistingSizeMap(raw: unknown): string {
  if (!raw) return "";
  if (typeof raw === "string") return raw;
  try {
    return JSON.stringify(raw);
  } catch {
    return "";
  }
}

function resolveSizeUnitSizeMapForSave(
  enableSizeManagement: boolean,
  sizeEntries: SizeEntryRow[],
  existingRaw: unknown
): string {
  if (enableSizeManagement && sizeEntries.length > 0) {
    return JSON.stringify(buildSizeMapFromEntries(sizeEntries));
  }
  return serializeExistingSizeMap(existingRaw);
}

const AddProducts = () => {
  const {
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm();
  const currentStoreUserId = getCookie("storeId");
  const currentVendorUserId = getCookie("vendorId");
  const currentRole = getCookie("role");
  const isAdmin = currentRole === "0";
  const navigate = useNavigate();
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = React.useState(false);
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = React.useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = React.useState(false);
  const [barcodeCount, setBarcodeCount] = React.useState<number>(1);
  const [enableSizeManagement, setEnableSizeManagement] = React.useState<boolean>(false);
  const [sizeUnitSizeMap, setSizeUnitSizeMap] = React.useState<Record<string, SizeMapValue>>({});
  const [sizeEntries, setSizeEntries] = React.useState<SizeEntryRow[]>([]);
  const [newColor, setNewColor] = React.useState<string>("");
  const [customColorInput, setCustomColorInput] = React.useState<string>("");
  const [newSize, setNewSize] = React.useState<string>("");
  const [newUnitSize, setNewUnitSize] = React.useState<string>("");
  const [newPrice, setNewPrice] = React.useState<string>("");
  const [newDiscount, setNewDiscount] = React.useState<string>("");
  const [customSizes, setCustomSizes] = React.useState<string[]>([]);
  const [customColors, setCustomColors] = React.useState<string[]>([]);
  const sizeInputRef = React.useRef<string>(""); // Ref to preserve value during blur
  const colorInputRef = React.useRef<string>("");

  // Base size options for autocomplete
  const baseSizeOptions = React.useMemo(() => [
    "10", "15", "20", "25", "30", "35", "40", "45", "50", "55", "60", "65", "70", "75", "80", "85", "90", "95",
    "xs", "s", "m", "l", "xl", "2lx", "3lx", "4lx", "5lx", "6lx", "7lx", "8lx", "9lx", "10lx"
  ], []);

  const baseColorOptions = React.useMemo(
    () => [
      "Black", "White", "Red", "Blue", "Green", "Yellow", "Pink", "Purple",
      "Orange", "Brown", "Grey", "Navy", "Maroon", "Beige", "Gold", "Silver",
    ],
    []
  );

  // Helper function to check if a size exists (case-insensitive)
  const sizeExists = React.useCallback((size: string, sizeList: string[]) => {
    const normalizedSize = size.trim().toLowerCase();
    return sizeList.some(s => s.trim().toLowerCase() === normalizedSize);
  }, []);

  // Combined size options (base + custom sizes)
  const sizeOptions = React.useMemo(() => {
    const combined = [...baseSizeOptions];
    // Add custom sizes that aren't already in the base list
    customSizes.forEach(customSize => {
      const trimmed = customSize.trim();
      if (trimmed && 
          !sizeExists(trimmed, baseSizeOptions) && 
          !sizeExists(trimmed, combined)) {
        combined.push(trimmed);
      }
    });
    // Sort: numbers first, then letters, then custom sizes
    return combined.sort((a, b) => {
      const aNum = !isNaN(Number(a));
      const bNum = !isNaN(Number(b));
      if (aNum && !bNum) return -1;
      if (!aNum && bNum) return 1;
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [baseSizeOptions, customSizes, sizeExists]);

  const colorOptions = React.useMemo(() => {
    const combined = [...baseColorOptions];
    customColors.forEach((customColor) => {
      const trimmed = customColor.trim();
      if (trimmed && !sizeExists(trimmed, baseColorOptions) && !sizeExists(trimmed, combined)) {
        combined.push(trimmed);
      }
    });
    // Also include colors already used on variants
    sizeEntries.forEach((entry) => {
      const trimmed = String(entry.color || "").trim();
      if (trimmed && !sizeExists(trimmed, combined)) {
        combined.push(trimmed);
      }
    });
    return combined.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }, [baseColorOptions, customColors, sizeEntries, sizeExists]);

  const addCustomColor = React.useCallback(() => {
    const trimmed = String(customColorInput || "").trim();
    if (!trimmed) {
      alert("Please enter a custom color name (e.g. Olive, Sky Blue).");
      return;
    }
    if (sizeExists(trimmed, colorOptions)) {
      setNewColor(trimmed);
      colorInputRef.current = trimmed;
      setCustomColorInput("");
      return;
    }
    setCustomColors((prev) =>
      sizeExists(trimmed, prev) ? prev : [...prev, trimmed]
    );
    setNewColor(trimmed);
    colorInputRef.current = trimmed;
    setCustomColorInput("");
  }, [customColorInput, colorOptions, sizeExists]);

  const selectColorOption = React.useCallback((color: string) => {
    const next = newColor.trim().toLowerCase() === color.trim().toLowerCase() ? "" : color;
    setNewColor(next);
    colorInputRef.current = next;
  }, [newColor]);

  const addSizeEntry = React.useCallback(() => {
    const trimmedSize = String(sizeInputRef.current || newSize || "").trim();
    const trimmedColor = String(colorInputRef.current || newColor || "").trim();
    if (!trimmedSize) {
      alert("Please enter a size (e.g. S, M, L, 10, 750ml).");
      return;
    }
    if (!newUnitSize?.trim()) {
      alert("Please enter unit size.");
      return;
    }
    if (!newPrice?.trim()) {
      alert("Please enter price.");
      return;
    }
    if (
      sizeEntries.some((entry) =>
        variantKeysMatch(entry.color, entry.size, trimmedColor, trimmedSize)
      )
    ) {
      const label = trimmedColor ? `${trimmedColor} / ${trimmedSize}` : trimmedSize;
      alert(`Variant "${label}" already exists. Edit it in the table or choose another color/size.`);
      return;
    }

    if (
      !sizeExists(trimmedSize, baseSizeOptions) &&
      !sizeExists(trimmedSize, customSizes)
    ) {
      setCustomSizes((prev) =>
        sizeExists(trimmedSize, prev) ? prev : [...prev, trimmedSize]
      );
    }
    if (
      trimmedColor &&
      !sizeExists(trimmedColor, baseColorOptions) &&
      !sizeExists(trimmedColor, customColors)
    ) {
      setCustomColors((prev) =>
        sizeExists(trimmedColor, prev) ? prev : [...prev, trimmedColor]
      );
    }

    const price = Number(newPrice) || 0;
    const discount = Number(newDiscount) || 0;
    const discountAmount = (price * discount) / 100;
    const discountedPrice = price - discountAmount;
    const qty = 1;
    const total = discountedPrice * qty;
    const mapKey = makeVariantKey(trimmedColor, trimmedSize);

    const newEntry: SizeEntryRow = {
      size: trimmedSize,
      color: trimmedColor,
      legacyKey: mapKey,
      unitSize: newUnitSize.trim(),
      qty: "1",
      price: newPrice.trim(),
      discount: String(discount),
      discountPer: String(discountAmount.toFixed(2)),
      total: String(total.toFixed(2)),
      grandTotal: String(total.toFixed(2)),
      id: `size-${Date.now()}-${Math.random()}`,
    };

    setSizeEntries((prev) => [...prev, newEntry]);
    setSizeUnitSizeMap((prev) => ({
      ...prev,
      [mapKey]: {
        color: trimmedColor,
        size: trimmedSize,
        unitSize: newEntry.unitSize,
        qty: newEntry.qty,
        price: newEntry.price,
        discount: newEntry.discount,
        discountPer: newEntry.discountPer,
        total: newEntry.total,
        grandTotal: newEntry.grandTotal,
      },
    }));

    setNewColor("");
    setNewSize("");
    setNewUnitSize("");
    setNewPrice("");
    setNewDiscount("");
    sizeInputRef.current = "";
    colorInputRef.current = "";
  }, [
    newColor,
    newSize,
    newUnitSize,
    newPrice,
    newDiscount,
    sizeEntries,
    baseSizeOptions,
    baseColorOptions,
    customSizes,
    customColors,
    sizeExists,
  ]);

  const updateSizeEntrySize = React.useCallback(
    (entryId: string, oldSize: string, nextSizeRaw: string) => {
      const nextSize = nextSizeRaw.trim();
      const entry = sizeEntries.find((e) => e.id === entryId);
      if (!entry || !nextSize || nextSize.toLowerCase() === oldSize.toLowerCase()) return;
      if (
        sizeEntries.some(
          (e) =>
            e.id !== entryId &&
            variantKeysMatch(e.color, e.size, entry.color, nextSize)
        )
      ) {
        const label = entry.color ? `${entry.color} / ${nextSize}` : nextSize;
        alert(`Variant "${label}" already exists.`);
        return;
      }

      const oldKey = getEntryMapKey(entry);
      const nextKey = makeVariantKey(entry.color, nextSize);

      setSizeUnitSizeMap((prev) => {
        const next = { ...prev };
        const data = next[oldKey] || next[oldSize];
        if (data) {
          delete next[oldKey];
          if (oldKey !== oldSize) delete next[oldSize];
          next[nextKey] = { ...data, color: entry.color || "", size: nextSize };
        }
        return next;
      });
      setSizeEntries((prev) =>
        prev.map((e) =>
          e.id === entryId ? { ...e, size: nextSize, legacyKey: nextKey } : e
        )
      );
    },
    [sizeEntries]
  );

  const updateSizeEntryColor = React.useCallback(
    (entryId: string, nextColorRaw: string) => {
      const nextColor = nextColorRaw.trim();
      const entry = sizeEntries.find((e) => e.id === entryId);
      if (!entry) return;
      if (String(entry.color || "").trim().toLowerCase() === nextColor.toLowerCase()) return;
      if (
        sizeEntries.some(
          (e) =>
            e.id !== entryId &&
            variantKeysMatch(e.color, e.size, nextColor, entry.size)
        )
      ) {
        const label = nextColor ? `${nextColor} / ${entry.size}` : entry.size;
        alert(`Variant "${label}" already exists.`);
        return;
      }

      const oldKey = getEntryMapKey(entry);
      const nextKey = makeVariantKey(nextColor, entry.size);

      setSizeUnitSizeMap((prev) => {
        const next = { ...prev };
        const data = next[oldKey] || next[entry.legacyKey || ""] || next[entry.size];
        if (data) {
          delete next[oldKey];
          if (entry.legacyKey && entry.legacyKey !== oldKey) delete next[entry.legacyKey];
          next[nextKey] = { ...data, color: nextColor, size: entry.size };
        }
        return next;
      });
      setSizeEntries((prev) =>
        prev.map((e) =>
          e.id === entryId ? { ...e, color: nextColor, legacyKey: nextKey } : e
        )
      );
      if (
        nextColor &&
        !sizeExists(nextColor, baseColorOptions) &&
        !sizeExists(nextColor, customColors)
      ) {
        setCustomColors((prev) =>
          sizeExists(nextColor, prev) ? prev : [...prev, nextColor]
        );
      }
    },
    [sizeEntries, baseColorOptions, customColors, sizeExists]
  );

  const patchSizeMapEntry = React.useCallback(
    (entry: SizeEntryRow, patch: Partial<SizeMapValue>) => {
      const key = getEntryMapKey(entry);
      setSizeUnitSizeMap((prev) => ({
        ...prev,
        [key]: {
          ...(prev[key] || {
            color: entry.color || "",
            size: entry.size,
            unitSize: entry.unitSize,
            qty: entry.qty,
            price: entry.price,
            discount: entry.discount,
            discountPer: entry.discountPer,
            total: entry.total,
            grandTotal: entry.grandTotal,
          }),
          color: entry.color || "",
          size: entry.size,
          ...patch,
        },
      }));
    },
    []
  );

  const [addProducts] = useAddProductMutation();
  const [addStoreProducts] = useAddStoreProductMutation();
  const [addVendorProducts] = useAddVendorProductMutation();
  const [updateProducts] = useUpdateProductMutation();
  const [uploadfile] = useUploadFileMutation();
  const [uploadProductPhotos] = useUploadProductPhotosMutation();
  const dispatch = useDispatch();
  const { productId } = useParams();
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [selectedFileName, setSelectedFileName] = React.useState<string>("No file selected (file size exceeds 500KB)");
  const [subImages, setSubImages] = React.useState<Array<{ file: File; preview: string }>>([]); // Array of sub-image files with previews
  const [existingSubImages, setExistingSubImages] = React.useState<string[]>([]); // Existing sub-image URLs from API
  let tempFormData = watch();
  const { data: storeData, error: storeError, refetch: storeRefetch } = useGetStoresByIDQuery(
    Number(currentStoreUserId), { skip: !currentStoreUserId }
  );

  const currentloginDetails = useAppSelector(
    (state) => state.globalConfig.currentloginDetails
  );
  const {
    data: categoryData,
    error: categoryerror,
    refetch: categoryrefetch,
  } = useGetCategoriesQuery();

  let currentUserId = currentStoreUserId
    ? currentStoreUserId
    : currentVendorUserId;

  // Get subscription data from currentloginDetails
  const ecommerceSubscription = React.useMemo(() => {
    return currentloginDetails?.data?.subscriptions?.find(
      (sub: any) => sub.subscriptionType === "Plan1" && sub.status === "1"
    );
  }, [currentloginDetails]);

  const customizeSubscription = React.useMemo(() => {
    return currentloginDetails?.data?.subscriptions?.find(
      (sub: any) => sub.subscriptionType === "Plan2" && sub.status === "1"
    );
  }, [currentloginDetails]);

  const bookingSubscription = React.useMemo(() => {
    return currentloginDetails?.data?.subscriptions?.find(
      (sub: any) => sub.subscriptionType === "Plan3" && sub.status === "1"
    );
  }, [currentloginDetails]);

  const {
    data: vendorProducts,
    error: vendorError,
    refetch: vendorRefetch,
  } = useGetVendorsProductByIdQuery(Number(currentVendorUserId), { skip: !currentVendorUserId, refetchOnMountOrArgChange: true });

  const {
    data: storeProducts,
    error: storeProductsError,
    refetch: stroeRefetch,
  } = useGetStoresProductByIDQuery(Number(currentStoreUserId), { skip: !currentStoreUserId, refetchOnMountOrArgChange: true });

  const {
    data: productData,
    error: productError,
    refetch: productRefetch,
  } = useGetProductsByIdQuery(productId, { skip: !productId, refetchOnMountOrArgChange: true });

  React.useEffect(() => {
    if (productId) return;
    const ownerId = currentStoreUserId || currentVendorUserId;
    if (!ownerId) return;
    const current = String(getValues("productSku") ?? "").trim();
    if (!current) {
      setValue("productSku", generateProductSku(ownerId));
    }
  }, [productId, currentStoreUserId, currentVendorUserId, setValue, getValues]);

  React.useEffect(() => {
    if (!productId) {
      reset({
        categoryId: "",
        name: "",
        description: "",
        price: "",
        discount: "",
        qty: "",
        total: "",
        discountPer: "",
        grand_total: "",
        paymentMode: ["1", "2", "3"],
        isEnableCustomize: false,
        isEnableEcommerce: false,
        isOneDayEnabled: false,
        oneDayPrice: "",
        oneDayMaxQty: "",
        oneDayTrialOnly: false,
        oneDayTrialPrice: "",
        productSku: "",
        serviceType: "Product",
        size: "",
        weight: "",
        height: "",
        unitSize: "",
      });
      // Reset size entries when creating new product
      setSizeEntries([]);
      setSizeUnitSizeMap({});
      setNewSize("");
      setNewUnitSize("");
      setNewPrice("");
      // Reset sub-images
      setSubImages([]);
      setExistingSubImages([]);
    }

  }, [productId, reset]);


  React.useEffect(() => {
    if (productData?.data) {
      reset(productData?.data);
      setValue("grand_total", productData?.data?.total);
      setValue("paymentMode", productData?.data?.paymentMode?.split(","));
      setValue("isEnableCustomize", productData?.data?.isEnableCustomize);
      setValue("isEnableEcommerce", productData?.data?.isEnableEcommerce);
      setValue("isOneDayEnabled", isOneDayTruthy(productData?.data?.isOneDayEnabled));
      setValue("oneDayPrice", productData?.data?.oneDayPrice ?? "");
      setValue("oneDayMaxQty", productData?.data?.oneDayMaxQty ?? "");
      setValue("oneDayTrialOnly", isOneDayTruthy(productData?.data?.oneDayTrialOnly));
      setValue("oneDayTrialPrice", productData?.data?.oneDayTrialPrice ?? "");
      setValue("productSku", productData?.data?.productSku?.trim() || `SKU-${productId}`);
      setValue("serviceType", productData?.data?.serviceType);
      setValue("categoryId", productData?.data?.categoryId);
      setValue("size", productData?.data?.size || "");
      setValue("weight", productData?.data?.weight || "");
      setValue("height", productData?.data?.height || "");
      setValue("unitSize", productData?.data?.unitSize || "");
      // Reset file name when editing
      setSelectedFileName(productData?.data?.photo ? "Current photo (click to change)" : "No file selected");
      // Load existing sub-images if they exist (from API)
      // Check productphotos (lowercase array from API), productPhotos (camelCase), and subImages for backward compatibility
      let existingPhotos: string[] = [];
      
      // Check productphotos array (from API response - lowercase)
      if (productData?.data?.productphotos && Array.isArray(productData.data.productphotos)) {
        existingPhotos = productData.data.productphotos
          .map((photo: any) => photo?.imgUrl || photo?.url || photo)
          .filter((url: any) => url && typeof url === 'string');
      }
      
      // Fallback to productPhotos or subImages if productphotos not found
      if (existingPhotos.length === 0) {
        const subImagesData = productData?.data?.productPhotos || productData?.data?.subImages;
        if (subImagesData) {
          try {
            const parsed = typeof subImagesData === 'string'
              ? JSON.parse(subImagesData)
              : subImagesData;
            if (Array.isArray(parsed)) {
              existingPhotos = parsed.map((item: any) => {
                // Handle both string URLs and objects with imgUrl
                return typeof item === 'string' ? item : (item?.imgUrl || item?.url || item);
              }).filter((url: any) => url && typeof url === 'string');
            }
          } catch (e) {
            console.error("Error parsing productPhotos/subImages:", e);
          }
        }
      }
      
      setExistingSubImages(existingPhotos);
      // Reset new sub-images when editing
      setSubImages([]);
      // Check if size management is enabled (has sizeUnitSizeMap with multiple entries)
      if (productData?.data?.sizeUnitSizeMap) {
        try {
          const rawMap = productData.data.sizeUnitSizeMap;
          let { map, entries } = parseSizeUnitSizeMapForEditor(rawMap);

          // Fallback: keep legacy products readable if strict parse returns nothing
          if (!entries.length && rawMap) {
            let parsed: Record<string, unknown> = {};
            try {
              parsed =
                typeof rawMap === "string"
                  ? JSON.parse(rawMap)
                  : (rawMap as Record<string, unknown>);
            } catch {
              parsed = {};
            }
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
              entries = Object.entries(parsed).map(([size, data], index) => {
                const built = buildSizeEntryFromData(size, data, index);
                if (!built) {
                  return null;
                }
                const mapKey = makeVariantKey(built.color, built.size) || built.legacyKey;
                return {
                  size: built.size,
                  color: built.color,
                  legacyKey: mapKey,
                  unitSize: built.value.unitSize,
                  qty: built.value.qty,
                  price: built.value.price,
                  discount: built.value.discount,
                  discountPer: built.value.discountPer,
                  total: built.value.total,
                  grandTotal: built.value.grandTotal,
                  id: `size-${index}-${mapKey}`,
                };
              }).filter(Boolean) as SizeEntryRow[];
              map = buildSizeMapFromEntries(entries);
            }
          }

          const hasSizeData =
            entries.length > 0 ||
            (typeof rawMap === "string" && rawMap.replace(/\s/g, "").length > 2);
          setEnableSizeManagement(hasSizeData && entries.length > 0);
          setSizeUnitSizeMap(map);
          setSizeEntries(entries);
          const recoveredSizes = entries.map((e) => e.size);
          setCustomSizes((prev) => {
            const next = [...prev];
            recoveredSizes.forEach((s) => {
              if (s && !sizeExists(s, baseSizeOptions) && !sizeExists(s, next)) {
                next.push(s);
              }
            });
            return next;
          });
          const recoveredColors = entries
            .map((e) => String(e.color || "").trim())
            .filter(Boolean);
          setCustomColors((prev) => {
            const next = [...prev];
            recoveredColors.forEach((c) => {
              if (c && !sizeExists(c, baseColorOptions) && !sizeExists(c, next)) {
                next.push(c);
              }
            });
            return next;
          });
        } catch (e) {
          setSizeUnitSizeMap({});
          setSizeEntries([]);
          setEnableSizeManagement(false);
        }
      } else {
        setEnableSizeManagement(false);
        setSizeEntries([]);
      }
    }
  }, [productData]);

  React.useEffect(() => {
    // Only calculate if size management is NOT enabled
    if (!enableSizeManagement) {
      const discountAmount = (tempFormData?.price * tempFormData?.discount) / 100;
      const discountedPrice = tempFormData?.price - discountAmount;
      if (tempFormData.serviceType === "Product") {
        setValue("grand_total", Number(discountedPrice * tempFormData?.qty));
        setValue("total", Number(discountedPrice * tempFormData?.qty));
      } else {
        setValue("grand_total", Number(discountedPrice * 1));
        setValue("total", Number(discountedPrice * 1));
      }
      setValue("discountPer", Number(discountAmount));
    }
  }, [tempFormData?.price, tempFormData?.discount, tempFormData?.qty, tempFormData?.serviceType, enableSizeManagement, setValue]);

  let productListValues =
    vendorProducts?.data?.length > 0
      ? vendorProducts?.data
      : storeProducts?.data;

  const filteredEcommereceData = productListValues?.filter(
    (item) => item.product.isEnableEcommerce === "1"
  );
  const filteredCustomizeData = productListValues?.filter(
    (item) => item.product.isEnableCustomize === 1
  );

  const ecommerceAccess = React.useMemo(
    () =>
      getPlanAccess(ecommerceSubscription, filteredEcommereceData?.length ?? 0, {
        alreadyEnabled: String(productData?.data?.isEnableEcommerce) === "1",
        freeForAll: FREE_ECOMMERCE_FOR_ALL_STORES,
        isAdmin,
      }),
    [
      ecommerceSubscription,
      filteredEcommereceData?.length,
      productData?.data?.isEnableEcommerce,
      isAdmin,
    ]
  );
  // const productAddCount = sellingProductValuesData?.data?.subscriptionCount + sellingProductValuesData?.data?.freeCount

  console.log(subImages, "subImages24534532");

  
  const onSubmit = async (data: any) => {
    setIsLoading(true);
    const formData = new FormData();
    // if ( productAddCount <= productListValues?.length && !productId) {
    //   setIsSubscriptionModalOpen(true)
    //   return;
    // }

    // Only append file if a new file was selected
    if (data.photo) {
      formData.append("file", data.photo);
    }
    if (!data.photo && !productId) {
      alert("Please select image");
      setIsLoading(false);
      return;
    }

    let photoUrl = productData?.data?.photo || "";
    if (data.photo) {
      formData.append("storeName", currentStoreUserId ? currentStoreUserId : currentVendorUserId);
      let fileResult = await uploadfile(formData);
      console.log("Main image upload response:", fileResult);
      if (!fileResult?.data?.success && !productId) {
        setIsLoading(false);
        return;
      }
      photoUrl = fileResult?.data?.fileUrl || photoUrl;
    } else if (!productId) {
      alert("Please select image");
      setIsLoading(false);
      return;
    }

    // Upload sub-images if any are selected
    const uploadedSubImageUrls: string[] = [];
    
    // Keep existing sub-images if editing (only if they haven't been removed)
    if (productId && existingSubImages.length > 0) {
      uploadedSubImageUrls.push(...existingSubImages);
    }
    

    // Upload new sub-images
    if (subImages.length > 0) {
      console.log(`Starting upload of ${subImages.length} sub-images...`);
      for (const subImage of subImages) {
        const subFormData = new FormData();
        subFormData.append("file", subImage.file);
        subFormData.append("storeName", currentStoreUserId ? currentStoreUserId : currentVendorUserId);
        
        try {
          // Use same pattern as main image upload (without .unwrap() first, then check structure)
          const subFileResult = await uploadfile(subFormData);
          console.log("Sub-image upload response (raw):", subFileResult);
          
          // Match the main image response structure: fileResult?.data?.fileUrl
          // Also check if it's already unwrapped
          const responseData = subFileResult?.data || subFileResult;
          const fileUrl = responseData?.fileUrl || responseData?.data?.fileUrl;
          const isSuccess = responseData?.success || subFileResult?.data?.success;
          
          console.log("Extracted fileUrl:", fileUrl, "isSuccess:", isSuccess);
          
          if (isSuccess && fileUrl) {
            console.log("Adding file URL to array:", fileUrl);
            uploadedSubImageUrls.push(fileUrl);
          } else {
            console.warn("Upload response missing fileUrl or success flag. Response:", subFileResult);
          }
        } catch (error) {
          console.error("Error uploading sub-image:", error);
          // Continue with other uploads even if one fails
        }
      }
    }
    
    console.log("Final uploadedSubImageUrls:", uploadedSubImageUrls);

    // Calculate total unitSize from all size entries if size management is enabled, or use default unitSize
    let unitSizeForSize: string;
    let defaultPrice: string;

    if (enableSizeManagement && sizeEntries.length > 0) {
      const totalUnitSize = sizeEntries.reduce((sum, entry) => {
        return sum + (Number(entry.unitSize) || 0);
      }, 0);
      unitSizeForSize = totalUnitSize > 0 ? String(totalUnitSize) : (tempFormData?.unitSize || "");
      defaultPrice = sizeEntries[0].price || (tempFormData?.price || "");
    } else {
      // Use existing single fields
      unitSizeForSize = tempFormData?.unitSize || "";
      defaultPrice = tempFormData?.price || "";
    }

    let apiParams = {
      ...data,
      ...(productId ? { id: Number(productId) } : {}),
      subCategoryId: 3,
      childCategoryId: 3,
      slug: `${new Date().getTime()}`,
      createdId: currentStoreUserId ? currentStoreUserId : currentVendorUserId,
      createdType: currentStoreUserId ? "Store" : "Vendor",
      paymentMode: Array.isArray(tempFormData?.paymentMode)
        ? tempFormData.paymentMode.join(",")
        : String(tempFormData?.paymentMode || ""),
      isEnableCustomize: Number(tempFormData?.isEnableCustomize) ? "1" : "0",
      isEnableEcommerce: Number(tempFormData?.isEnableEcommerce) ? "1" : "0",
      isBooking: Number(tempFormData?.isBooking) ? "1" : "0",
      photo: photoUrl,
      // Note: productPhotos are now handled separately via /upload-photos endpoint
      serviceType: tempFormData?.serviceType || "Product",
      unitSize: unitSizeForSize,
      qty : tempFormData?.qty || "0",
      total : tempFormData?.total || "0",
      price: defaultPrice || tempFormData?.price || "",
      sizeUnitSizeMap: resolveSizeUnitSizeMapForSave(
        enableSizeManagement,
        sizeEntries,
        productData?.data?.sizeUnitSizeMap
      ),
      ...buildOneDayPayload(tempFormData),
      productSku:
        String(tempFormData?.productSku ?? "").trim() ||
        (productId
          ? `SKU-${productId}`
          : generateProductSku(currentStoreUserId || currentVendorUserId)),
      weight: String(tempFormData?.weight ?? "").trim() || null,
      height: String(tempFormData?.height ?? "").trim() || null,
    };
    if (!productId) {
      const result = await addProducts(apiParams).unwrap();
      if (result?.success) {
        const newProductId = result.data?.id;
        
        // Use unitSize from the selected size, or fallback to qty
        const storeUnitSize = unitSizeForSize || result.data?.qty;
        const tempStoreValueAPI = {
          supplierId: currentStoreUserId
            ? currentStoreUserId
            : currentVendorUserId,
          productId: newProductId,
          unitSize: storeUnitSize,
          buyerPrice: result.data?.total,
        };
        
        let storeResult;
        if (currentStoreUserId) {
          storeResult = await addStoreProducts(tempStoreValueAPI).unwrap();
        } else {
          storeResult = await addVendorProducts(tempStoreValueAPI).unwrap();
        }
        
        if (storeResult && newProductId) {
          // Upload product photos using the new /upload-photos endpoint
          if (uploadedSubImageUrls.length > 0) {
            try {
              const photoUploadResult = await uploadProductPhotos({
                productId: newProductId,
                productPhotos: uploadedSubImageUrls, // Send as array (backend accepts array or JSON string)
              }).unwrap();
              console.log("Product photos uploaded successfully:", photoUploadResult);
            } catch (photoError: any) {
              console.error("Error uploading product photos:", photoError);
              // Don't block navigation if photo upload fails
              alert(photoError?.data?.message || "Product created but failed to upload some photos. Please try again.");
            }
          }
          
          navigate("/ProductsList");
          dispatch(OneDayApi.util.invalidateTags(["OneDayProducts"]));
          setIsLoading(false);
        }
      }
    } else {
      try {
        const result = await updateProducts(apiParams).unwrap();
        if (!result?.success) {
          alert(result?.message || "Product update failed.");
          setIsLoading(false);
          return;
        }

        const updatedProductId = apiParams?.id || productData?.data?.id;
        const storeUnitSize = unitSizeForSize || apiParams?.qty;

        if (updatedProductId && (currentStoreUserId || currentVendorUserId)) {
          try {
            await addStoreProducts({
              supplierId: currentStoreUserId
                ? currentStoreUserId
                : currentVendorUserId,
              productId: updatedProductId,
              unitSize: storeUnitSize,
              buyerPrice: apiParams?.total,
            }).unwrap();
          } catch (storeErr: any) {
            console.warn("Store product link update skipped:", storeErr);
          }
        }

        if (uploadedSubImageUrls.length > 0 && updatedProductId) {
          try {
            await uploadProductPhotos({
              productId: updatedProductId,
              productPhotos: uploadedSubImageUrls,
            }).unwrap();
          } catch (photoError: any) {
            console.error("Error uploading product photos:", photoError);
            alert(
              photoError?.data?.message ||
                "Product updated but failed to upload some photos. Please try again."
            );
          }
        }

        navigate("/ProductsList");
        dispatch(OneDayApi.util.invalidateTags(["OneDayProducts"]));
      } catch (updateErr: any) {
        console.error("Product update error:", updateErr);
        alert(updateErr?.data?.message || updateErr?.message || "Product update failed.");
      } finally {
        setIsLoading(false);
      }
      return;
    }
    setIsLoading(false);
  };

  const handlePrintBarcode = (count: number) => {
    if (!productId || !productData?.data) return;
    
    const productIdStr = String(productId);
    const productName = productData.data.name || "Product";
    const productColor = productData.data.color || "N/A";
    const currentStoreName = storeData?.data?.storeName || storeData?.data?.storename || "STORE";
    const gstNumber = storeData?.data?.GSTNo || storeData?.data?.gstNo || "";
    
    // Determine if we should use sizeEntries or single product data
    const useSizeEntries = enableSizeManagement && sizeEntries.length > 0;
    const entriesToPrint = useSizeEntries ? sizeEntries : [{
      size: productData.data.size || "N/A",
      color: productData.data.color || "",
      price: productData.data.price || productData.data.total || "0",
      unitSize: productData.data.unitSize || String(count),
      id: productIdStr
    }];
    
    const printWindow = window.open('', '_blank');
    
    if (!printWindow) {
      alert('Please allow popups to print barcodes');
      return;
    }

    let htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Barcode Print</title>
          <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.12.1/dist/JsBarcode.all.min.js"></script>
          <style>
            @media print {
              @page {
                margin: 0;
                size: 50mm 25mm;
              }
              body {
                margin: 0;
                padding: 0;
              }
              .label-container {
                page-break-inside: avoid;
                page-break-after: always;
                width: 50mm;
                height: 25mm;
                margin: 0;
                padding: 1.5mm;
                border: none;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                box-sizing: border-box;
                position: relative;
                background: white;
              }
              .label-container:first-child {
                page-break-before: auto;
              }
              .label-container:not(:first-child) {
                page-break-before: always;
              }
              .barcode-section {
                page-break-inside: avoid;
                break-inside: avoid;
                flex: 1;
              }
              .label-footer {
                display: flex !important;
                visibility: visible !important;
                align-items: flex-end !important;
                margin-top: auto !important;
              }
              .footer-value {
                display: block !important;
                visibility: visible !important;
              }
              .gst-section {
                display: block !important;
                visibility: visible !important;
                text-align: center !important;
              }
            }
            body {
              font-family: Arial, sans-serif;
              padding: 0;
              margin: 0;
              background: white;
            }
            .barcode-section-wrapper {
              display: block;
              width: 100%;
            }
            .label-container {
              width: 50mm;
              height: 25mm;
              border: none;
              margin: 0;
              padding: 1.5mm;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              box-sizing: border-box;
              position: relative;
              background: white;
            }
            .label-header {
              display: flex;
              justify-content: center;
              align-items: flex-start;
              margin-bottom: 0.5mm;
              flex-shrink: 0;
            }
            .label-left {
              text-align: center;
            }
            .label-right {
              text-align: right;
            }
            .label-title {
              font-size: 7px;
              font-weight: bold;
              line-height: 1.1;
              margin: 0;
            }
            .label-number {
              font-size: 6px;
              font-weight: normal;
              margin-top: 0.5px;
            }
            .barcode-section {
              position: relative;
              display: flex;
              align-items: center;
              justify-content: center;
              margin: 1mm 0;
              padding: 0.5mm 0;
              flex: 1;
              min-height: 9mm;
            }
            .side-number {
              writing-mode: vertical-rl;
              text-orientation: mixed;
              font-size: 7px;
              font-weight: bold;
              padding: 0 1px;
              height: 10mm;
              display: flex;
              align-items: center;
            }
            .side-number-left {
              transform: rotate(180deg);
            }
            .barcode-wrapper {
              width: 80%;
              max-width: 80%;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
            }
            .barcode-value {
              font-size: 6px;
              font-weight: bold;
              margin-top: 0.5px;
              letter-spacing: 0.3px;
            }
            .product-code {
              font-size: 5px;
              margin-top: 0.5px;
              font-weight: normal;
            }
            .label-footer {
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
              margin-top: auto;
              margin-bottom: 0.5mm;
              padding-bottom: 0;
              font-size: 7px;
              line-height: 1.2;
              flex-shrink: 0;
            }
            .gst-section {
              text-align: center;
              font-size: 6px;
              font-weight: bold;
              margin-top: 0;
              margin-bottom: 0;
              padding: 0;
              flex-shrink: 0;
            }
            .footer-column {
              flex: 1;
              text-align: center;
              display: flex;
              flex-direction: column;
              align-items: center;
            }
            .footer-label {
              font-weight: bold;
              font-size: 6px;
              margin-bottom: 0.5px;
              white-space: nowrap;
            }
            .footer-value {
              font-size: 7px;
              font-weight: normal;
              white-space: nowrap;
            }
            canvas {
              width: 100%;
              max-width: 100%;
              height: auto;
              max-height: 9mm;
              image-rendering: crisp-edges;
            }
          </style>
        </head>
        <body>
          <div class="barcode-section-wrapper">
    `;

    // Generate labels - if sizeEntries exist, create labels for each size
    const labelsToGenerate: Array<{ size: string; price: string; unitSize: string; productId: string }> = [];
    
    if (useSizeEntries) {
      // For each size entry, generate labels based on unitSize (count) multiplied by count input
      entriesToPrint.forEach((entry) => {
        const unitSizeCount = Number(entry.unitSize) || 1;
        const labelsPerSize = count * unitSizeCount; // Count input * unitSize = total labels for this size
        const color = String((entry as SizeEntryRow).color || "").trim();
        const sizeLabel = color
          ? `${color.toUpperCase()}/${entry.size.toUpperCase()}`
          : entry.size.toUpperCase();
        for (let j = 0; j < labelsPerSize; j++) {
          labelsToGenerate.push({
            size: sizeLabel,
            price: entry.price,
            unitSize: entry.unitSize,
            productId: productIdStr
          });
        }
      });
    } else {
      // Single product - generate labels based on count
      for (let i = 0; i < count; i++) {
        labelsToGenerate.push({
          size: entriesToPrint[0].size.toUpperCase(),
          price: entriesToPrint[0].price,
          unitSize: entriesToPrint[0].unitSize || String(count),
          productId: productIdStr
        });
      }
    }

    // Generate HTML for all labels
    labelsToGenerate.forEach((label, i) => {
      const leftSideNumber = label.productId.slice(-4) || "0000";
      const rightSideNumber = label.productId.padStart(8, '0') || "00000000";
      
      htmlContent += `
        <div class="label-container">
          <div class="label-header">
            <div class="label-left">
              <div class="label-title">${currentStoreName}</div>
              <div class="label-number">${label.productId}</div>
            </div>
          </div>
          <div class="barcode-section">
            <div class="barcode-wrapper">
              <canvas id="barcode-${i}"></canvas>
              <div class="barcode-value">${label.productId}</div>
            </div>
          </div>
          <div class="label-footer">
            <div class="footer-column">
              <div class="footer-label">M.R.P. ₹ :-</div>
              <div class="footer-value">${Math.round(Number(label.price))}</div>
            </div>
            <div class="footer-column">
              <div class="footer-label">SIZE</div>
              <div class="footer-value">${label.size}</div>
            </div>
          </div>
          <div class="gst-section">GST: ${gstNumber || 'N/A'}</div>
        </div>
      `;
    });

    htmlContent += `
          </div>
          <script>
            window.onload = function() {
              const labels = ${JSON.stringify(labelsToGenerate)};
              labels.forEach(function(label, i) {
                const canvas = document.getElementById("barcode-" + i);
                if (canvas && typeof JsBarcode !== 'undefined') {
                  try {
                    JsBarcode(canvas, label.productId, {
                      format: "CODE128",
                      width: 1,
                      height: 30,
                      displayValue: false,
                      margin: 2,
                      background: "#ffffff",
                      lineColor: "#000000",
                    });
                  } catch (error) {
                    console.error("Error generating barcode:", error);
                  }
                }
              });
              setTimeout(function() {
                window.print();
              }, 800);
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();

    void updateProducts({
      id: Number(productId),
      barcodePrinted: true,
      barcodePrintedAt: new Date().toISOString(),
    })
      .unwrap()
      .then(() => {
        productRefetch();
      })
      .catch((err: any) => {
        console.error("Failed to mark barcode as printed", err);
      });
  };

  return (
    <div className="max-w-6xl mx-auto px-3 md:px-4 pb-10">
      <form onSubmit={handleSubmit(onSubmit)}>
        <header className="sticky top-0 z-20 -mx-3 md:-mx-4 px-3 md:px-4 py-3 mb-5 bg-background/90 backdrop-blur-md border-b border-default-200">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
            <div>
              <p className="text-xs text-default-500 mb-1">
                Products / {productId ? `Edit #${productId}` : "Add new"}
              </p>
              <h1 className="text-xl md:text-2xl font-bold text-foreground">
                {productData?.data ? "Update Product" : "Add Product"}
              </h1>
              {productData?.data?.name ? (
                <p className="text-sm text-default-500 mt-0.5 truncate max-w-md">
                  {productData.data.name}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              <SubscriptionStat
                label="Ecommerce"
                total={
                  FREE_ECOMMERCE_FOR_ALL_STORES
                    ? ecommerceAccess.total === "Unlimited"
                      ? "Free"
                      : ecommerceAccess.total
                    : ecommerceSubscription?.subscriptionCount ?? 0
                }
                used={filteredEcommereceData?.length ?? 0}
              />
              <SubscriptionStat
                label="Customize"
                accent="secondary"
                total={
                  currentloginDetails?.data?.subscriptions?.find(
                    (sub: any) =>
                      sub.subscriptionType === "Plan2" && sub.status === "1"
                  )?.subscriptionCount ?? 0
                }
                used={filteredCustomizeData?.length ?? 0}
              />
            </div>

            <div className="flex flex-wrap gap-2 xl:justify-end">
              {productId ? (
                <Button
                  color="default"
                  variant="flat"
                  size="md"
                  onPress={() => setIsBarcodeModalOpen(true)}
                >
                  {productData?.data?.barcodePrinted ? "Reprint label" : "Print label"}
                </Button>
              ) : null}
              {productId && productData?.data ? (
                <Chip
                  size="sm"
                  variant="flat"
                  color={productData.data.barcodePrinted ? "success" : "warning"}
                >
                  {productData.data.barcodePrinted ? "Barcode printed" : "Barcode not printed"}
                </Chip>
              ) : null}
              <Button
                color="primary"
                type="submit"
                size="md"
                isLoading={isLoading}
                isDisabled={isLoading}
              >
                {isLoading
                  ? "Saving..."
                  : productId
                    ? "Update Product"
                    : "Add Product"}
              </Button>
            </div>
          </div>
        </header>

        <div className="space-y-1">
          <FormSection
            title="Product type"
            description="Choose whether you are selling a physical/digital product or a service."
          >
            <Controller
              name="serviceType"
              control={control}
              rules={{ required: "Please select value" }}
              render={({ field }) => (
                <RadioGroup
                  {...field}
                  orientation="horizontal"
                  className="w-full gap-4"
                >
                  <CustomRadio
                    description="Sell physical or digital products through your store"
                    value="Product"
                  >
                    Online selling product
                  </CustomRadio>
                  <CustomRadio
                    description="Offer consulting, training, support, or other services"
                    value="Service"
                  >
                    Providing service
                  </CustomRadio>
                </RadioGroup>
              )}
            />
          </FormSection>

          <FormSection
            title="Product code"
            description="Required unique code for inventory, lists, and scanning."
            badge={
              productId ? (
                <Chip size="sm" variant="flat">
                  System ID #{productId}
                </Chip>
              ) : null
            }
          >
            <div className="flex flex-wrap gap-2 items-end">
              <Controller
                name="productSku"
                control={control}
                rules={{
                  required: "Product code is required",
                  validate: (v) =>
                    String(v ?? "").trim().length > 0 || "Product code is required",
                }}
                render={({ field }) => (
                  <InputNextUI
                    type="text"
                    label="Product code"
                    placeholder="e.g. WD-001"
                    className="min-w-[260px] flex-1"
                    isRequired={true}
                    isInvalid={!!errors?.productSku}
                    errorMessage={errors?.productSku?.message as string}
                    {...field}
                    value={field.value ?? ""}
                  />
                )}
              />
              <Button
                type="button"
                size="md"
                variant="flat"
                color="primary"
                onPress={() => {
                  const generated = productId
                    ? `SKU-${productId}`
                    : generateProductSku(
                        currentStoreUserId || currentVendorUserId
                      );
                  setValue("productSku", generated);
                }}
              >
                Generate
              </Button>
            </div>
            {String(tempFormData?.productSku ?? "").trim() ? (
              <p className="text-xs text-default-500 mt-3">
                Code:{" "}
                <span className="font-mono font-semibold text-foreground">
                  {String(tempFormData.productSku).trim()}
                </span>
              </p>
            ) : null}
          </FormSection>

          {tempFormData?.serviceType === "Service" ? (
              <>
                <FormSection
                  title="Basic details"
                  description="Category, status, and service information."
                >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="flex gap-2 items-end md:col-span-2 lg:col-span-1">
                  <div className="flex-1">
                    <Controller
                      name="categoryId" // Changed to reflect a text input
                      control={control}
                      rules={{ required: "Please select value" }}
                      render={({ field }) => (
                        <Autocomplete
                          isInvalid={errors?.["categoryId"] ? true : false}
                          color={errors?.["categoryId"] ? "danger" : "default"}
                          listboxProps={{
                            itemClasses: {
                              base: [
                                "rounded-md",
                                "text-default-500",
                                "transition-opacity",
                                "data-[hover=true]:text-foreground",
                                "data-[hover=true]:bg-default-100",
                                "dark:data-[hover=true]:bg-default-50",
                                "data-[selectable=true]:focus:bg-default-50",
                                "data-[pressed=true]:opacity-90",
                                "data-[focus-visible=true]:ring-default-500",
                                "shadow-none",
                                // "border-1",
                              ],
                            },
                          }}
                          label="Select Category"
                          variant="faded"
                          size="sm"
                          onSelectionChange={(selectedKey) => {
                            const valueToSave = selectedKey === null ? null : Number(selectedKey);
                            field.onChange(valueToSave); // Updates the form state
                          }}
                          selectedKey={String(tempFormData?.categoryId)}
                        >
                          {categoryData?.data?.map((item) => (
                            <AutocompleteItem key={String(item.id)} value={String(item.id)}>
                              {item.name}
                            </AutocompleteItem>
                          ))}
                        </Autocomplete>
                      )}
                    />
                  </div>
                  <Button
                    color="success"
                    variant="flat"
                    size="sm"
                    onPress={() => setIsCategoryModalOpen(true)}
                  >
                    + Add
                  </Button>
                </div>
                <Controller
                  name="status" // Changed to reflect a text input
                  control={control}
                  rules={{ required: "Please select value" }}
                  render={({ field }) => (
                    <Select
                      classNames={{
                        label: "group-data-[filled=true]:-translate-y-3",
                        trigger: [
                          "bg-transparent",
                          "border-1",
                          "text-default-500",
                          "transition-opacity",
                          "data-[hover=true]:bg-transparent",
                          "data-[hover=true]:bg-transparent",
                          "dark:data-[hover=true]:bg-transparent",
                          "data-[selectable=true]:focus:bg-transparent",
                        ],
                      }}
                      listboxProps={{
                        itemClasses: {
                          base: [
                            "rounded-md",
                            "text-default-500",
                            "transition-opacity",
                            "data-[hover=true]:text-foreground",
                            "data-[hover=true]:bg-default-100",
                            "dark:data-[hover=true]:bg-default-50",
                            "data-[selectable=true]:focus:bg-default-50",
                            "data-[pressed=true]:opacity-90",
                            "data-[focus-visible=true]:ring-default-500",
                            "shadow-none",
                            // "border-1",
                          ],
                        },
                      }}
                      label="Status"
                      variant="bordered"
                      size="sm"
                      selectedKeys={String(tempFormData?.status)}
                      {...field}
                      isRequired={true}
                      isInvalid={errors?.["status"] ? true : false}
                      errorMessage={errors?.["status"]?.message}
                    >
                      <SelectItem key={1} value={"1"}>
                        {"Active"}
                      </SelectItem>
                      <SelectItem key={0} value={"0"}>
                        {"InActive"}
                      </SelectItem>
                    </Select>
                  )}
                />
                <Controller
                  name="name" // Changed to reflect a text input
                  control={control}
                  rules={{ required: "Please enter value" }}
                  render={({ field }) => (
                    <InputNextUI
                      type="text"
                      label="Service Name"
                      {...field}
                      isRequired={true}
                      isInvalid={errors?.["ServiceName"] ? true : false}
                      errorMessage={errors?.["ServiceName"]?.message}
                    />
                  )}
                />
                <Controller
                  name="sortDesc" // Changed to reflect a text input
                  control={control}
                  rules={{ required: "Please enter value" }}
                  render={({ field }) => (
                    <InputNextUI
                      type="text"
                      label="Sort Description"
                      {...field}
                      isRequired={true}
                      isInvalid={errors?.["sortDesc"] ? true : false}
                      errorMessage={errors?.["sortDesc"]?.message}
                    />
                  )}
                />
                </div>
                </FormSection>

                <FormSection
                  title="Pricing"
                  description="Set service price and discount."
                >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <Controller
                  name="price" // Changed to reflect a text input
                  control={control}
                  rules={{ required: "Please enter value" }}
                  render={({ field }) => (
                    <InputNextUI
                      type="text"
                      label="Price"
                      onChange={(value) => {
                        setValue("grand_total", value);
                      }}
                      {...field}
                      isRequired={true}
                      isInvalid={errors?.["price"] ? true : false}
                      errorMessage={errors?.["price"]?.message}
                    />
                  )}
                />
                <Controller
                  name="discount" // Changed to reflect a text input
                  control={control}
                  rules={{ required: "Please enter value" }}
                  render={({ field }) => (
                    <InputNextUI
                      type="text"
                      label="Discoint(%)"
                      {...field}
                      isRequired={true}
                      isInvalid={errors?.["discount"] ? true : false}
                      errorMessage={errors?.["discount"]?.message}
                    />
                  )}
                />
                <Controller
                  name="discountPer" // Changed to reflect a text input
                  control={control}
                  rules={{ required: "Please enter value" }}
                  render={({ field }) => (
                    <InputNextUI
                      type="text"
                      label="Discount Price"
                      {...field}
                      isDisabled
                      isRequired={true}
                      isInvalid={errors?.["discountPer"] ? true : false}
                      errorMessage={errors?.["discountPer"]?.message}
                    />
                  )}
                />
                <Controller
                  name="total" // Changed to reflect a text input
                  control={control}
                  render={({ field }) => (
                    <InputNextUI
                      type="text"
                      label="Total"
                      onChange={(value) => {
                        console.log(value, "ownername");
                      }}
                      isDisabled
                      {...field}
                    />
                  )}
                />
                <Controller
                  name="grand_total" // Changed to reflect a text input
                  control={control}
                  rules={{ required: true }}
                  render={({ field }) => (
                    <InputNextUI
                      type="text"
                      label="Grant total"
                      isDisabled
                      {...field}
                      errorMessage={errors?.["grand_total"]?.message}
                    />
                  )}
                />
                </div>
                </FormSection>

                <FormSection
                  title="Service image"
                  description="Main photo shown on your store (max 500KB)."
                >
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <Controller
                      name="photo" // Changed to reflect a text input
                      control={control}
                      render={({ field }) => (
                        <div style={{ position: "relative", width: "100%" }}>
                          <input
                            type="file"
                            id="file"
                            style={{
                              opacity: 0,
                              position: "absolute",
                              zIndex: -1,
                              width: "100%",
                            }}
                            onChange={(e) => {
                              const file = e.target.files[0];
                              if (file && file.size > 500 * 1024) { // 500KB limit
                                alert("File size exceeds 500KB. Please select a smaller file.");
                                e.target.value = ''; // Clear the input
                                document.getElementById("fileLabel").innerText = "No file selected";
                              } else {
                                field.onChange(file); // Update form state with selected file
                                document.getElementById("fileLabel").innerText = file
                                  ? file.name
                                  : "No file selected"; // Update label dynamically
                              }
                            }}
                          />
                          <label
                            htmlFor="file"
                            style={{
                              border: "1px solid rgba(128, 128, 128, 0.3)",
                              borderRadius: "7px",
                              padding: "10px",
                              width: "100%",
                              display: "inline-block",
                              textAlign: "center",
                              cursor: "pointer",
                              fontSize: "14px",
                            }}
                          >
                            Choose Main Image
                          </label>
                          <span
                            id="fileLabel"
                            style={{
                              marginLeft: "10px",
                              textAlign: "start",
                              fontSize: "12px",
                            }}
                          >
                            No file selected
                          </span>
                        </div>
                      )}
                    />
                    {/* {productData?.data?.photo && ( */}
                    <Image
                      src={`${productData?.data?.photo}`}
                      className="h-20 ml-2"
                      width={100}
                    />
                    {/* )} */}
                  </div>
                </FormSection>

                <FormSection
                  title="Payment options"
                  description="How customers can pay for this service."
                >
                  <Controller
                    name="paymentMode" // Changed to reflect a text input
                    control={control}
                    rules={{ required: "Please enter value" }}
                    render={({ field }) => (
                      <CheckboxGroup
                        label="Payment methods"
                        orientation="horizontal"
                        color="secondary"
                        classNames={{ wrapper: "gap-4 flex-wrap" }}
                        {...field}
                        defaultValue={["1", "2", "3"]}
                      >
                        <Checkbox value="1">Per Order</Checkbox>
                        <Checkbox value="2">Online Payment</Checkbox>
                        <Checkbox value="3">Cash on Delivery</Checkbox>
                      </CheckboxGroup>
                    )}
                  />
                </FormSection>

                <FormSection
                  title="Store features"
                  description="Optional booking for this service."
                >
                  <Controller
                    name="isBooking"
                    control={control}
                    render={({ field }) => (
                      <Checkbox
                        isSelected={
                          String(tempFormData?.isBooking) === "1"
                            ? true
                            : false
                        }
                        checked={field.value === "1"}
                        onChange={(e) =>
                          field.onChange(e.target.checked ? "1" : "0")
                        }
                        isDisabled={
                          !bookingSubscription?.subscriptionCount ||
                          String(productData?.data?.serviceType) === "Service" ||
                          Number(bookingSubscription?.subscriptionCount) <= 0
                        }
                      >
                        Enable booking
                        <span className="ml-2">
                          <Chip variant="flat" color="primary">
                            {Number(bookingSubscription?.subscriptionCount ?? 0)}
                          </Chip>
                        </span>
                      </Checkbox>
                    )}
                  />
                </FormSection>
              </>
              ) : (
              <>
                <FormSection
                  title="Basic details"
                  description="Category, visibility, and display name."
                >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <Controller
                        name="categoryId" // Changed to reflect a text input
                        control={control}
                        rules={{ required: "Please select value" }}
                        render={({ field }) => (
                          <Autocomplete
                            isRequired={true}
                            isInvalid={errors?.["categoryId"] ? true : false}
                            color={errors?.["categoryId"] ? "danger" : "default"}
                            listboxProps={{
                              itemClasses: {
                                base: [
                                  "rounded-md",
                                  "text-default-500",
                                  "transition-opacity",
                                  "data-[hover=true]:text-foreground",
                                  "data-[hover=true]:bg-default-100",
                                  "dark:data-[hover=true]:bg-default-50",
                                  "data-[selectable=true]:focus:bg-default-50",
                                  "data-[pressed=true]:opacity-90",
                                  "data-[focus-visible=true]:ring-default-500",
                                  "shadow-none",
                                  // "border-1",
                                ],
                              },
                            }}
                            label="Select Category"
                            variant="faded"
                            size="sm"
                            onSelectionChange={(selectedKey) => {
                              const valueToSave = selectedKey === null ? null : Number(selectedKey);
                              field.onChange(valueToSave); // Updates the form state
                            }}
                            selectedKey={String(tempFormData?.categoryId)}
                          >
                            {categoryData?.data?.map((item) => (
                              <AutocompleteItem key={String(item.id)} value={String(item.id)}>
                                {item.name}
                              </AutocompleteItem>
                            ))}
                          </Autocomplete>
                        )}
                      />
                    </div>
                    <Button
                      color="success"
                      variant="flat"
                      size="sm"
                      onPress={() => setIsCategoryModalOpen(true)}
                    >
                      + Add
                    </Button>
                  </div>
                  <Controller
                    name="status" // Changed to reflect a text input
                    control={control}
                    rules={{ required: "Please select value" }}
                    render={({ field }) => (
                      <Select
                        classNames={{
                          label: "group-data-[filled=true]:-translate-y-3",
                          trigger: [
                            "bg-transparent",
                            "border-1",
                            "text-default-500",
                            "transition-opacity",
                            "data-[hover=true]:bg-transparent",
                            "data-[hover=true]:bg-transparent",
                            "dark:data-[hover=true]:bg-transparent",
                            "data-[selectable=true]:focus:bg-transparent",
                          ],
                        }}
                        listboxProps={{
                          itemClasses: {
                            base: [
                              "rounded-md",
                              "text-default-500",
                              "transition-opacity",
                              "data-[hover=true]:text-foreground",
                              "data-[hover=true]:bg-default-100",
                              "dark:data-[hover=true]:bg-default-50",
                              "data-[selectable=true]:focus:bg-default-50",
                              "data-[pressed=true]:opacity-90",
                              "data-[focus-visible=true]:ring-default-500",
                              "shadow-none",
                              // "border-1",
                            ],
                          },
                        }}
                        label="Status"
                        variant="bordered"
                        size="sm"
                        selectedKeys={String(tempFormData?.status)}
                        {...field}
                        isRequired={true}
                        isInvalid={errors?.["status"] ? true : false}
                        errorMessage={errors?.["status"]?.message}
                      >
                        <SelectItem key={1} value={"1"}>
                          {"Active"}
                        </SelectItem>
                        <SelectItem key={0} value={"0"}>
                          {"InActive"}
                        </SelectItem>
                      </Select>
                    )}
                  />
                  <Controller
                    name="name" // Changed to reflect a text input
                    control={control}
                    rules={{ required: "Please enter value" }}
                    render={({ field }) => (
                      <InputNextUI
                        type="text"
                        label="Name"
                        {...field}
                        isRequired={true}
                        isInvalid={errors?.["name"] ? true : false}
                        errorMessage={errors?.["name"]?.message}
                      />
                    )}
                  />
                </div>
                </FormSection>

                <FormSection
                  title="Sizes & pricing"
                  description="Manage variants by color and size, or set a single price and stock count."
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <div className="flex items-center gap-2 mb-3">
                      <Checkbox
                        isSelected={enableSizeManagement}
                        onValueChange={(checked) => {
                          setEnableSizeManagement(checked);
                          if (!checked) {
                            // Clear size entries when disabled
                            setSizeEntries([]);
                            setSizeUnitSizeMap({});
                            setNewColor("");
                            setCustomColorInput("");
                            setNewSize("");
                            setNewUnitSize("");
                            setNewPrice("");
                            setNewDiscount("");
                            colorInputRef.current = "";
                            sizeInputRef.current = "";
                          }
                        }}
                      >
                        Enable Multiple Size Management
                      </Checkbox>
                    </div>

                    {enableSizeManagement ? (
                      <div className="mb-4">
                        <h4 className="text-sm font-semibold mb-2">Color, Size, Unit Size & Price Management</h4>

                        <div className="mb-3 p-3 rounded-lg border border-default-200 bg-default-50">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <p className="text-sm font-medium">
                              Select color{" "}
                              <span className="text-default-400 font-normal">(optional)</span>
                            </p>
                            {newColor ? (
                              <Chip
                                size="sm"
                                color="primary"
                                variant="flat"
                                onClose={() => {
                                  setNewColor("");
                                  colorInputRef.current = "";
                                }}
                              >
                                Selected: {newColor}
                              </Chip>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap gap-2 mb-3">
                            {colorOptions.map((color) => {
                              const isSelected =
                                newColor.trim().toLowerCase() === color.trim().toLowerCase();
                              return (
                                <Chip
                                  key={color}
                                  size="sm"
                                  variant={isSelected ? "solid" : "bordered"}
                                  color={isSelected ? "primary" : "default"}
                                  className="cursor-pointer"
                                  onClick={() => selectColorOption(color)}
                                >
                                  {color}
                                </Chip>
                              );
                            })}
                          </div>
                          <div className="flex flex-wrap gap-2 items-end">
                            <Input
                              label="Add custom color"
                              variant="bordered"
                              size="sm"
                              value={customColorInput}
                              onChange={(e) => setCustomColorInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addCustomColor();
                                }
                              }}
                              placeholder="Type any color (Olive, Sky Blue…)"
                              className="flex-1 min-w-[180px]"
                            />
                            <Button
                              color="secondary"
                              variant="flat"
                              size="lg"
                              onClick={addCustomColor}
                              isDisabled={!customColorInput.trim()}
                            >
                              Add Color
                            </Button>
                          </div>
                          <datalist id="color-suggestions-list">
                            {colorOptions.map((color) => (
                              <option key={color} value={color} />
                            ))}
                          </datalist>
                        </div>

                        <div className="flex flex-wrap gap-2 mb-3">
                          <Input
                            label="Select Size"
                            variant="bordered"
                            size="sm"
                            value={newSize}
                            onChange={(e) => {
                              const value = e.target.value;
                              sizeInputRef.current = value;
                              setNewSize(value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addSizeEntry();
                              }
                            }}
                            placeholder="Type size (S, M, L, 10…) — not unit size"
                            className="flex-1 min-w-[140px]"
                            list="size-suggestions-list"
                          />
                          <datalist id="size-suggestions-list">
                            {sizeOptions.map((size) => (
                              <option key={size} value={size} />
                            ))}
                          </datalist>
                          <Input
                            type="text"
                            label="Unit Size"
                            value={newUnitSize}
                            onChange={(e) => setNewUnitSize(e.target.value)}
                            placeholder="Enter unit size"
                            size="sm"
                            className="flex-1 min-w-[100px]"
                          />
                          <Input
                            type="number"
                            label="Price"
                            value={newPrice}
                            onChange={(e) => setNewPrice(e.target.value)}
                            placeholder="Enter price"
                            size="sm"
                            className="flex-1 min-w-[100px]"
                            startContent={
                              <div className="pointer-events-none flex items-center">
                                <span className="text-default-400 text-small">₹</span>
                              </div>
                            }
                          />
                          <Button
                            color="primary"
                            size="lg"
                            onClick={addSizeEntry}
                            isDisabled={!newSize?.trim() || !newUnitSize || !newPrice}
                          >
                            Add
                          </Button>
                        </div>

                        {sizeEntries.length > 0 && (
                          <div className="mt-4 overflow-x-auto">
                            <Table aria-label="Size entries table" removeWrapper>
                              <TableHeader>
                                <TableColumn>COLOR</TableColumn>
                                <TableColumn>SIZE</TableColumn>
                                <TableColumn>UNIT SIZE</TableColumn>
                                <TableColumn>QUANTITY</TableColumn>
                                <TableColumn>PRICE</TableColumn>
                                <TableColumn>DISCOUNT (%)</TableColumn>
                                <TableColumn>DISCOUNT PRICE</TableColumn>
                                <TableColumn>TOTAL</TableColumn>
                                <TableColumn>GRAND TOTAL</TableColumn>
                                <TableColumn>ACTION</TableColumn>
                              </TableHeader>
                              <TableBody>
                                {sizeEntries.map((entry) => {
                                  // Recalculate on render to ensure accuracy
                                  const price = Number(entry.price) || 0;
                                  const discount = Number(entry.discount) || 0;
                                  const discountAmount = (price * discount) / 100;
                                  const discountedPrice = price - discountAmount;
                                  const qty = Number(entry.qty || entry.unitSize) || 0;
                                  const total = discountedPrice * qty;
                                  const mapKey = getEntryMapKey(entry);

                                  return (
                                    <TableRow key={entry.id}>
                                      <TableCell>
                                        <Input
                                          type="text"
                                          defaultValue={entry.color}
                                          key={`${entry.id}-color-${entry.color}`}
                                          onBlur={(e) =>
                                            updateSizeEntryColor(entry.id, e.target.value)
                                          }
                                          size="sm"
                                          className="w-28"
                                          placeholder="Custom color"
                                          list="color-suggestions-list"
                                        />
                                      </TableCell>
                                      <TableCell>
                                        <Input
                                          type="text"
                                          defaultValue={entry.size}
                                          key={`${entry.id}-size-${entry.size}`}
                                          onBlur={(e) =>
                                            updateSizeEntrySize(entry.id, entry.size, e.target.value)
                                          }
                                          size="sm"
                                          className="w-24"
                                          placeholder="Size label"
                                          isInvalid={!entry.size.trim()}
                                        />
                                      </TableCell>
                                      <TableCell>
                                        <Input
                                          type="number"
                                          value={entry.unitSize}
                                          onChange={(e) => {
                                            const newUnitSize = e.target.value;
                                            const updated = sizeEntries.map(e =>
                                              e.id === entry.id
                                                ? { ...e, unitSize: newUnitSize, total: String((discountedPrice * Number(entry.qty || newUnitSize)).toFixed(2)), grandTotal: String((discountedPrice * Number(entry.qty || newUnitSize)).toFixed(2)) }
                                                : e
                                            );
                                            setSizeEntries(updated);
                                            patchSizeMapEntry(entry, {
                                              unitSize: newUnitSize,
                                              total: String((discountedPrice * Number(entry.qty || newUnitSize)).toFixed(2)),
                                              grandTotal: String((discountedPrice * Number(entry.qty || newUnitSize)).toFixed(2)),
                                            });
                                          }}
                                          size="sm"
                                          className="w-20"
                                        />
                                      </TableCell>
                                      <TableCell>
                                        <Input
                                          type="number"
                                          value={entry.qty || "1"}
                                          onChange={(e) => {
                                            const newQty = e.target.value;
                                            const updated = sizeEntries.map(e =>
                                              e.id === entry.id
                                                ? { ...e, qty: newQty, total: String((discountedPrice * Number(newQty)).toFixed(2)), grandTotal: String((discountedPrice * Number(newQty)).toFixed(2)) }
                                                : e
                                            );
                                            setSizeEntries(updated);
                                            patchSizeMapEntry(entry, {
                                              qty: newQty,
                                              total: String((discountedPrice * Number(newQty)).toFixed(2)),
                                              grandTotal: String((discountedPrice * Number(newQty)).toFixed(2)),
                                            });
                                          }}
                                          size="sm"
                                          className="w-20"
                                          placeholder="Qty"
                                        />
                                      </TableCell>
                                      <TableCell>
                                        <Input
                                          type="number"
                                          value={entry.price}
                                          onChange={(e) => {
                                            const newPrice = Number(e.target.value) || 0;
                                            const discount = Number(entry.discount) || 0;
                                            const discountAmount = (newPrice * discount) / 100;
                                            const discountedPrice = newPrice - discountAmount;
                                            const qty = Number(entry.unitSize) || 0;
                                            const total = discountedPrice * qty;

                                            const updated = sizeEntries.map(e =>
                                              e.id === entry.id
                                                ? { ...e, price: String(newPrice), discountPer: String(discountAmount.toFixed(2)), total: String(total.toFixed(2)), grandTotal: String(total.toFixed(2)) }
                                                : e
                                            );
                                            setSizeEntries(updated);
                                            patchSizeMapEntry(entry, {
                                              price: String(newPrice),
                                              discountPer: String(discountAmount.toFixed(2)),
                                              total: String(total.toFixed(2)),
                                              grandTotal: String(total.toFixed(2)),
                                            });
                                          }}
                                          size="sm"
                                          className="w-24"
                                          startContent={<span className="text-default-400 text-small">₹</span>}
                                        />
                                      </TableCell>
                                      <TableCell>
                                        <Input
                                          type="number"
                                          value={entry.discount}
                                          onChange={(e) => {
                                            const newDiscount = Number(e.target.value) || 0;
                                            const price = Number(entry.price) || 0;
                                            const discountAmount = (price * newDiscount) / 100;
                                            const discountedPrice = price - discountAmount;
                                            const qty = Number(entry.qty || entry.unitSize) || 0;
                                            const total = discountedPrice * qty;

                                            const updated = sizeEntries.map(e =>
                                              e.id === entry.id
                                                ? { ...e, discount: String(newDiscount), discountPer: String(discountAmount.toFixed(2)), total: String(total.toFixed(2)), grandTotal: String(total.toFixed(2)) }
                                                : e
                                            );
                                            setSizeEntries(updated);
                                            patchSizeMapEntry(entry, {
                                              discount: String(newDiscount),
                                              discountPer: String(discountAmount.toFixed(2)),
                                              total: String(total.toFixed(2)),
                                              grandTotal: String(total.toFixed(2)),
                                            });
                                          }}
                                          size="sm"
                                          className="w-20"
                                        />
                                      </TableCell>
                                      <TableCell>
                                        <span className="font-medium">₹{discountAmount.toFixed(2)}</span>
                                      </TableCell>
                                      <TableCell>
                                        <span className="font-medium">₹{total.toFixed(2)}</span>
                                      </TableCell>
                                      <TableCell>
                                        <span className="font-medium">₹{total.toFixed(2)}</span>
                                      </TableCell>
                                      <TableCell>
                                        <Button
                                          color="danger"
                                          size="sm"
                                          variant="light"
                                          onClick={() => {
                                            const updated = sizeEntries.filter(e => e.id !== entry.id);
                                            setSizeEntries(updated);
                                            const updatedMap = { ...sizeUnitSizeMap };
                                            delete updatedMap[mapKey];
                                            if (entry.legacyKey && entry.legacyKey !== mapKey) {
                                              delete updatedMap[entry.legacyKey];
                                            }
                                            setSizeUnitSizeMap(updatedMap);
                                          }}
                                        >
                                          Remove
                                        </Button>
                                      </TableCell>
                                    </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                  <Controller
                    name="sortDesc" // Changed to reflect a text input
                    control={control}
                    rules={{ required: "Please enter value" }}
                    render={({ field }) => (
                      <InputNextUI
                        type="text"
                        label="Sort Description"
                        {...field}
                        isRequired={true}
                        isInvalid={errors?.["sortDesc"] ? true : false}
                        errorMessage={errors?.["sortDesc"]?.message}
                      />
                    )}
                  />

                  {!enableSizeManagement && (
                    <>
                      <Controller
                        name="unitSize" // Changed to reflect a text input
                        control={control}
                        rules={{ required: true }}
                        render={({ field }) => (
                          <InputNextUI
                            type="text"
                            label="Unit Size"
                            {...field}
                          />
                        )}
                      />
                      <Controller
                        name="price" // Changed to reflect a text input
                        control={control}
                        rules={{ required: "Please enter value" }}
                        render={({ field }) => (
                          <InputNextUI
                            type="text"
                            label="Price"
                            onChange={(value) => {
                              setValue("grand_total", value);
                            }}
                            {...field}
                            isRequired={true}
                            isInvalid={errors?.["price"] ? true : false}
                            errorMessage={errors?.["price"]?.message}
                          />
                        )}
                      />
                      <Controller
                        name="qty" // Changed to reflect a text input
                        control={control}
                        rules={{ required: "Please enter value" }}
                        render={({ field }) => (
                          <InputNextUI
                            type="text"
                            label="Quantity"
                            {...field}
                            isRequired={true}
                            isInvalid={errors?.["qty"] ? true : false}
                            errorMessage={errors?.["qty"]?.message}
                          />
                        )}
                      />
                      <Controller
                        name="discount" // Changed to reflect a text input
                        control={control}
                        rules={{ required: "Please enter value" }}
                        render={({ field }) => (
                          <InputNextUI
                            type="text"
                            label="Discoint(%)"
                            {...field}
                            isRequired={true}
                            isInvalid={errors?.["discount"] ? true : false}
                            errorMessage={errors?.["discount"]?.message}
                          />
                        )}
                      />
                      <Controller
                        name="discountPer" // Changed to reflect a text input
                        control={control}
                        rules={{ required: "Please enter value" }}
                        render={({ field }) => (
                          <InputNextUI
                            type="text"
                            label="Discount Price"
                            {...field}
                            isDisabled
                            isRequired={true}
                            isInvalid={errors?.["discountPer"] ? true : false}
                            errorMessage={errors?.["discountPer"]?.message}
                          />
                        )}
                      />
                      <Controller
                        name="total" // Changed to reflect a text input
                        control={control}
                        render={({ field }) => (
                          <InputNextUI
                            type="text"
                            label="Total"
                            onChange={(value) => {
                              console.log(value, "ownername");
                            }}
                            isDisabled
                            {...field}
                          />
                        )}
                      />
                      <Controller
                        name="grand_total" // Changed to reflect a text input
                        control={control}
                        rules={{ required: true }}
                        render={({ field }) => (
                          <InputNextUI
                            type="text"
                            label="Grant total"
                            isDisabled
                            {...field}
                            errorMessage={errors?.["grand_total"]?.message}
                          />
                        )}
                      />
                    </>
                  )}

                </div>
                </FormSection>

                <FormSection
                  title="Courier package details"
                  description="Weight and height used for shipping rate calculation (e.g. Shiprocket)."
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                    <Controller
                      name="weight"
                      control={control}
                      render={({ field }) => (
                        <InputNextUI
                          type="number"
                          min={0}
                          step="0.01"
                          label="Weight (kg)"
                          {...field}
                          placeholder="e.g. 0.5"
                          description="Package weight in kilograms"
                        />
                      )}
                    />
                    <Controller
                      name="height"
                      control={control}
                      render={({ field }) => (
                        <InputNextUI
                          type="number"
                          min={0}
                          step="0.1"
                          label="Height (cm)"
                          {...field}
                          placeholder="e.g. 10"
                          description="Package height in centimeters"
                        />
                      )}
                    />
                  </div>
                </FormSection>

                <FormSection
                  title="Product images"
                  description="Main photo (max 500KB) and up to 3 gallery images."
                  className="mt-0"
                >
                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <Controller
                      name="photo"
                      control={control}
                      render={({ field }) => (
                        <div style={{ position: "relative", width: "100%" }}>
                          <input
                            type="file"
                            id="file"
                            accept="image/*"
                            style={{
                              opacity: 0,
                              position: "absolute",
                              zIndex: -1,
                              width: "100%",
                            }}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                if (file.size > 500 * 1024) { // 500KB limit
                                  alert("File size exceeds 500KB. Please select a smaller file.");
                                  e.target.value = ''; // Clear the input
                                  setSelectedFileName("No file selected");
                                } else {
                                  field.onChange(file); // Update form state with selected file
                                  setSelectedFileName(file.name);
                                }
                              } else {
                                setSelectedFileName("No file selected");
                              }
                            }}
                          />
                          <label
                            htmlFor="file"
                            style={{
                              border: "1px solid rgba(128, 128, 128, 0.3)",
                              borderRadius: "7px",
                              padding: "10px",
                              width: "100%",
                              display: "inline-block",
                              textAlign: "center",
                              cursor: "pointer",
                              fontSize: "14px",
                              transition: "all 0.2s ease",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = "rgba(128, 128, 128, 0.1)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = "transparent";
                            }}
                          >
                            Choose File
                          </label>
                          <span
                            style={{
                              marginLeft: "10px",
                              textAlign: "start",
                              fontSize: "12px",
                              color: selectedFileName === "No file selected" ? "#666" : "#000",
                              fontWeight: selectedFileName !== "No file selected" ? "500" : "normal",
                            }}
                          >
                            {selectedFileName}
                          </span>
                        </div>
                      )}
                    />
                    {/* {productData?.data?.photo && ( */}
                    <Image
                      src={`${productData?.data?.photo}`}
                      className="h-20 ml-2"
                      width={100}
                    />
                    {/* )} */}
                  </div>
                  {/* Sub Images Upload Section */}
                  <div className="flex flex-col gap-2 mt-2">
                    <div className="flex items-center gap-2">
                      <label className="text-sm font-medium">Product Photos</label>
                      <input
                        type="file"
                        id="subImagesService"
                        accept="image/*"
                        multiple
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const files = Array.from(e.target.files || []);
                          if (files.length === 0) return;

                          // Check total image limit (existing + current + new)
                          const currentTotal = existingSubImages.length + subImages.length;
                          const maxImages = 3;
                          
                          if (currentTotal >= maxImages) {
                            alert(`Maximum ${maxImages} product photos allowed. Please remove some images before adding new ones.`);
                            e.target.value = '';
                            return;
                          }

                          // Calculate how many new images can be added
                          const remainingSlots = maxImages - currentTotal;
                          const filesToAdd = files.slice(0, remainingSlots);
                          
                          if (files.length > remainingSlots) {
                            alert(`You can only add ${remainingSlots} more image(s). Maximum ${maxImages} product photos allowed.`);
                          }

                          // Validate file sizes
                          const invalidFiles = filesToAdd.filter(file => file.size > 500 * 1024);
                          if (invalidFiles.length > 0) {
                            alert(`${invalidFiles.length} file(s) exceed 500KB limit. Please select smaller files.`);
                            e.target.value = '';
                            return;
                          }

                          // Create preview URLs and add to subImages
                          const newSubImages = filesToAdd.map(file => ({
                            file,
                            preview: URL.createObjectURL(file)
                          }));

                          setSubImages(prev => [...prev, ...newSubImages]);
                          e.target.value = ''; // Clear the input
                        }}
                      />
                      <Button
                        color="secondary"
                        variant="flat"
                        size="sm"
                        isDisabled={existingSubImages.length + subImages.length >= 3}
                        onClick={() => {
                          if (existingSubImages.length + subImages.length >= 3) {
                            alert("Maximum 3 product photos allowed. Please remove some images before adding new ones.");
                            return;
                          }
                          document.getElementById("subImagesService")?.click();
                        }}
                      >
                        + Add Product Photos
                        {existingSubImages.length + subImages.length > 0 && (
                          <span className="ml-1 text-xs">
                            ({existingSubImages.length + subImages.length}/3)
                          </span>
                        )}
                      </Button>
                    </div>

                    {/* Display Selected Sub Images (New) */}
                    {subImages.length > 0 && (
                      <div className="mt-2">
                        <p className="text-xs text-gray-500 mb-2">Selected Images (will be uploaded on save):</p>
                        <div className="grid grid-cols-4 gap-3">
                          {subImages.map((subImage, index) => (
                            <div key={index} className="relative group">
                              <Image
                                src={subImage.preview}
                                alt={`Sub image ${index + 1}`}
                                className="w-full h-24 object-cover rounded-lg border"
                                width={100}
                                height={100}
                              />
                              <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 text-white text-xs p-1 text-center">
                                {(subImage.file.size / 1024).toFixed(1)} KB
                              </div>
                              <Button
                                color="danger"
                                size="sm"
                                variant="flat"
                                isIconOnly
                                className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => {
                                  // Revoke object URL to prevent memory leak
                                  URL.revokeObjectURL(subImage.preview);
                                  setSubImages(prev => prev.filter((_, i) => i !== index));
                                }}
                              >
                                <svg
                                  width={16}
                                  height={16}
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  xmlns="http://www.w3.org/2000/svg"
                                >
                                  <path
                                    d="M18 6L6 18M6 6L18 18"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Display Existing Sub Images (from API) */}
                    {existingSubImages.length > 0 && (
                      <div className="mt-2">
                        <p className="text-xs text-gray-500 mb-2">Existing Images:</p>
                        <div className="grid grid-cols-4 gap-3">
                          {existingSubImages.map((imageUrl, index) => (
                            <div key={index} className="relative group">
                              <Image
                                src={imageUrl}
                                alt={`Existing sub image ${index + 1}`}
                                className="w-full h-24 object-cover rounded-lg border"
                                width={100}
                                height={100}
                              />
                              <Button
                                color="danger"
                                size="sm"
                                variant="flat"
                                isIconOnly
                                className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => {
                                  setExistingSubImages(prev => prev.filter((_, i) => i !== index));
                                }}
                              >
                                <svg
                                  width={16}
                                  height={16}
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  xmlns="http://www.w3.org/2000/svg"
                                >
                                  <path
                                    d="M18 6L6 18M6 6L18 18"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </FormSection>

                <FormSection
                  title="Payment options"
                  description="How customers can pay for this product."
                >
                  <Controller
                    name="paymentMode"
                    control={control}
                    rules={{ required: "Please enter value" }}
                    render={({ field }) => (
                      <CheckboxGroup
                        label="Payment methods"
                        orientation="horizontal"
                        color="secondary"
                        classNames={{ wrapper: "gap-4 flex-wrap" }}
                        {...field}
                        defaultValue={["1", "2", "3"]}
                      >
                        <Checkbox value="1">Per Order</Checkbox>
                        <Checkbox value="2">Online Payment</Checkbox>
                        <Checkbox value="3">Cash on Delivery</Checkbox>
                      </CheckboxGroup>
                    )}
                  />
                </FormSection>

                <FormSection
                  title="One-day delivery"
                  description="Same-day delivery settings and optional trial-only orders."
                  className="border-amber-200/60 bg-amber-50/30"
                >
                    <div className="flex flex-wrap gap-4 items-end">
                      <Controller
                        name="isOneDayEnabled"
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            isSelected={isOneDayTruthy(field.value)}
                            onValueChange={(checked) => field.onChange(checked)}
                          >
                            Available for one-day delivery
                          </Checkbox>
                        )}
                      />
                      <Controller
                        name="oneDayPrice"
                        control={control}
                        render={({ field }) => (
                          <InputNextUI
                            type="number"
                            label="One-day price (optional)"
                            placeholder="Uses regular price if empty"
                            {...field}
                            value={field.value ?? ""}
                          />
                        )}
                      />
                      <Controller
                        name="oneDayMaxQty"
                        control={control}
                        render={({ field }) => (
                          <InputNextUI
                            type="number"
                            label="One-day max qty (optional)"
                            {...field}
                            value={field.value ?? ""}
                          />
                        )}
                      />
                    </div>
                    {isOneDayTruthy(tempFormData?.isOneDayEnabled) && (
                      <div className="mt-3 pt-3 border-t border-default-200">
                        <p className="text-sm font-medium mb-2">Trial option</p>
                        <div className="flex flex-wrap gap-4 items-end">
                          <Controller
                            name="oneDayTrialOnly"
                            control={control}
                            render={({ field }) => (
                              <Checkbox
                                isSelected={isOneDayTruthy(field.value)}
                                onValueChange={(checked) => {
                                  field.onChange(checked);
                                  if (checked) {
                                    setValue("isOneDayEnabled", true);
                                  }
                                }}
                              >
                                Trial only — customer orders trial product
                              </Checkbox>
                            )}
                          />
                          <Controller
                            name="oneDayTrialPrice"
                            control={control}
                            render={({ field }) => (
                              <InputNextUI
                                type="number"
                                label="Trial price (optional)"
                                placeholder="0 = delivery charge only"
                                {...field}
                                value={field.value ?? ""}
                              />
                            )}
                          />
                        </div>
                        <p className="text-xs text-default-500 mt-2">
                          Customer pays delivery charge plus trial price (if set). Full product price is not used.
                        </p>
                      </div>
                    )}
                </FormSection>

                <FormSection
                  title="Store features"
                  description="Enable ecommerce listing and customization for this product."
                >
                    <div className="flex flex-col sm:flex-row flex-wrap gap-4">
                      <Controller
                        name="isEnableEcommerce"
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            isSelected={
                              String(tempFormData?.isEnableEcommerce) === "1"
                                ? true
                                : false
                            }
                            checked={field.value === "1"} // Set checked based on the field's value
                            onChange={(e) =>
                              field.onChange(e.target.checked ? "1" : "0")
                            } // Update value on change
                            isDisabled={
                              !ecommerceAccess.canEnable &&
                              String(productData?.data?.isEnableEcommerce) !== "1"
                            }
                          >
                            Enable Ecommerce
                            <span className="ml-2">
                              <Chip variant="flat" color="primary">
                                {ecommerceAccess.remainingLabel}
                              </Chip>
                            </span>
                          </Checkbox>
                        )}
                      />
                      <span className="ml-3">
                        <Controller
                          name="isEnableCustomize"
                          control={control}
                          render={({ field }) => (
                            <Checkbox
                              isSelected={
                                String(tempFormData?.isEnableCustomize) === "1"
                                  ? true
                                  : false
                              }
                              checked={field.value === "1"} // Set checked based on the field's value
                              onChange={(e) =>
                                field.onChange(e.target.checked ? "1" : "0")
                              } // Update value on change
                              isDisabled={
                                !customizeSubscription?.subscriptionCount ||
                                String(productData?.data?.isEnableCustomize) === "1" ||
                                Number(customizeSubscription?.subscriptionCount) -
                                filteredCustomizeData?.length <=
                                0
                              }
                            >
                              Enable Customize{" "}
                              <span>
                                <Chip variant="flat" color="primary">
                                  {Number(customizeSubscription?.subscriptionCount ?? 0) - filteredCustomizeData?.length}
                                </Chip>
                              </span>
                            </Checkbox>
                          )}
                        />
                      </span>
                    </div>
                </FormSection>
              </>
          )}
        </div>
      </form>
      <SubscriptionExpiredModal
        isOpen={isSubscriptionModalOpen}
        onClose={() => setIsSubscriptionModalOpen(false)}
      />
      <Modal 
        isOpen={isBarcodeModalOpen} 
        onOpenChange={setIsBarcodeModalOpen}
        placement="center"
        size="lg"
      >
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1">
                Print Barcode
              </ModalHeader>
              <ModalBody>
                <div className="flex flex-col gap-4">
                  <div>
                    <Input
                      type="number"
                      label="Count"
                      placeholder="Enter number of barcodes to print"
                      value={String(barcodeCount)}
                      onChange={(e) => setBarcodeCount(Number(e.target.value) || 1)}
                      min={1}
                      size="sm"
                    />
                  </div>
                  {productId && productData?.data && (
                    <div className="flex flex-col items-center gap-4 p-4">
                      <div className="text-sm font-semibold">Barcode Preview</div>
                      {enableSizeManagement && sizeEntries.length > 0 ? (
                        <div className="flex flex-col gap-4 w-full">
                          {sizeEntries.map((entry, index) => (
                            <BarcodePreview 
                              key={entry.id || index}
                              productData={productData.data} 
                              storeData={storeData?.data}
                              sizeEntry={entry}
                            />
                          ))}
                        </div>
                      ) : (
                        <BarcodePreview 
                          productData={productData.data} 
                          storeData={storeData?.data}
                        />
                      )}
                    </div>
                  )}
                </div>
              </ModalBody>
              <ModalFooter>
                <Button color="danger" variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button 
                  color="primary" 
                  onPress={() => {
                    handlePrintBarcode(barcodeCount);
                    onClose();
                  }}
                >
                  Print {barcodeCount} Barcode{barcodeCount > 1 ? 's' : ''}
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      {/* Category Modal */}
      <CategoryModal
        isOpen={isCategoryModalOpen}
        onOpenChange={setIsCategoryModalOpen}
        selectedCategoryId={tempFormData?.categoryId}
        onCategorySelect={(categoryId) => {
          setValue("categoryId", categoryId);
          categoryrefetch(); // Refetch categories to update the list
        }}
        label="Manage Categories"
      />
    </div>
  );
};

// Barcode Preview Component with Label Design
const BarcodePreview = ({ productData, storeData, sizeEntry }: { productData: any; storeData?: any; sizeEntry?: any }) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const productIdStr = String(productData?.id || "");
  const productName = productData?.name || "Product";
  // Use sizeEntry data if available, otherwise use productData
  const productMRP = sizeEntry?.price || productData?.price || productData?.total || "0";
  const sizeLabel = sizeEntry?.size ? String(sizeEntry.size).toUpperCase() : (productData?.size || "N/A");
  const colorFromEntry = String(sizeEntry?.color || "").trim();
  const productSize = colorFromEntry ? `${colorFromEntry.toUpperCase()}/${sizeLabel}` : sizeLabel;
  const productColor = colorFromEntry || productData?.color || "N/A";
  const unitSize = sizeEntry?.unitSize || productData?.unitSize || "0";
  const currentStoreName = storeData?.storeName || storeData?.storename || "STORE";
  
  // Generate side numbers
  const leftSideNumber = productIdStr.slice(-4) || "0000";
  const rightSideNumber = productIdStr.padStart(8, '0') || "00000000";

  React.useEffect(() => {
    if (canvasRef.current && productIdStr) {
      try {
        // Clear canvas first
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
        
        JsBarcode(canvasRef.current, productIdStr, {
          format: "CODE128",
          width: 2.5,
          height: 70,
          displayValue: false,
          margin: 5,
          background: "#ffffff",
          lineColor: "#000000",
        });
      } catch (error) {
        console.error("Error generating barcode:", error);
      }
    }
  }, [productIdStr]);

  return (
    <div className="flex flex-col items-center">
      <div 
        className="bg-white border-2 border-black p-3"
        style={{
          width: '90mm',
          height: '65mm',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header Section */}
        <div className="flex justify-between items-start mb-2" style={{ fontSize: '14px' }}>
          <div className="text-left">
            <div className="font-bold text-lg leading-tight">{productName}</div>
            <div className="text-sm mt-1">{productIdStr}</div>
          </div>
          <div className="text-right">
            <div className="font-bold text-lg">{currentStoreName}</div>
          </div>
        </div>

        {/* Barcode Section */}
        <div className="flex items-center justify-center my-2" style={{ minHeight: '100px', position: 'relative' }}>
          {/* Left Side Number */}
          <div 
            className="font-bold text-sm"
            style={{
              writingMode: 'vertical-rl',
              textOrientation: 'mixed',
              transform: 'rotate(180deg)',
              padding: '0 5px',
              height: '100px',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            {leftSideNumber}
          </div>

          {/* Barcode */}
          <div className="flex-1 flex flex-col items-center">
            <canvas 
              ref={canvasRef} 
              style={{ 
                maxWidth: '100%',
                height: 'auto',
                imageRendering: 'crisp-edges'
              }}
            />
            <div className="text-xs font-bold mt-1" style={{ letterSpacing: '1px' }}>
              {productIdStr}
            </div>
          </div>

          {/* Right Side Number */}
          <div 
            className="font-bold text-sm"
            style={{
              writingMode: 'vertical-rl',
              textOrientation: 'mixed',
              padding: '0 5px',
              height: '100px',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            {rightSideNumber}
          </div>
        </div>

        {/* Footer Section */}
        <div className="flex justify-between mt-2 text-xs">
          <div className="text-left">
            <div className="font-bold text-xs mb-1">M.R.P. ₹ :-</div>
            <div className="text-sm">{Math.round(Number(productMRP))}</div>
          </div>
          <div className="text-center">
            <div className="font-bold text-xs mb-1">COLOUR</div>
            <div className="text-sm">{productColor}</div>
          </div>
          <div className="text-right">
            <div className="font-bold text-xs mb-1">SIZE</div>
            <div className="text-sm">{productSize}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddProducts;
