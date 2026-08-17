import { useGetProductsQuery, useUpdateProductMutation } from "./Service.mjs";
import {
  Button,
  Chip,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Image,
  Input,
} from "@nextui-org/react";
import React from "react";
import { TableList } from "../../Components/Table/TableList";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetVendorsProductByIdQuery } from "../VendorProducts/Service.mjs";
import { useGetStoresProductByIDQuery } from "../Store/Service.mjs";
import { useNavigate } from "react-router-dom";
import { ChevronDownIcon } from "../../Components/Icons";

function resolveProductRow(item: any) {
  const product = item?.product ?? item;
  const productId = product?.id ?? item?.productId ?? item?.id;
  const stock = Number(item?.unitSize ?? product?.unitSize ?? 0);
  const createdAt = product?.createdAt ?? item?.createdAt ?? null;
  return {
    ...item,
    product,
    productId,
    productSku: product?.productSku ?? item?.productSku ?? "",
    unitSize: Number.isFinite(stock) ? stock : 0,
    createdAt,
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
      if (!result?.success) {
        alert(result?.message || result?.msg || "Could not save product code");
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
    "id",
    "name",
    "actions",
    "total",
    "sortDesc",
    "photo",
    "productSku",
    "status",
    "createdType",
  ];
  const byuserProduct = [
    "total",
    "unitSize",
    "product",
    "photo",
    "productSku",
    "actions",
    "status",
  ];
  const byuserCloumn = [
    { name: "Price", id: "total", sortable: true },
    { name: "Unit Size", id: "unitSize", sortable: true },
    { name: "Products", id: "product", sortable: true },
    { name: "Image", id: "photo", sortable: false },
    { name: "Product Code", id: "productSku", sortable: true },
    { name: "Status", id: "status", sortable: false },
    { name: "Action", id: "actions", sortable: false },
  ];
  const columns = [
    { name: "S.No", id: "id", sortable: true },
    { name: "name", id: "name", sortable: true },
    { name: "total", id: "total", sortable: true },
    { name: "sortDesc", id: "sortDesc", sortable: true },
    { name: "image", id: "photo", sortable: true },
    { name: "Product Code", id: "productSku", sortable: true },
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
    () => rawTableItems.map(resolveProductRow),
    [rawTableItems]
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

    return items.sort(
      (a, b) =>
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }, [normalizedItems, stockFilter, productCodeFilter, productCodeTypeFilter]);

  const renderCell = React.useCallback(
    (data: any, columnKey: string) => {
      const row = resolveProductRow(data);
      switch (columnKey) {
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
        case "actions":
          return (
            <div className="relative flex justify-end items-center gap-2">
              <Dropdown>
                <DropdownTrigger>
                  <Button size="sm" variant="flat">
                    Action
                  </Button>
                </DropdownTrigger>
                <DropdownMenu>
                  <DropdownItem
                    onClick={() => navigate(`/AddProducts/${row.productId}`)}
                  >
                    View
                  </DropdownItem>
                  <DropdownItem
                    onClick={() => navigate(`/AddProducts/${row.productId}`)}
                  >
                    Edit
                  </DropdownItem>
                </DropdownMenu>
              </Dropdown>
            </div>
          );
        case "photo":
          return (
            <div className="relative flex justify-center items-center gap-2">
              <Image src={row.product?.photo ?? row.photo} width={50} height={50} />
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
    [navigate, refreshLists]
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

  const hasActiveFilters =
    productCodeFilter.trim().length > 0 ||
    !Array.from(productCodeTypeFilter).includes("all") ||
    !Array.from(stockFilter).includes("all");

  const clearFilters = () => {
    setProductCodeFilter("");
    setProductCodeTypeFilter(new Set(["all"]));
    setStockFilter(new Set(["all"]));
  };

  return (
    <div className="max-w-7xl mx-auto px-3 md:px-4 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 my-4 pb-4 border-b border-default-200">
        <div>
          <p className="text-xs text-default-500 mb-0.5">Store / Products</p>
          <h2 className="text-2xl font-bold text-foreground">Products</h2>
          <p className="text-sm text-default-500 mt-0.5">
            Manage catalog, codes, and stock availability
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
          defaultSortDescriptor={{ column: "createdAt", direction: "descending" }}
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
    </div>
  );
};

export default ProductsList;
