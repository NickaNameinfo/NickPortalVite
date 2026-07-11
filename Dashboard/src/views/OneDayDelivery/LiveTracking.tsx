import React from "react";
import { Card, CardBody, Spinner, Chip } from "@nextui-org/react";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetLiveTrackingQuery } from "./Service.mjs";
import { formatAppTime } from "../../utils/dateTime.mjs";

const LiveTracking = () => {
  const storeId = getCookie("storeId");
  const { data, isLoading } = useGetLiveTrackingQuery(storeId, {
    skip: !storeId,
    pollingInterval: 15000,
  });

  if (!storeId) return <p className="p-4">Store ID required</p>;
  if (isLoading) return <div className="p-8 flex justify-center"><Spinner /></div>;

  const live = data?.data || {};
  const store = live.store || {};
  const employees = live.employees || [];
  const orders = live.activeOrders || [];

  const mapsUrl = (lat: number, lng: number) =>
    `https://www.google.com/maps?q=${lat},${lng}`;

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold mb-4">Live Tracking</h1>
      <p className="text-sm text-gray-600 mb-4">
        Store: {store.name || "—"}
        {store.latitude && store.longitude && (
          <a className="ml-2 text-primary underline" href={mapsUrl(Number(store.latitude), Number(store.longitude))} target="_blank" rel="noreferrer">View store on map</a>
        )}
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardBody>
            <h2 className="font-semibold mb-3">On-duty employees</h2>
            {employees.length === 0 ? <p className="text-gray-500">No riders on duty</p> : employees.map((e: any) => (
              <div key={e.id} className="border rounded p-3 mb-2">
                <p className="font-medium">{e.name} — {e.phone}</p>
                {e.lastLatitude && e.lastLongitude ? (
                  <a className="text-sm text-primary underline" href={mapsUrl(Number(e.lastLatitude), Number(e.lastLongitude))} target="_blank" rel="noreferrer">
                    Last location: {e.lastLatitude}, {e.lastLongitude}
                    {e.lastLocationAt && ` (${formatAppTime(e.lastLocationAt)})`}
                  </a>
                ) : (
                  <p className="text-sm text-gray-500">No GPS yet</p>
                )}
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <h2 className="font-semibold mb-3">Active deliveries</h2>
            {orders.length === 0 ? <p className="text-gray-500">No active orders</p> : orders.map((o: any) => (
              <div key={o.id} className="border rounded p-3 mb-2">
                <p>Order #{o.id} <Chip size="sm" className="ml-2">{o.oneDayStatus}</Chip></p>
                <p className="text-sm">Rider: {o.assignedEmployee?.name || "—"}</p>
                <p className="text-sm">Distance: {o.distanceKm} km • Charge: ₹{o.deliveryCharge}</p>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  );
};

export default LiveTracking;
