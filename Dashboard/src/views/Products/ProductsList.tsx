import { useGetProductsQuery, useUpdateProductMutation } from "./Service.mjs";
import {
  Button,
  Chip,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@nextui-org/react";
import React from "react";
import { TableList } from "../../Components/Table/TableList";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetVendorsProductByIdQuery } from "../VendorProducts/Service.mjs";
import { useGetStoresProductByIDQuery } from "../Store/Service.mjs";
import { useNavigate } from "react-router-dom";
import { ChevronDownIcon } from "../../Components/Icons";
import { infoData } from "../../configData";

function isBarcodePrintedFlag(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function resolveProductImageUrl(url?: unknown): string {
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  const base = String(infoData.baseApi || "").replace(/\/$/, "");
  return `${base}/${trimmed.replace(/^\//, "")}`;
}

function collectProductImageUrls(row: any): string[] {
  const product = row?.product ?? row;
  const seen = new Set<string>();
  const urls: string[] = [];

  const push = (raw: unknown) => {
    const value =
      typeof raw === "string"
        ? raw
        : (raw as any)?.imgUrl || (raw as any)?.url || (raw as any)?.photo;
    const resolved = resolveProductImageUrl(value);
    if (resolved && !seen.has(resolved)) {
      seen.add(resolved);
      urls.push(resolved);
    }
  };

  push(product?.photo ?? row?.photo);

  const galleries = [
    product?.productphotos,
    product?.productPhotos,
    row?.productphotos,
    product?.subImages,
    row?.subImages,
  ];
  galleries.forEach((gallery) => {
    if (Array.isArray(gallery)) {
      gallery.forEach(push);
      return;
    }
    if (typeof gallery === "string" && gallery.trim()) {
      try {
        const parsed = JSON.parse(gallery);
        if (Array.isArray(parsed)) parsed.forEach(push);
      } catch {
        push(gallery);
      }
    }
  });

  return urls;
}

function stopTableCapture(e: React.SyntheticEvent) {
  e.stopPropagation();
}

function ProductImageThumb({
  urls,
  name,
  onView,
}: {
  urls: string[];
  name?: string;
  onView: () => void;
}) {
  if (!urls.length) {
    return (
      <div className="w-[52px] h-[52px] rounded-lg bg-default-100 border border-dashed border-default-300 flex items-center justify-center text-[10px] leading-tight text-default-400 text-center px-1">
        No image
      </div>
    );
  }

  return (
    <button
      type="button"
      className="relative group w-[52px] h-[52px] rounded-lg overflow-hidden border border-default-200 hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      title="View product image"
      onClick={(e) => {
        stopTableCapture(e);
        onView();
      }}
      onPointerDown={stopTableCapture}
      onMouseDown={stopTableCapture}
    >
      <img
        src={urls[0]}
        alt={name || "Product"}
        className="w-full h-full object-cover"
      />
      <span className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
        <span className="opacity-0 group-hover:opacity-100 text-[10px] font-medium text-white">
          View
        </span>
      </span>
      {urls.length > 1 ? (
        <span className="absolute bottom-0.5 right-0.5 bg-black/70 text-white text-[9px] px-1 rounded">
          {urls.length}
        </span>
      ) : null}
    </button>
  );
}

function resolveProductRow(
  item: any,
  barcodeOverrides: Record<number, boolean> = {}
) {
  const product = item?.product ?? item;
  const productId = Number(product?.id ?? item?.productId ?? item?.id ?? 0);
  const stock = Number(item?.unitSize ?? product?.unitSize ?? 0);
  const createdAt = product?.createdAt ?? item?.createdAt ?? null;
  const barcodePrinted =
    productId && Object.prototype.hasOwnProperty.call(barcodeOverrides, productId)
      ? barcodeOverrides[productId]
      : isBarcodePrintedFlag(product?.barcodePrinted ?? item?.barcodePrinted);
  const barcodePrintedAt =
    product?.barcodePrintedAt ?? item?.barcodePrintedAt ?? null;
  return {
    ...item,
    product,
    productId,
    productSku: product?.productSku ?? item?.productSku ?? "",
    unitSize: Number.isFinite(stock) ? stock : 0,
    createdAt,
    barcodePrinted,
    barcodePrintedAt,
  };
}

function ProductSkuEditor({
  productId,
  initialSku,
  onSaved,
}: {
  productId: number;
  initialSku: string;
  onSaved: () => void;
}) {
  const fallbackSku = initialSku?.trim() || `SKU-${productId}`;
  const [editing, setEditing] = React.useState(!initialSku?.trim());
  const [value, setValue] = React.useState(fallbackSku);
  const [updateProduct, { isLoading }] = useUpdateProductMutation();
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const next = initialSku?.trim() || `SKU-${productId}`;
    setValue(next);
    setEditing(!initialSku?.trim());
  }, [initialSku, productId]);

  React.useEffect(() => {
    if (editing) {
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [editing, productId]);

  const stopTableCapture = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const save = async () => {
    const trimmed = value.trim();
    if (!trimmed) {
      alert("Product code is required");
      return;
    }
    try {
      const result = await updateProduct({
        id: productId,
        productSku: trimmed,
      }).unwrap();
      if (!isApiMutationSuccess(result)) {
        alert(mutationErrorMessage(result, "Could not save product code"));
        return;
      }
      setEditing(false);
      onSaved();
    } catch (err: any) {
      alert(err?.data?.message || err?.data?.msg || "Could not save product code");
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        className="text-sm font-mono text-primary hover:underline text-left"
        onClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        title="Click to edit product code"
      >
        {initialSku?.trim() || `SKU-${productId}`}
      </button>
    );
  }

  return (
    <div
      className="flex gap-1 items-center min-w-[160px]"
      onClick={stopTableCapture}
      onKeyDown={stopTableCapture}
      onKeyUp={stopTableCapture}
      onPointerDown={stopTableCapture}
      onMouseDown={stopTableCapture}
    >
      <Input
        ref={inputRef}
        size="sm"
        value={value}
        placeholder="Product code"
        onValueChange={setValue}
        onClick={stopTableCapture}
        onKeyDown={(e) => {
          stopTableCapture(e);
          if (e.key === "Enter") {
            e.preventDefault();
            save();
          }
        }}
        onKeyUp={stopTableCapture}
        className="max-w-[140px]"
        aria-label="Product code"
      />
      <Button
        size="sm"
        color="primary"
        variant="flat"
        isLoading={isLoading}
        onPress={save}
        onClick={stopTableCapture}
      >
        Save
      </Button>
    </div>
  );
}

const STOCK_FILTER_OPTIONS = [
  { name: "All stock", id: "all" },
  { name: "In stock", id: "in_stock" },
  { name: "Out of stock", id: "out_of_stock" },
  { name: "Low stock (≤5)", id: "low_stock" },
];

const PRODUCT_CODE_FILTER_OPTIONS = [
  { name: "All codes", id: "all" },
  { name: "Has product code", id: "has_code" },
  { name: "Missing product code", id: "missing_code" },
];

const BARCODE_PRINTED_FILTER_OPTIONS = [
  { name: "All barcodes", id: "all" },
  { name: "Printed", id: "printed" },
  { name: "Not printed", id: "not_printed" },
];

function isApiMutationSuccess(result: any) {
  let payload = result;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return true;
    }
  }
  const flag = payload?.success ?? payload?.data?.success;
  if (flag === false || flag === 0 || flag === "0" || flag === "false") {
    return false;
  }
  return true;
}

