import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button, Input, Spinner } from "@nextui-org/react";
import StoreHeaderCard from "../../../Components/Card/StoreHeaderCard";
import { SearchIcon } from "../../../Components/Icons";
import { useGetRentalCatalogQuery } from "../Store/Service.mjs";
import { NoProductsFound } from "../NoItems/NoProductsFound";
import { RentalStoreInfoBar } from "./components/RentalStoreInfoBar";
import { RentalItemCard } from "./components/RentalItemCard";
import "../../../Components/style.scss";

const searchInputClassNames = {
  label: "bg-[#ffffff3b] text-black/90",
  input: [
    "bg-[#ffffff3b] min-h-[50px]",
    "text-black/90",
    "placeholder:text-black-100/30",
  ],
  inputWrapper: [
    "bg-[#ffffff3b] min-h-[50px]",
    "backdrop-blur-xl",
    "border-0",
    "shadow-none",
  ],
};

const RentalCatalog = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const storeId = Number(id);
  const { data, isLoading } = useGetRentalCatalogQuery(storeId, { skip: !storeId });
  const [searchQuery, setSearchQuery] = React.useState("");

  const items = data?.data || [];
  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item: any) =>
        String(item.name || "").toLowerCase().includes(q) ||
        String(item.description || "").toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  const searchActive = Boolean(searchQuery.trim());

  return (
    <div>
      <StoreHeaderCard />
      <RentalStoreInfoBar
        storeId={storeId}
        itemCount={items.length}
        filteredCount={filtered.length}
        searchActive={searchActive}
        title="Rent items"
        actions={
          <>
            <Button
              size="sm"
              color="secondary"
              variant="flat"
              onPress={() => navigate("/Rentals")}
            >
              My rentals
            </Button>
            <Button
              size="sm"
              variant="flat"
              onPress={() => navigate(`/Store/StoreDetails/${id}`)}
            >
              Back to store
            </Button>
          </>
        }
        search={
          <Input
            isClearable
            className="w-full min-h-[50px]"
            placeholder="Search rental items..."
            startContent={<SearchIcon className="text-default-400" />}
            value={searchQuery}
            onClear={() => setSearchQuery("")}
            onValueChange={setSearchQuery}
            size="sm"
            variant="bordered"
            classNames={searchInputClassNames}
          />
        }
      />

      {isLoading ? (
        <div className="flex justify-center p-12">
          <Spinner color="secondary" />
        </div>
      ) : items.length === 0 ? (
        <div className="Storecard rounded-2xl p-8 text-center">
          <p className="text-slate-600 m-0 mb-4">No rental items available from this store yet.</p>
          <Button
            color="secondary"
            variant="flat"
            onPress={() => navigate(`/Store/StoreDetails/${id}`)}
          >
            Browse store products
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <NoProductsFound />
      ) : (
        <div className="grid xm:grid-cols-1 mm:grid-cols-1 ml:grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2">
          {filtered.map((item: any) => (
            <RentalItemCard
              key={`${item.source}-${item.itemId}`}
              item={item}
              onPress={() =>
                navigate(`/Rental/Book/${storeId}/${item.source}/${item.itemId}`)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default RentalCatalog;
