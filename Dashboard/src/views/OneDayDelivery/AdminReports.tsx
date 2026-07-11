import React from "react";
import {
  Card, CardBody, CardHeader, Select, SelectItem, Spinner, Button, Table,
  TableHeader, TableColumn, TableBody, TableRow, TableCell, Tabs, Tab, Chip,
} from "@nextui-org/react";
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { useNavigate, useParams } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetOneDayAdminReportsQuery } from "./Service.mjs";
import { infoData } from "../../configData";
import { formatAppDateTime } from "../../utils/dateTime.mjs";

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

const AdminOneDayReports = () => {
  const role = getCookie("role");
  const navigate = useNavigate();
  const { tab } = useParams();
  const activeTab = tab === "revenue" ? "revenue" : "orders";
  const [period, setPeriod] = React.useState("month");
  const [exporting, setExporting] = React.useState(false);
  const { data, isLoading } = useGetOneDayAdminReportsQuery({ period }, { skip: role !== "0" });
  const report = data?.data;

  if (role !== "0") return <p className="p-4">Admin access required</p>;

  const storeChart = (report?.ordersByStore || []).map((s: any) => ({
    name: s.storeName,
    orders: s.count,
    revenue: s.revenue,
    deliveryCharge: s.deliveryCharge,
  }));

  const ordersByDate = (report?.ordersByDate || []).map((r: any) => ({
    label: r.date,
    orders: r.count,
  }));

  const revenueByDate = (report?.revenueByDate || []).map((r: any) => ({
    label: r.date,
    revenue: r.revenue,
  }));

  const handleCsv = async () => {
    setExporting(true);
    try {
      await downloadCsv(
        `/one-day/reports/admin/export?period=${period}&format=csv`,
        `one-day-all-stores-${activeTab}-${period}.csv`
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
          <h1 className="text-2xl font-bold">One-Day Delivery — All Stores</h1>
          <p className="text-sm text-gray-500">Admin cross-store order &amp; revenue reports</p>
        </div>
        <div className="flex gap-2 items-end">
          <Select
            label="Period"
            className="max-w-xs"
            selectedKeys={[period]}
            onSelectionChange={(k) => setPeriod(String([...k][0]))}
          >
            <SelectItem key="day">Last 24 hours</SelectItem>
            <SelectItem key="week">Last 7 days</SelectItem>
            <SelectItem key="month">Last 30 days</SelectItem>
            <SelectItem key="year">Last year</SelectItem>
          </Select>
          <Button color="primary" onPress={handleCsv} isLoading={exporting}>
            Export CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardBody>
            <p className="text-sm text-gray-500">Total orders</p>
            <p className="text-3xl font-bold">{report?.totalOrders ?? 0}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-sm text-gray-500">Total revenue</p>
            <p className="text-3xl font-bold">₹{report?.totalRevenue ?? 0}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-sm text-gray-500">Delivery charges</p>
            <p className="text-3xl font-bold">₹{report?.totalDeliveryCharge ?? 0}</p>
          </CardBody>
        </Card>
      </div>

      <Tabs
        selectedKey={activeTab}
        onSelectionChange={(key) => navigate(`/OneDay/AdminReports/${key}`)}
        aria-label="Admin one-day report tabs"
        className="mb-4"
      >
        <Tab key="orders" title="Order Reports" />
        <Tab key="revenue" title="Revenue Reports" />
      </Tabs>

      {isLoading ? (
        <Spinner />
      ) : activeTab === "orders" ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader><p className="font-semibold">Orders by store</p></CardHeader>
              <CardBody>
                {storeChart.length ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={storeChart}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" angle={-25} textAnchor="end" height={80} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="orders" name="Orders" fill="#006FEE" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-gray-500 text-sm">No order data</p>
                )}
              </CardBody>
            </Card>
            <Card>
              <CardHeader><p className="font-semibold">Orders over time (all stores)</p></CardHeader>
              <CardBody>
                {ordersByDate.length ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={ordersByDate}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" angle={-35} textAnchor="end" height={70} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="orders" name="Orders" fill="#7828C8" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-gray-500 text-sm">No daily order data</p>
                )}
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader><p className="font-semibold">Orders by store</p></CardHeader>
            <CardBody>
              <Table aria-label="Orders by store">
                <TableHeader>
                  <TableColumn>Store</TableColumn>
                  <TableColumn>Orders</TableColumn>
                  <TableColumn>Share</TableColumn>
                </TableHeader>
                <TableBody emptyContent="No data">
                  {(report?.ordersByStore || []).map((s: any) => (
                    <TableRow key={s.storeId}>
                      <TableCell>{s.storeName}</TableCell>
                      <TableCell>{s.count}</TableCell>
                      <TableCell>
                        {report?.totalOrders
                          ? `${Math.round((s.count / report.totalOrders) * 100)}%`
                          : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardBody>
          </Card>

          {(report?.orders || []).length > 0 && (
            <Card>
              <CardHeader><p className="font-semibold">Recent orders (all stores)</p></CardHeader>
              <CardBody>
                <Table aria-label="All store orders">
                  <TableHeader>
                    <TableColumn>Order ID</TableColumn>
                    <TableColumn>Store</TableColumn>
                    <TableColumn>Status</TableColumn>
                    <TableColumn>Total</TableColumn>
                    <TableColumn>Date</TableColumn>
                  </TableHeader>
                  <TableBody>
                    {(report?.orders || []).map((o: any) => (
                      <TableRow key={o.id}>
                        <TableCell>#{o.id}</TableCell>
                        <TableCell>{o.storeName || o.storeId}</TableCell>
                        <TableCell>
                          <Chip size="sm" variant="flat">{o.oneDayStatus || "—"}</Chip>
                        </TableCell>
                        <TableCell>₹{o.grandtotal ?? 0}</TableCell>
                        <TableCell>
                          {formatAppDateTime(o.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardBody>
            </Card>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader><p className="font-semibold">Revenue by store</p></CardHeader>
              <CardBody>
                {storeChart.length ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={storeChart}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" angle={-25} textAnchor="end" height={80} />
                      <YAxis />
                      <Tooltip formatter={(v: number) => [`₹${v}`, "Revenue"]} />
                      <Legend />
                      <Bar dataKey="revenue" name="Revenue (₹)" fill="#17C964" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-gray-500 text-sm">No revenue data</p>
                )}
              </CardBody>
            </Card>
            <Card>
              <CardHeader><p className="font-semibold">Revenue trend (all stores)</p></CardHeader>
              <CardBody>
                {revenueByDate.length ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={revenueByDate}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" angle={-35} textAnchor="end" height={70} />
                      <YAxis />
                      <Tooltip formatter={(v: number) => [`₹${v}`, "Revenue"]} />
                      <Line type="monotone" dataKey="revenue" stroke="#17C964" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-gray-500 text-sm">No daily revenue data</p>
                )}
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader><p className="font-semibold">Revenue by store</p></CardHeader>
            <CardBody>
              <Table aria-label="Revenue by store">
                <TableHeader>
                  <TableColumn>Store</TableColumn>
                  <TableColumn>Revenue</TableColumn>
                  <TableColumn>Delivery charges</TableColumn>
                  <TableColumn>Orders</TableColumn>
                </TableHeader>
                <TableBody emptyContent="No data">
                  {(report?.ordersByStore || []).map((s: any) => (
                    <TableRow key={s.storeId}>
                      <TableCell>{s.storeName}</TableCell>
                      <TableCell>₹{s.revenue}</TableCell>
                      <TableCell>₹{s.deliveryCharge}</TableCell>
                      <TableCell>{s.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
};

export default AdminOneDayReports;
