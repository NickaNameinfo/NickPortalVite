import React from "react";
import { Button, Card, CardBody, Chip, Spinner } from "@nextui-org/react";
import { useNavigate } from "react-router-dom";
import { createBaseQuery } from "../../../utils/baseQuery.mjs";
import { useOneDayNotifications } from "../../../hooks/useOneDayNotifications";

const employeeFetch = async (path: string, options: any = {}) => {
  const token = localStorage.getItem("employeeToken");
  const baseQuery = createBaseQuery();
  return baseQuery(
    {
      url: path,
      method: options.method || "GET",
      body: options.body,
      headers: { Authorization: `Bearer ${token}` },
    },
    {} as any,
    {} as any
  );
};

const EmployeeOrders = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const employee = JSON.parse(localStorage.getItem("employeeData") || "{}");

  useOneDayNotifications({
    employeeId: employee?.id ? Number(employee.id) : null,
    enabled: !!localStorage.getItem("employeeToken"),
  });

  const load = React.useCallback(async () => {
    if (!localStorage.getItem("employeeToken")) {
      navigate("/employee/login");
      return;
    }
    setLoading(true);
    const res: any = await employeeFetch("/one-day/employee/orders");
    if (res.error) {
      navigate("/employee/login");
      return;
    }
    setOrders(res.data?.data || []);
    setLoading(false);
  }, [navigate]);

  React.useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const updateStatus = async (orderId: number, status: string) => {
    await employeeFetch(`/one-day/orders/${orderId}/status`, { method: "PATCH", body: { status } });
    load();
  };

  const pingLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      await employeeFetch("/one-day/employee/location", {
        method: "POST",
        body: { latitude: pos.coords.latitude, longitude: pos.coords.longitude },
      });
    });
  };

  React.useEffect(() => {
    pingLocation();
    const t = setInterval(pingLocation, 30000);
    return () => clearInterval(t);
  }, []);

  if (loading) return <div className="p-8 flex justify-center"><Spinner /></div>;

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h1 className="text-xl font-bold">Hi, {employee.name}</h1>
          <p className="text-sm text-gray-500">Today's assigned orders</p>
        </div>
        <Button size="sm" variant="light" onPress={() => {
          localStorage.removeItem("employeeToken");
          localStorage.removeItem("employeeData");
          navigate("/employee/login");
        }}>Logout</Button>
      </div>
      {orders.length === 0 ? <p>No active orders</p> : orders.map((o) => {
        let addr: any = {};
        try { addr = JSON.parse(o.deliveryAddress || "{}"); } catch { addr = {}; }
        const navUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr.shipping || addr.city || "")}`;
        const grandTotal = Number(o.grandtotal ?? 0);
        const deliveryCharge = Number(o.deliveryCharge ?? 0);
        return (
          <Card key={o.id} className="mb-3">
            <CardBody className="gap-2">
              <div className="flex justify-between">
                <span className="font-semibold">Order #{o.id}</span>
                <Chip size="sm">{o.oneDayStatus}</Chip>
              </div>
              <p className="text-sm">{addr.fullname} — {addr.phone}</p>
              <p className="text-sm text-gray-600">{addr.shipping}</p>
              <p className="text-sm font-medium">Collect: ₹{grandTotal.toLocaleString("en-IN")} (incl. ₹{deliveryCharge.toLocaleString("en-IN")} delivery)</p>
              <div className="flex flex-wrap gap-2 mt-2">
                <Button size="sm" as="a" href={`tel:${addr.phone}`}>Call</Button>
                <Button size="sm" as="a" href={navUrl} target="_blank">Navigate</Button>
                {o.oneDayStatus === "assigned" && <Button size="sm" color="primary" onPress={() => updateStatus(o.id, "picked_up")}>Picked up</Button>}
                {o.oneDayStatus === "picked_up" && <Button size="sm" color="primary" onPress={() => updateStatus(o.id, "out_for_delivery")}>Out for delivery</Button>}
                {o.oneDayStatus === "out_for_delivery" && <Button size="sm" color="success" onPress={() => navigate(`/employee/orders/${o.id}`)}>Deliver</Button>}
              </div>
            </CardBody>
          </Card>
        );
      })}
    </div>
  );
};

export default EmployeeOrders;
