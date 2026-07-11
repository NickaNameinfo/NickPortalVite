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
} from "@nextui-org/react";
import { useNavigate } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetOneDayProductsQuery } from "./Service.mjs";
import { useGetStoresProductByIDQuery } from "../Store/Service.mjs";

function isOneDayEnabled(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function isTrialOnlyRow(p: { oneDayTrialOnly?: unknown }) {
  return isOneDayEnabled(p?.oneDayTrialOnly);
}

function toProductRow(item: any) {
  const product = item?.product ?? item;
  return {
    id: product.id,
    name: product.name,
    photo: product.photo || "",
    price: product.price ?? product.total,
    oneDayPrice: product.oneDayPrice ?? null,
    oneDayTrialOnly: product.oneDayTrialOnly ?? false,
    oneDayTrialPrice: product.oneDayTrialPrice ?? null,
    qty: product.qty,
  };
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

  const loading = isLoading || storeLoading;

  return (
    <div className="p-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">One-Day Products</h1>
        <Button color="primary" onPress={() => navigate("/ProductsList")}>
          Add product
        </Button>
      </div>
      {loading ? (
        <p>Loading...</p>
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
            {products.map((p: any) => (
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
                <TableCell>{p.name}</TableCell>
                <TableCell>₹{p.price}</TableCell>
                <TableCell>
                  {p.oneDayPrice != null ? (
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
                <TableCell>{p.qty}</TableCell>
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