function mutationErrorMessage(result: any, fallback: string) {
  return (
    result?.message ||
    result?.msg ||
    result?.data?.message ||
    result?.data?.msg ||
    fallback
  );
}

function resolveDisplayProductCode(row: { productSku?: string; productId?: number | string }) {
  const sku = String(row.productSku ?? "").trim();
  if (sku) return sku;
  if (row.productId != null) return `SKU-${row.productId}`;
  return "";
}

const ProductsList = () => {
  const vendorId = getCookie("vendorId");
  const storeId = getCookie("storeId");
  const { data, refetch } = useGetProductsQuery(undefined, {
    skip: !!vendorId || !!storeId,
    refetchOnMountOrArgChange: true,
  });

  const navigate = useNavigate();
  const [selectedKeys, setSelectedKeys] = React.useState<any>(new Set([]));
  const [stockFilter, setStockFilter] = React.useState<any>(new Set(["all"]));
  const [productCodeFilter, setProductCodeFilter] = React.useState("");
  const [productCodeTypeFilter, setProductCodeTypeFilter] = React.useState<any>(
    new Set(["all"])
  );
  const [barcodePrintedFilter, setBarcodePrintedFilter] = React.useState<any>(
    new Set(["all"])
  );
  const [updateProduct] = useUpdateProductMutation();
  const [barcodeStatusById, setBarcodeStatusById] = React.useState<
    Record<number, boolean>
  >({});
  const [imageViewer, setImageViewer] = React.useState<{
    name: string;
    urls: string[];
    index: number;
  } | null>(null);

  const {
    data: vendorProducts,
    refetch: vendorRefetch,
  } = useGetVendorsProductByIdQuery(Number(vendorId), {
    skip: !vendorId,
    refetchOnMountOrArgChange: true,
  });
  const {
    data: storeProducts,
    refetch: storeProductsRefetch,
  } = useGetStoresProductByIDQuery(Number(storeId), {
    skip: !storeId,
    refetchOnMountOrArgChange: true,
  });
  const currentRole = getCookie("role");

  const refreshLists = React.useCallback(() => {
    refetch();
    vendorRefetch();
    storeProductsRefetch();
  }, [refetch, vendorRefetch, storeProductsRefetch]);

  const defaultCloumns = [
    "productId",
    "name",
    "actions",
    "total",
    "sortDesc",
    "photo",
    "productSku",
    "barcodePrinted",
    "status",
    "createdType",
  ];
  const byuserProduct = [
    "productId",
    "total",
    "unitSize",
    "product",
    "photo",
    "productSku",
    "barcodePrinted",
    "actions",
    "status",
  ];
  const byuserCloumn = [
    { name: "Product ID", id: "productId", sortable: true },
    { name: "Price", id: "total", sortable: true },
    { name: "Unit Size", id: "unitSize", sortable: true },
    { name: "Products", id: "product", sortable: true },
    { name: "Image", id: "photo", sortable: false },
    { name: "Product Code", id: "productSku", sortable: true },
    { name: "Barcode", id: "barcodePrinted", sortable: true },
    { name: "Status", id: "status", sortable: false },
    { name: "Action", id: "actions", sortable: false },
  ];
  const columns = [
    { name: "Product ID", id: "productId", sortable: true },
    { name: "name", id: "name", sortable: true },
    { name: "total", id: "total", sortable: true },
    { name: "sortDesc", id: "sortDesc", sortable: true },
    { name: "Image", id: "photo", sortable: false },
    { name: "Product Code", id: "productSku", sortable: true },
    { name: "Barcode", id: "barcodePrinted", sortable: true },
    { name: "Status", id: "status" },
    { name: "Created", id: "createdType" },
    ...(currentRole !== "1" ? [{ name: "Actions", id: "actions" }] : []),
  ];

  const rawTableItems = React.useMemo(() => {
    if (currentRole === "0") return data?.data || [];
    if (currentRole === "2") return vendorProducts?.data || [];
    return storeProducts?.data || [];
  }, [currentRole, data, vendorProducts, storeProducts]);

  const normalizedItems = React.useMemo(
    () => rawTableItems.map((item: any) => resolveProductRow(item, barcodeStatusById)),
    [rawTableItems, barcodeStatusById]
  );

  const tableItems = React.useMemo(() => {
    let items = normalizedItems;

    const codeTypeFilters = Array.from(productCodeTypeFilter);
    if (!codeTypeFilters.includes("all") && codeTypeFilters.length > 0) {
      items = items.filter((row) => {
        const hasCode = Boolean(String(row.productSku ?? "").trim());
        if (codeTypeFilters.includes("has_code") && hasCode) return true;
        if (codeTypeFilters.includes("missing_code") && !hasCode) return true;
        return false;
      });
    }

    const codeQuery = productCodeFilter.trim().toLowerCase();
    if (codeQuery) {
      items = items.filter((row) => {
        const displayCode = resolveDisplayProductCode(row).toLowerCase();
        const productId = String(row.productId ?? "");
        return displayCode.includes(codeQuery) || productId.includes(codeQuery);
      });
    }

    const stockFilters = Array.from(stockFilter);
    if (!stockFilters.includes("all") && stockFilters.length > 0) {
      items = items.filter((row) => {
        const stock = row.unitSize;
        if (stockFilters.includes("in_stock") && stock > 0) return true;
        if (stockFilters.includes("out_of_stock") && stock <= 0) return true;
        if (stockFilters.includes("low_stock") && stock > 0 && stock <= 5) return true;
        return false;
      });
    }

    const barcodeFilters = Array.from(barcodePrintedFilter);
    if (!barcodeFilters.includes("all") && barcodeFilters.length > 0) {
      items = items.filter((row) => {
        if (barcodeFilters.includes("printed") && row.barcodePrinted) return true;
        if (barcodeFilters.includes("not_printed") && !row.barcodePrinted) return true;
        return false;
      });
    }

    return [...items].sort((a, b) => Number(b.productId || 0) - Number(a.productId || 0));
  }, [normalizedItems, stockFilter, productCodeFilter, productCodeTypeFilter, barcodePrintedFilter]);

  const setBarcodePrintedStatus = React.useCallback(
    async (productId: number, printed: boolean) => {
      const markSuccess = () => {
        setBarcodeStatusById((prev) => ({ ...prev, [productId]: printed }));
      };
      const isSuccessfulResponse = (payload: any) => {
        if (!payload) return false;
        if (payload.status === 200 || payload.originalStatus === 200) return true;
        if (payload.status === "PARSING_ERROR") return true;
        return isApiMutationSuccess(payload.data ?? payload);
      };

      try {
        const result = await updateProduct({
          id: productId,
          barcodePrinted: printed ? 1 : 0,
        });
        if ("error" in result && result.error) {
          if (!isSuccessfulResponse(result.error)) {
            alert(
              mutationErrorMessage(
                result.error,
                "Could not update barcode status"
              )
            );
            return;
          }
        }
        markSuccess();
        refreshLists();
      } catch (err: any) {
        if (!isSuccessfulResponse(err)) {
          alert(
            err?.data?.message ||
              err?.data?.msg ||
              "Could not update barcode status"
          );
          return;
        }
        markSuccess();
        refreshLists();
      }
    },
    [updateProduct, refreshLists]
  );

  const openImageViewer = React.useCallback((row: any) => {
    const urls = collectProductImageUrls(row);
    if (!urls.length) {
      alert("No product image available");
      return;
    }
    setImageViewer({
      name: row.product?.name ?? row.name ?? "Product image",
      urls,
      index: 0,
    });
  }, []);

  React.useEffect(() => {
    if (!imageViewer) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        setImageViewer((prev) =>
          prev && prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev
        );
      }
      if (event.key === "ArrowRight") {
        setImageViewer((prev) =>
          prev && prev.index < prev.urls.length - 1
            ? { ...prev, index: prev.index + 1 }
            : prev
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [imageViewer]);

  const renderCell = React.useCallback(
    (data: any, columnKey: string) => {
      const row = resolveProductRow(data, barcodeStatusById);
      switch (columnKey) {
        case "productId":
        case "id":
          return <span className="font-medium tabular-nums">{row.productId || "—"}</span>;
        case "product":
          return <p>{row.product?.name ?? row.name}</p>;
        case "productSku":
          if (!row.productId) return <span className="text-default-400">—</span>;
          return (
            <ProductSkuEditor
              productId={Number(row.productId)}
              initialSku={row.productSku}
              onSaved={refreshLists}
            />
          );
        case "unitSize":
          return (
            <Chip
              size="sm"
              variant="flat"
              color={row.unitSize <= 0 ? "danger" : row.unitSize <= 5 ? "warning" : "success"}
            >
              {row.unitSize}
            </Chip>
          );
        case "barcodePrinted": {
          const printedAt = row.barcodePrintedAt
            ? new Date(row.barcodePrintedAt).toLocaleString()
            : "";
          return (
            <Chip
              size="sm"
              variant="flat"
              color={row.barcodePrinted ? "success" : "warning"}
              title={
                row.barcodePrinted
                  ? printedAt
                    ? `Printed ${printedAt}`
                    : "Barcode printed"
                  : "Barcode not printed"
              }
            >
              {row.barcodePrinted ? "Printed" : "Not printed"}
            </Chip>
          );
        }
        case "actions":
          return (
            <div className="relative flex justify-end items-center gap-2">
              <Dropdown>
                <DropdownTrigger>
                  <Button size="sm" variant="flat">
                    Action
                  </Button>
                </DropdownTrigger>
                <DropdownMenu aria-label="Product actions">
                  <DropdownItem
                    key="view-image"
                    onClick={() => openImageViewer(row)}
                  >
                    View image
                  </DropdownItem>
                  <DropdownItem
                    key="view"
                    onClick={() => navigate(`/AddProducts/${row.productId}`)}
                  >
                    View
                  </DropdownItem>
                  <DropdownItem
                    key="edit"
                    onClick={() => navigate(`/AddProducts/${row.productId}`)}
                  >
                    Edit
                  </DropdownItem>
                  <DropdownItem
                    key="barcode"
                    onClick={() =>
                      setBarcodePrintedStatus(Number(row.productId), !row.barcodePrinted)
                    }
                  >
                    {row.barcodePrinted ? "Mark as not printed" : "Mark as printed"}
                  </DropdownItem>
                </DropdownMenu>
              </Dropdown>
            </div>
          );
        case "photo":
          return (
            <div
              className="relative flex justify-center items-center gap-2"
              onClick={stopTableCapture}
              onPointerDown={stopTableCapture}
              onMouseDown={stopTableCapture}
            >
              <ProductImageThumb
                urls={collectProductImageUrls(row)}
                name={row.product?.name ?? row.name}
                onView={() => openImageViewer(row)}
              />
            </div>
          );
        case "status":
          return (
            <Chip
              className="capitalize"
              color={row.product?.status === "1" || row.status === "1" ? "success" : "danger"}
              size="lg"
              variant="flat"
            >
              {row.product?.status === "1" || row.status === "1" ? "Active" : "In Active"}
            </Chip>
          );
        default:
          return row.product?.[columnKey] ?? row[columnKey];
      }
    },
    [navigate, refreshLists, barcodeStatusById, setBarcodePrintedStatus, openImageViewer]
  );

  const stockFilterLabel = React.useMemo(() => {
    const selected = Array.from(stockFilter);
    if (selected.includes("all") || selected.length === 0) return "Stock";
    if (selected.length === 1) {
      return STOCK_FILTER_OPTIONS.find((o) => o.id === selected[0])?.name ?? "Stock";
    }
    return `${selected.length} stock filters`;
  }, [stockFilter]);

  const productCodeFilterLabel = React.useMemo(() => {
    const selected = Array.from(productCodeTypeFilter);
    if (selected.includes("all") || selected.length === 0) return "Product code";
    if (selected.length === 1) {
      return (
        PRODUCT_CODE_FILTER_OPTIONS.find((o) => o.id === selected[0])?.name ?? "Product code"
      );
    }
    return `${selected.length} code filters`;
  }, [productCodeTypeFilter]);

  const barcodePrintedFilterLabel = React.useMemo(() => {
    const selected = Array.from(barcodePrintedFilter);
    if (selected.includes("all") || selected.length === 0) return "Barcode";
    if (selected.length === 1) {
      return (
        BARCODE_PRINTED_FILTER_OPTIONS.find((o) => o.id === selected[0])?.name ??
        "Barcode"
      );
    }
    return `${selected.length} barcode filters`;
  }, [barcodePrintedFilter]);

  const hasActiveFilters =
    productCodeFilter.trim().length > 0 ||
    !Array.from(productCodeTypeFilter).includes("all") ||
    !Array.from(stockFilter).includes("all") ||
    !Array.from(barcodePrintedFilter).includes("all");

  const clearFilters = () => {
    setProductCodeFilter("");
    setProductCodeTypeFilter(new Set(["all"]));
    setStockFilter(new Set(["all"]));
    setBarcodePrintedFilter(new Set(["all"]));
  };

  return (
    <div className="max-w-7xl mx-auto px-3 md:px-4 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 my-4 pb-4 border-b border-default-200">
        <div>
          <p className="text-xs text-default-500 mb-0.5">Store / Products</p>
          <h2 className="text-2xl font-bold text-foreground">Products</h2>
          <p className="text-sm text-default-500 mt-0.5">
            Manage catalog, codes, stock, and barcode print status
          </p>
          <p className="text-sm font-medium text-foreground mt-1">
            Total products: {normalizedItems.length}
            {hasActiveFilters ? ` · Showing ${tableItems.length}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            color="default"
            variant="flat"
            onPress={() => navigate("/ScanBarcode")}
            size="md"
          >
            Scan code
          </Button>
          <Button
            color="primary"
            onPress={() => navigate("/AddProducts")}
            size="md"
          >
            Add product
          </Button>
        </div>
      </header>

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-3">
        <Input
          size="md"
          className="max-w-sm"
          label="Product code"
          labelPlacement="outside"
          placeholder="Search by code or product ID…"
          value={productCodeFilter}
          onValueChange={setProductCodeFilter}
          isClearable
          onClear={() => setProductCodeFilter("")}
        />
        <div className="flex flex-wrap gap-2 sm:justify-end">
          {hasActiveFilters ? (
            <Button size="md" variant="light" onPress={clearFilters}>
              Clear filters
            </Button>
          ) : null}
          <Dropdown>
            <DropdownTrigger>
              <Button
                size="md"
                variant="flat"
                endContent={<ChevronDownIcon className="text-small" />}
              >
                {productCodeFilterLabel}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Product code filter"
              closeOnSelect={false}
              selectedKeys={productCodeTypeFilter}
              selectionMode="multiple"
              onSelectionChange={setProductCodeTypeFilter}
            >
              {PRODUCT_CODE_FILTER_OPTIONS.map((option) => (
                <DropdownItem key={option.id}>{option.name}</DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
          <Dropdown>
            <DropdownTrigger>
              <Button
                size="md"
                variant="flat"
                endContent={<ChevronDownIcon className="text-small" />}
              >
                {stockFilterLabel}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Stock filter"
              closeOnSelect={false}
              selectedKeys={stockFilter}
              selectionMode="multiple"
              onSelectionChange={setStockFilter}
            >
              {STOCK_FILTER_OPTIONS.map((option) => (
                <DropdownItem key={option.id}>{option.name}</DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
          <Dropdown>
            <DropdownTrigger>
              <Button
                size="md"
                variant="flat"
                endContent={<ChevronDownIcon className="text-small" />}
              >
                {barcodePrintedFilterLabel}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Barcode printed filter"
              closeOnSelect={false}
              selectedKeys={barcodePrintedFilter}
              selectionMode="multiple"
              onSelectionChange={setBarcodePrintedFilter}
            >
              {BARCODE_PRINTED_FILTER_OPTIONS.map((option) => (
                <DropdownItem key={option.id}>{option.name}</DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        </div>
      </div>

      {rawTableItems.length > 0 ? (
        tableItems.length > 0 ? (
        <div className="rounded-xl border border-default-200 bg-content1 shadow-sm p-2 md:p-3">
        <TableList
          defaultCloumns={currentRole !== "1" ? byuserProduct : defaultCloumns}
          renderCell={renderCell}
          columns={currentRole !== "1" ? byuserCloumn : columns}
          tableItems={tableItems}
          isStatusFilter={true}
          selectionMode="multiple"
          selectedKeys={selectedKeys}
          onSelectionChange={setSelectedKeys}
          defaultSortDescriptor={{ column: "productId", direction: "descending" }}
        />
        </div>
        ) : (
        <div className="rounded-xl border border-dashed border-default-300 bg-content1 p-10 text-center">
          <p className="text-default-500 mb-3">No products match your filters</p>
          <Button color="primary" variant="flat" onPress={clearFilters}>
            Clear filters
          </Button>
        </div>
        )
      ) : (
        <div className="rounded-xl border border-dashed border-default-300 bg-content1 p-10 text-center">
          <p className="text-default-500 mb-3">No products yet</p>
          <Button color="primary" onPress={() => navigate("/AddProducts")}>
            Add your first product
          </Button>
        </div>
      )}

      <Modal
        isOpen={Boolean(imageViewer)}
        onOpenChange={(open) => {
          if (!open) setImageViewer(null);
        }}
        size="3xl"
        placement="center"
        scrollBehavior="inside"
      >
        <ModalContent>
          {(onClose) => {
            const currentUrl = imageViewer?.urls[imageViewer.index] ?? "";
            const hasGallery = (imageViewer?.urls.length ?? 0) > 1;
            return (
              <>
                <ModalHeader className="flex flex-col gap-0">
                  <span>{imageViewer?.name || "Product image"}</span>
                  {hasGallery ? (
                    <span className="text-sm font-normal text-default-500">
                      {imageViewer!.index + 1} of {imageViewer!.urls.length}
                    </span>
                  ) : null}
                </ModalHeader>
                <ModalBody>
                  {currentUrl ? (
                    <div className="flex flex-col items-center gap-3">
                      <img
                        src={currentUrl}
                        alt={imageViewer?.name || "Product"}
                        className="max-h-[65vh] w-auto max-w-full object-contain rounded-lg bg-default-50"
                      />
                      {hasGallery ? (
                        <div className="flex flex-wrap justify-center gap-2">
                          {imageViewer!.urls.map((url, index) => (
                            <button
                              key={`${url}-${index}`}
                              type="button"
                              className={`rounded-md overflow-hidden border-2 ${
                                index === imageViewer!.index
                                  ? "border-primary"
                                  : "border-transparent hover:border-default-300"
                              }`}
                              onClick={() =>
                                setImageViewer((prev) =>
                                  prev ? { ...prev, index } : prev
                                )
                              }
                            >
                              <img
                                src={url}
                                alt={`Image ${index + 1}`}
                                className="w-14 h-14 object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-default-500 text-center py-8">
                      No product image available
                    </p>
                  )}
                </ModalBody>
                <ModalFooter>
                  {hasGallery ? (
                    <>
                      <Button
                        variant="flat"
                        isDisabled={imageViewer!.index <= 0}
                        onPress={() =>
                          setImageViewer((prev) =>
                            prev && prev.index > 0
                              ? { ...prev, index: prev.index - 1 }
                              : prev
                          )
                        }
                      >
                        Previous
                      </Button>
                      <Button
                        variant="flat"
                        isDisabled={
                          imageViewer!.index >= imageViewer!.urls.length - 1
                        }
                        onPress={() =>
                          setImageViewer((prev) =>
                            prev && prev.index < prev.urls.length - 1
                              ? { ...prev, index: prev.index + 1 }
                              : prev
                          )
                        }
                      >
                        Next
                      </Button>
                    </>
                  ) : null}
                  <Button color="primary" onPress={onClose}>
                    Close
                  </Button>
                </ModalFooter>
              </>
            );
          }}
        </ModalContent>
      </Modal>
    </div>
  );
};

export default ProductsList;
