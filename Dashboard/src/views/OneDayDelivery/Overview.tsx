import React from "react";
import {
  Card,
  CardBody,
  Chip,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@nextui-org/react";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import {
  useGetOneDayOverviewQuery,
  useGetOneDayProductsQuery,
} from "./Service.mjs";

function isTruthy(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

const OneDayOverview = () => {
  const storeId = getCookie("storeId");
  const { data, isLoading } = useGetOneDayOverviewQuery(storeId, { skip: !storeId, pollingInterval: 30000 });
  const { data: productsData, isLoading: productsLoading } =
    useGetOneDayProductsQuery(storeId, {
      skip: !storeId,
      pollingInterval: 30000,
    });

  if (!storeId) return <p className="p-4">Store ID required</p>;
  if (isLoading || productsLoading) return <div className="p-8 flex justify-center"><Spinner /></div>;

  const d = data?.data || {};
  const trialProducts = (productsData?.data || [])
    .map((item: any) => item?.product ?? item)
    .filter((product: any) => isTruthy(product?.oneDayTrialOnly));
  const paidTrialProducts = trialProducts.filter(
    (product: any) => Number(product?.oneDayTrialPrice) > 0
  );
  const deliveryOnlyTrialProducts =
    trialProducts.length - paidTrialProducts.length;
  const cards = [
    { label: "Today's orders", value: d.todayOrders ?? 0 },
    { label: "Pending assignment", value: d.pendingAssignment ?? 0 },
    { label: "Active riders", value: d.activeRiders ?? 0 },
    { label: "Today's revenue", value: `₹${d.todayRevenue ?? 0}` },
  ];

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold mb-4">One-Day Delivery Overview</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardBody>
              <p className="text-sm text-gray-500">{c.label}</p>
              <p className="text-2xl font-bold">{c.value}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      <section className="mt-6">
        <div className="mb-3">
          <h2 className="text-xl font-bold">Trial Products Overview</h2>
          <p className="text-sm text-gray-500">
            Trial-only products are shown separately from regular one-day products.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <Card>
            <CardBody>
              <p className="text-sm text-gray-500">Trial-only products</p>
              <p className="text-2xl font-bold">{trialProducts.length}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-sm text-gray-500">With trial price</p>
              <p className="text-2xl font-bold">{paidTrialProducts.length}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-sm text-gray-500">Delivery charge only</p>
              <p className="text-2xl font-bold">{deliveryOnlyTrialProducts}</p>
            </CardBody>
          </Card>
        </div>

        <Table aria-label="Trial-only one-day products">
          <TableHeader>
            <TableColumn>PRODUCT</TableColumn>
            <TableColumn>TRIAL PRICE</TableColumn>
            <TableColumn>CUSTOMER PAYS</TableColumn>
            <TableColumn>MAX QTY</TableColumn>
          </TableHeader>
          <TableBody emptyContent="No trial-only products configured.">
            {trialProducts.map((product: any) => {
              const trialPrice = Number(product?.oneDayTrialPrice) || 0;
              return (
                <TableRow key={product.id}>
                  <TableCell>{product.name || `Product ${product.id}`}</TableCell>
                  <TableCell>
                    {trialPrice > 0 ? `₹${trialPrice}` : <Chip size="sm">Free trial</Chip>}
                  </TableCell>
                  <TableCell>
                    {trialPrice > 0
                      ? `₹${trialPrice} + delivery charge`
                      : "Delivery charge only"}
                  </TableCell>
                  <TableCell>{product.oneDayMaxQty || "Not set"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>
    </div>
  );
};

export default OneDayOverview;
