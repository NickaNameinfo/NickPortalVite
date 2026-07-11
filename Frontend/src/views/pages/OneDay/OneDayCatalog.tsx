import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button, Card, CardBody, Spinner } from "@nextui-org/react";
import { useGetStoresByIdQuery, useGetOneDayProductsQuery } from "../Store/Service.mjs";
import {
  isOneDayTrialOnlyProduct,
  resolveOneDayTrialPrice,
} from "../../../utils/productOneDay.mjs";

const OneDayCatalog = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const storeId = Number(id);
  const { data: storeData } = useGetStoresByIdQuery(storeId, { skip: !storeId });
  const { data, isLoading } = useGetOneDayProductsQuery(storeId, { skip: !storeId });
  const products = data?.data || [];

  return (
    <div className="p-4 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">One-Day Delivery</h1>
          <p className="text-gray-600">{storeData?.data?.storename} — delivered today by store</p>
        </div>
        <Button variant="flat" onPress={() => navigate(`/Store/StoreDetails/${id}`)}>Back to store</Button>
      </div>
      {isLoading ? (
        <div className="flex justify-center p-12"><Spinner /></div>
      ) : products.length === 0 ? (
        <p className="text-gray-500">No one-day products available from this store.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {products.map((p: any) => {
            const trialOnly = isOneDayTrialOnlyProduct(p);
            const displayPrice = trialOnly
              ? resolveOneDayTrialPrice(p)
              : (p.displayPrice ?? p.oneDayPrice ?? p.price);
            return (
            <Card key={p.id} isPressable onPress={() => navigate(`/OneDay/Checkout/${storeId}/${p.id}`)}>
              <CardBody>
                {p.photo && <img src={p.photo} alt={p.name} className="w-full h-40 object-cover rounded mb-2" />}
                <h3 className="font-semibold">{p.name}</h3>
                {trialOnly ? (
                  <>
                    <p className="text-amber-700 text-xs font-semibold">Trial only</p>
                    <p className="text-primary font-bold">
                      ₹{displayPrice.toLocaleString("en-IN")} trial + delivery
                    </p>
                  </>
                ) : (
                  <p className="text-primary font-bold">₹{displayPrice}</p>
                )}
                <p className="text-xs text-emerald-700 mt-1">Same / next day delivery</p>
              </CardBody>
            </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default OneDayCatalog;
