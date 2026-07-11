import React from "react";
import {
  Card, CardBody, CardHeader, Select, SelectItem, Spinner, Button,
} from "@nextui-org/react";
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetRentalReportsQuery } from "./Service.mjs";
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

const RentalReports = () => {
  const storeId = getCookie("storeId");
  const [period, setPeriod] = React.useState("month");
  const [exporting, setExporting] = React.useState(false);
  const { data, isLoading } = useGetRentalReportsQuery({ storeId, period }, { skip: !storeId });
  const report = data?.data;

  const bookingsChart = (report?.bookingsByDate || []).map((r: any) => ({
    label: r.date,
    bookings: r.count,
  }));
  const revenueChart = (report?.revenueByDate || []).map((r: any) => ({
    label: r.date,
    revenue: r.revenue,
  }));
  const statusChart = report?.bookingsByStatus || [];

  const handleCsv = async () => {
    if (!storeId) return;
    setExporting(true);
    try {
      await downloadCsv(`/rental/reports/${storeId}/export?period=${period}&format=csv`, `rental-store-${period}.csv`);
    } catch {
      alert("CSV export failed");
    } finally {
      setExporting(false);
    }
  };

  const role = getCookie("role");
  if (!storeId) {
    if (role === "0") {
      return (
        <div className="p-4">
          <p className="mb-2">Select a store or view cross-store rental reports.</p>
          <Button color="primary" onPress={() => window.location.assign("/Rental/AdminReports/bookings")}>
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
        <h1 className="text-2xl font-bold">Rental Reports</h1>
        <div className="flex flex-wrap gap-2 items-end">
          <Select label="Period" className="max-w-xs" selectedKeys={[period]} onSelectionChange={(k) => setPeriod(String([...k][0]))}>
            <SelectItem key="day">Last 24 hours</SelectItem>
            <SelectItem key="week">Last 7 days</SelectItem>
            <SelectItem key="month">Last 30 days</SelectItem>
            <SelectItem key="year">Last year</SelectItem>
          </Select>
          <Button variant="flat" onPress={handleCsv} isLoading={exporting}>Export CSV</Button>
        </div>
      </div>

      {isLoading ? <Spinner /> : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <Card><CardBody><p className="text-sm text-gray-500">Total bookings</p><p className="text-3xl font-bold">{report?.totalBookings ?? 0}</p></CardBody></Card>
            <Card><CardBody><p className="text-sm text-gray-500">Total revenue</p><p className="text-3xl font-bold">₹{report?.totalRevenue ?? 0}</p></CardBody></Card>
            <Card><CardBody><p className="text-sm text-gray-500">Advance collected</p><p className="text-3xl font-bold">₹{report?.totalAdvance ?? 0}</p></CardBody></Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
            <Card>
              <CardHeader><p className="font-semibold">Bookings by date</p></CardHeader>
              <CardBody>
                {bookingsChart.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={bookingsChart}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" angle={-35} textAnchor="end" height={70} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="bookings" name="Bookings" fill="#006FEE" radius={[6, 6, 0, 0]} />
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
                      <Line type="monotone" dataKey="revenue" stroke="#17C964" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <p className="text-sm text-gray-500">No data</p>}
              </CardBody>
            </Card>

            <Card>
              <CardHeader><p className="font-semibold">Bookings by status</p></CardHeader>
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
          </div>
        </>
      )}
    </div>
  );
};

export default RentalReports;
