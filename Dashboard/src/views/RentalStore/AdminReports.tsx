import React from "react";
import {
  Card, CardBody, Select, SelectItem, Spinner, Button, Table,
  TableHeader, TableColumn, TableBody, TableRow, TableCell, Tabs, Tab,
} from "@nextui-org/react";
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { useNavigate, useParams } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetRentalAdminReportsQuery } from "./Service.mjs";
import { infoData } from "../../configData";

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

const RentalAdminReports = () => {
  const role = getCookie("role");
  const navigate = useNavigate();
  const { tab } = useParams();
  const activeTab = tab === "revenue" ? "revenue" : "bookings";
  const [period, setPeriod] = React.useState("month");
  const [exporting, setExporting] = React.useState(false);
  const { data, isLoading } = useGetRentalAdminReportsQuery({ period }, { skip: role !== "0" });
  const report = data?.data;

  if (role !== "0") return <p className="p-4">Admin access required</p>;

  const storeChart = (report?.bookingsByStore || []).map((s: any) => ({
    name: s.storeName,
    bookings: s.count,
    revenue: s.revenue,
    advance: s.advance,
  }));

  const bookingsByDate = (report?.bookingsByDate || []).map((r: any) => ({
    label: r.date,
    bookings: r.count,
  }));

  const revenueByDate = (report?.revenueByDate || []).map((r: any) => ({
    label: r.date,
    revenue: r.revenue,
  }));

  const handleCsv = async () => {
    setExporting(true);
    try {
      await downloadCsv(
        `/rental/reports/admin/export?period=${period}&format=csv`,
        `rental-all-stores-${activeTab}-${period}.csv`
      );
    } catch {
      alert("CSV export failed");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="p-4">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-bold">Rental Store — All Stores</h1>
          <p className="text-sm text-gray-500">Admin cross-store booking &amp; revenue reports</p>
        </div>
        <div className="flex gap-2 items-end">
          <Select label="Period" className="max-w-xs" selectedKeys={[period]} onSelectionChange={(k) => setPeriod(String([...k][0]))}>
            <SelectItem key="day">Last 24 hours</SelectItem>
            <SelectItem key="week">Last 7 days</SelectItem>
            <SelectItem key="month">Last 30 days</SelectItem>
            <SelectItem key="year">Last year</SelectItem>
          </Select>
          <Button variant="flat" onPress={handleCsv} isLoading={exporting}>Export CSV</Button>
        </div>
      </div>

      <Tabs
        selectedKey={activeTab}
        onSelectionChange={(k) => navigate(`/Rental/AdminReports/${k}`)}
        className="mb-4"
      >
        <Tab key="bookings" title="Bookings" />
        <Tab key="revenue" title="Revenue" />
      </Tabs>

      {isLoading ? <Spinner /> : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <Card><CardBody><p className="text-sm text-gray-500">Total bookings</p><p className="text-3xl font-bold">{report?.totalBookings ?? 0}</p></CardBody></Card>
            <Card><CardBody><p className="text-sm text-gray-500">Total revenue</p><p className="text-3xl font-bold">₹{report?.totalRevenue ?? 0}</p></CardBody></Card>
            <Card><CardBody><p className="text-sm text-gray-500">Advance collected</p><p className="text-3xl font-bold">₹{report?.totalAdvance ?? 0}</p></CardBody></Card>
          </div>

          {activeTab === "bookings" ? (
            <Card className="mb-4">
              <CardBody>
                {bookingsByDate.length ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={bookingsByDate}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" angle={-35} textAnchor="end" height={70} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="bookings" fill="#006FEE" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-sm text-gray-500">No data</p>}
              </CardBody>
            </Card>
          ) : (
            <Card className="mb-4">
              <CardBody>
                {revenueByDate.length ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={revenueByDate}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" angle={-35} textAnchor="end" height={70} />
                      <YAxis />
                      <Tooltip formatter={(v: number) => [`₹${v}`, "Revenue"]} />
                      <Line type="monotone" dataKey="revenue" stroke="#17C964" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <p className="text-sm text-gray-500">No data</p>}
              </CardBody>
            </Card>
          )}

          <Card>
            <CardBody>
              <Table aria-label="Stores">
                <TableHeader>
                  <TableColumn>Store</TableColumn>
                  <TableColumn>Bookings</TableColumn>
                  <TableColumn>Revenue</TableColumn>
                  <TableColumn>Advance</TableColumn>
                </TableHeader>
                <TableBody>
                  {storeChart.map((s: any) => (
                    <TableRow key={s.name}>
                      <TableCell>{s.name}</TableCell>
                      <TableCell>{s.bookings}</TableCell>
                      <TableCell>₹{s.revenue}</TableCell>
                      <TableCell>₹{s.advance}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
};

export default RentalAdminReports;
