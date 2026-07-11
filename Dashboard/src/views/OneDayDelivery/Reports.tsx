import React from "react";
import {
  Card, CardBody, CardHeader, Select, SelectItem, Spinner, Button,
} from "@nextui-org/react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetOneDayReportsQuery } from "./Service.mjs";
import { infoData } from "../../configData";

const STATUS_COLORS = ["#006FEE", "#17C964", "#F5A524", "#F31260", "#7828C8", "#9353D3", "#71717A"];

async function downloadCsv(url: string, filename: string) {
  const token = getCookie("token") || getCookie("XSRF-token");
  const res = await fetch(`${infoData.baseApi}${url}`, {
    headers: token ? { Authorization: `Bearer ${token}`, "XSRF-token": token } : {},
    credentials: "include",
  });
  if (!res.ok) throw new Error("Export failed");
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function exportExcel(report: any, filename: string) {
  const XLSX = await import("xlsx");
  const summary = [
    ["Metric", "Value"],
    ["Total orders", report?.totalOrders ?? 0],
    ["Revenue", report?.totalRevenue ?? 0],
    ["Delivery charges", report?.totalDeliveryCharge ?? 0],
  ];
  const ordersSheet = [
    ["Order ID", "Status", "Grand Total", "Delivery Charge", "Distance Km", "Employee", "Created At"],
    ...(report?.orders || []).map((o: any) => [
      o.id, o.oneDayStatus, o.grandtotal, o.deliveryCharge, o.distanceKm, o.employeeName,
      o.createdAt ? new Date(o.createdAt).toLocaleString() : "",
    ]),
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), "Summary");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ordersSheet), "Orders");
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

const OneDayReports = () => {
  const storeId = getCookie("storeId");
  const [period, setPeriod] = React.useState("month");
  const [exporting, setExporting] = React.useState(false);
  const { data, isLoading } = useGetOneDayReportsQuery({ storeId, period }, { skip: !storeId });
  const report = data?.data;

  const ordersChart = (report?.ordersByDate || []).map((r: any) => ({
    label: r.date,
    orders: r.count,
  }));
  const revenueChart = (report?.revenueByDate || []).map((r: any) => ({
    label: r.date,
    revenue: r.revenue,
  }));
  const statusChart = report?.ordersByStatus || [];
  const employeeChart = (report?.ordersByEmployee || []).map((r: any) => ({
    name: r.name,
    deliveries: r.count,
  }));

  const handleCsv = async () => {
    if (!storeId) return;
    setExporting(true);
    try {
      await downloadCsv(`/one-day/reports/${storeId}/export?period=${period}&format=csv`, `one-day-store-${period}.csv`);
    } catch {
      alert("CSV export failed");
    } finally {
      setExporting(false);
    }
  };

  const handleExcel = async () => {
    if (!report) return;
    try {
      await exportExcel(report, `one-day-store-${storeId}-${period}`);
    } catch {
      alert("Excel export failed");
    }
  };

  const role = getCookie("role");
  if (!storeId) {
    if (role === "0") {
      return (
        <div className="p-4">
          <p className="mb-2">Select a store or view cross-store reports.</p>
          <Button color="primary" onPress={() => window.location.assign("/OneDay/AdminReports/orders")}>
            Open all-stores reports
          </Button>
        </div>
      );
    }
    return <p className="p-4">Store ID required</p>;
  }

  return (
    <div className="p-4">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h1 className="text-2xl font-bold">One-Day Reports</h1>
        <div className="flex flex-wrap gap-2 items-end">
          <Select label="Period" className="max-w-xs" selectedKeys={[period]} onSelectionChange={(k) => setPeriod(String([...k][0]))}>
            <SelectItem key="day">Last 24 hours</SelectItem>
            <SelectItem key="week">Last 7 days</SelectItem>
            <SelectItem key="month">Last 30 days</SelectItem>
            <SelectItem key="year">Last year</SelectItem>
          </Select>
          <Button variant="flat" onPress={handleCsv} isLoading={exporting}>Export CSV</Button>
          <Button color="primary" variant="flat" onPress={handleExcel} isDisabled={!report}>Export Excel</Button>
        </div>
      </div>

      {isLoading ? <Spinner /> : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <Card><CardBody><p className="text-sm text-gray-500">Total orders</p><p className="text-3xl font-bold">{report?.totalOrders ?? 0}</p></CardBody></Card>
            <Card><CardBody><p className="text-sm text-gray-500">Revenue</p><p className="text-3xl font-bold">₹{report?.totalRevenue ?? 0}</p></CardBody></Card>
            <Card><CardBody><p className="text-sm text-gray-500">Delivery charges</p><p className="text-3xl font-bold">₹{report?.totalDeliveryCharge ?? 0}</p></CardBody></Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
            <Card>
              <CardHeader><p className="font-semibold">Orders by date</p></CardHeader>
              <CardBody>
                {ordersChart.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={ordersChart}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" angle={-35} textAnchor="end" height={70} interval="preserveStartEnd" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="orders" name="Orders" fill="#006FEE" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-sm text-gray-500">No data</p>}
              </CardBody>
            </Card>

            <Card>
              <CardHeader><p className="font-semibold">Revenue trend</p></CardHeader>
              <CardBody>
                {revenueChart.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={revenueChart}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" angle={-35} textAnchor="end" height={70} />
                      <YAxis />
                      <Tooltip formatter={(v: number) => [`₹${v}`, "Revenue"]} />
                      <Legend />
                      <Line type="monotone" dataKey="revenue" name="Revenue (₹)" stroke="#17C964" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <p className="text-sm text-gray-500">No data</p>}
              </CardBody>
            </Card>

            <Card>
              <CardHeader><p className="font-semibold">Orders by status</p></CardHeader>
              <CardBody>
                {statusChart.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie data={statusChart} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={90} label={(e) => e.status}>
                        {statusChart.map((_: any, i: number) => (
                          <Cell key={i} fill={STATUS_COLORS[i % STATUS_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <p className="text-sm text-gray-500">No data</p>}
              </CardBody>
            </Card>

            <Card>
              <CardHeader><p className="font-semibold">Employee performance</p></CardHeader>
              <CardBody>
                {employeeChart.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={employeeChart} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" allowDecimals={false} />
                      <YAxis type="category" dataKey="name" width={100} />
                      <Tooltip />
                      <Bar dataKey="deliveries" name="Deliveries" fill="#7828C8" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-sm text-gray-500">No employee data</p>}
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};

export default OneDayReports;
