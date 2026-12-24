import React from "react";
import {
  Button,
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Chip,
  Image,
  Input,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
} from "@nextui-org/react";
import { useNavigate } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetOneDayProductsQuery } from "./Service.mjs";
import { useGetStoresProductByIDQuery } from "../Store/Service.mjs";
import { ChevronDownIcon } from "../../Components/Icons";

function isOneDayEnabled(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function isTrialOnlyRow(p: { oneDayTrialOnly?: unknown }) {
  return isOneDayEnabled(p?.oneDayTrialOnly);
}

function toProductRow(item: any) {
  const product = item?.product ?? item;
  const qty = Number(product.qty ?? product.unitSize ?? 0);
  return {
    id: product.id,
    name: product.name,
    photo: product.photo || "",
    productSku: product.productSku || "",
    price: product.price ?? product.total,
    oneDayPrice: product.oneDayPrice ?? null,
    oneDayTrialOnly: product.oneDayTrialOnly ?? false,
    oneDayTrialPrice: product.oneDayTrialPrice ?? null,
    qty: Number.isFinite(qty) ? qty : 0,
  };
}

const TRIAL_FILTERS = [
  { id: "all", name: "All products" },
  { id: "trial", name: "Trial only" },
  { id: "regular", name: "Regular one-day" },
];

const STOCK_FILTERS = [
  { id: "all", name: "All stock" },
  { id: "in_stock", name: "In stock" },
  { id: "out_of_stock", name: "Out of stock" },
  { id: "low_stock", name: "Low stock (≤5)" },
];

const PRICE_FILTERS = [
  { id: "all", name: "All prices" },
  { id: "custom", name: "Custom one-day price" },
  { id: "same", name: "Same as catalog price" },
];

function selectedFilterId(keys: any, fallback = "all") {
  const value = Array.from(keys || [])[0];
  return value ? String(value) : fallback;
}

function filterLabel(options: { id: string; name: string }[], selected: string, fallback: string) {
  if (!selected || selected === "all") return fallback;
  return options.find((o) => o.id === selected)?.name ?? fallback;
}

const OneDayProductsList = () => {
  const storeId = getCookie("storeId");
  const navigate = useNavigate();
  const { data, isLoading } = useGetOneDayProductsQuery(storeId, {
    skip: !storeId,
    refetchOnMountOrArgChange: true,
  });
  const { data: storeProductsData, isLoading: storeLoading } =
    useGetStoresProductByIDQuery(Number(storeId), {
      skip: !storeId,
      refetchOnMountOrArgChange: true,
    });

  const [search, setSearch] = React.useState("");
  const [trialFilter, setTrialFilter] = React.useState("all");
  const [stockFilter, setStockFilter] = React.useState("all");
  const [priceFilter, setPriceFilter] = React.useState("all");

  const products = React.useMemo(() => {
    const storeItems = storeProductsData?.data || [];
    const photoById = new Map<number, string>();
    storeItems.forEach((item: any) => {
      const product = item?.product ?? item;
      if (product?.id && product?.photo) {
        photoById.set(Number(product.id), product.photo);
      }
    });

    const fromApi = (data?.data || []).map((item: any) => {
      const row = toProductRow(item);
      if (!row.photo && photoById.has(Number(row.id))) {
        return { ...row, photo: photoById.get(Number(row.id)) };
      }
      return row;
    });
    const seen = new Set(fromApi.map((p) => p.id));

    const fromStore = storeItems
      .filter((item: any) =>
        isOneDayEnabled(item?.product?.isOneDayEnabled ?? item?.isOneDayEnabled)
      )
      .map(toProductRow)
      .filter((p) => p.id && !seen.has(p.id));

    return [...fromApi, ...fromStore];
  }, [data, storeProductsData]);

  const filteredProducts = React.useMemo(() => {
    let items = products;
    const query = search.trim().toLowerCase();
    if (query) {
      items = items.filter((p) => {
        const name = String(p.name || "").toLowerCase();
        const sku = String(p.productSku || "").toLowerCase();
        const id = String(p.id || "");
        return name.includes(query) || sku.includes(query) || id.includes(query);
      });
    }

    if (trialFilter === "trial") {
      items = items.filter((p) => isTrialOnlyRow(p));
    } else if (trialFilter === "regular") {
      items = items.filter((p) => !isTrialOnlyRow(p));
    }

    if (stockFilter === "in_stock") {
      items = items.filter((p) => p.qty > 0);
    } else if (stockFilter === "out_of_stock") {
      items = items.filter((p) => p.qty <= 0);
    } else if (stockFilter === "low_stock") {
      items = items.filter((p) => p.qty > 0 && p.qty <= 5);
    }

    if (priceFilter === "custom") {
      items = items.filter((p) => p.oneDayPrice != null && p.oneDayPrice !== "");
    } else if (priceFilter === "same") {
      items = items.filter((p) => p.oneDayPrice == null || p.oneDayPrice === "");
    }

    return items;
  }, [products, search, trialFilter, stockFilter, priceFilter]);

  const loading = isLoading || storeLoading;
  const hasActiveFilters =
    search.trim().length > 0 ||
    trialFilter !== "all" ||
    stockFilter !== "all" ||
    priceFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setTrialFilter("all");
    setStockFilter("all");
    setPriceFilter("all");
  };

  return (
    <div className="p-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-bold">One-Day Products</h1>
          <p className="text-sm text-default-500 mt-0.5">
            Total products: {products.length}
            {hasActiveFilters ? ` · Showing ${filteredProducts.length}` : ""}
          </p>
        </div>
        <Button color="primary" onPress={() => navigate("/ProductsList")}>
          Add product
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
        <Input
          size="md"
          className="max-w-sm"
          label="Search"
          labelPlacement="outside"
          placeholder="Search by name, code, or ID…"
          value={search}
          onValueChange={setSearch}
          isClearable
          onClear={() => setSearch("")}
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
                {filterLabel(TRIAL_FILTERS, trialFilter, "Trial")}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Trial filter"
              selectionMode="single"
              selectedKeys={new Set([trialFilter])}
              onSelectionChange={(keys) => setTrialFilter(selectedFilterId(keys, "all"))}
            >
              {TRIAL_FILTERS.map((option) => (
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
                {filterLabel(STOCK_FILTERS, stockFilter, "Stock")}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Stock filter"
              selectionMode="single"
              selectedKeys={new Set([stockFilter])}
              onSelectionChange={(keys) => setStockFilter(selectedFilterId(keys, "all"))}
            >
              {STOCK_FILTERS.map((option) => (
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
                {filterLabel(PRICE_FILTERS, priceFilter, "Price")}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Price filter"
              selectionMode="single"
              selectedKeys={new Set([priceFilter])}
              onSelectionChange={(keys) => setPriceFilter(selectedFilterId(keys, "all"))}
            >
              {PRICE_FILTERS.map((option) => (
                <DropdownItem key={option.id}>{option.name}</DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        </div>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-default-300 bg-content1 p-10 text-center">
          <p className="text-default-500 mb-3">No one-day products yet</p>
          <Button color="primary" onPress={() => navigate("/ProductsList")}>
            Enable on a product
          </Button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-default-300 bg-content1 p-10 text-center">
          <p className="text-default-500 mb-3">No products match your filters</p>
          <Button color="primary" variant="flat" onPress={clearFilters}>
            Clear filters
          </Button>
        </div>
      ) : (
        <Table aria-label="One-day products">
          <TableHeader>
            <TableColumn>ID</TableColumn>
            <TableColumn>Photo</TableColumn>
            <TableColumn>Name</TableColumn>
            <TableColumn>Price</TableColumn>
            <TableColumn>One-day price</TableColumn>
            <TableColumn>Trial</TableColumn>
            <TableColumn>Qty</TableColumn>
            <TableColumn>Actions</TableColumn>
          </TableHeader>
          <TableBody emptyContent="No one-day products. Enable on product form.">
            {filteredProducts.map((p: any) => (
              <TableRow key={p.id}>
                <TableCell>{p.id}</TableCell>
                <TableCell>
                  {p.photo ? (
                    <Image
                      src={p.photo}
                      alt={p.name}
                      width={50}
                      height={50}
                      className="rounded-md object-cover"
                    />
                  ) : (
                    <span className="text-default-400 text-sm">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <div>
                    <p className="m-0">{p.name}</p>
                    {p.productSku ? (
                      <p className="m-0 text-xs text-default-400 font-mono">{p.productSku}</p>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>₹{p.price}</TableCell>
                <TableCell>
                  {p.oneDayPrice != null && p.oneDayPrice !== "" ? (
                    `₹${p.oneDayPrice}`
                  ) : (
                    <Chip size="sm">Same as price</Chip>
                  )}
                </TableCell>
                <TableCell>
                  {isTrialOnlyRow(p) ? (
                    <Chip size="sm" color="warning" variant="flat">
                      Trial ₹{p.oneDayTrialPrice ?? 0}
                    </Chip>
                  ) : (
                    <span className="text-default-400 text-sm">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <Chip
                    size="sm"
                    variant="flat"
                    color={p.qty <= 0 ? "danger" : p.qty <= 5 ? "warning" : "success"}
                  >
                    {p.qty}
                  </Chip>
                </TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="flat"
                    onPress={() => navigate(`/AddProducts/${p.id}`)}
                  >
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
};

export default OneDayProductsList;
