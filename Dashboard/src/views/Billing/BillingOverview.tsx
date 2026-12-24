import React from "react";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Chip,
  DatePicker,
  Select,
  SelectItem,
  Spinner,
} from "@nextui-org/react";
import { CalendarDate, getLocalTimeZone, today } from "@internationalized/date";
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
import { useNavigate } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetBillsQuery } from "./Service.mjs";
import { useGetStoresProductByIDQuery } from "../Store/Service.mjs";
import {
  formatBillProductCode,
  parseBillProducts,
  resolveBillListPricing,
} from "../../utils/billingProductHelpers";
import {
  BILL_EXPORT_HEADERS,
  billExportRow,
  resolveBillPayment,
} from "../../utils/billingPaymentHelpers";

type Period = "today" | "week" | "month" | "last30" | "year" | "all" | "custom";

const PERIOD_OPTIONS: { id: Period; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "last30", label: "Last 30 days" },
  { id: "year", label: "This year" },
  { id: "all", label: "All time" },
  { id: "custom", label: "Custom range" },
];

const PAYMENT_COLORS: Record<string, string> = {
  Cash: "#17C964",
  Online: "#006FEE",
};

const TYPE_COLORS: Record<string, string> = {
  Invoice: "#006FEE",
  DC: "#7828C8",
  Quotation: "#F5A524",
};

const PIE_COLORS = ["#006FEE", "#7828C8", "#F5A524", "#17C964", "#F31260", "#9353D3"];

function formatMoney(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function truncateLabel(value: string, max = 16) {
  const text = String(value || "").trim().replace(/\s+/g, " ");
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function calendarDateToStart(date: CalendarDate) {
  return startOfDay(new Date(date.year, date.month - 1, date.day));
}

function calendarDateToEnd(date: CalendarDate) {
  const next = new Date(date.year, date.month - 1, date.day);
  next.setHours(23, 59, 59, 999);
  return next;
}

function shouldBucketByMonth(period: Period, start: Date | null, end: Date | null) {
  if (period === "year" || period === "all") return true;
  if (period === "custom" && start && end) {
    return (end.getTime() - start.getTime()) / 86400000 > 60;
  }
  return false;
}

function resolvePeriodRange(
  period: Period,
  customStart: CalendarDate | null = null,
  customEnd: CalendarDate | null = null
): { start: Date | null; end: Date | null } {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (period === "all") return { start: null, end: null };
  if (period === "custom") {
    return {
      start: customStart ? calendarDateToStart(customStart) : null,
      end: customEnd ? calendarDateToEnd(customEnd) : null,
    };
  }
  if (period === "today") return { start: startOfDay(now), end };

  if (period === "week") {
    const start = startOfDay(now);
    start.setDate(start.getDate() - start.getDay());
    return { start, end };
  }
  if (period === "month") {
    const start = startOfDay(now);
    start.setDate(1);
    return { start, end };
  }
  if (period === "last30") {
    const start = startOfDay(now);
    start.setDate(start.getDate() - 29);
    return { start, end };
  }

  const start = startOfDay(now);
  start.setMonth(0, 1);
  return { start, end };
}

function formatAxisDate(value: string, useMonth: boolean) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  if (useMonth) {
    return date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  }
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function bucketKey(date: Date, useMonth: boolean) {
  if (useMonth) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
  }
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

const BillingOverview = () => {
  const navigate = useNavigate();
  const storeId = getCookie("storeId");
  const [period, setPeriod] = React.useState<Period>("month");
  const [customStart, setCustomStart] = React.useState<CalendarDate | null>(null);
  const [customEnd, setCustomEnd] = React.useState<CalendarDate | null>(null);

  const { data, isLoading, isFetching } = useGetBillsQuery(Number(storeId), {
    skip: !storeId,
    refetchOnMountOrArgChange: true,
  });
  const { data: storeProducts } = useGetStoresProductByIDQuery(Number(storeId), {
    skip: !storeId,
    refetchOnMountOrArgChange: true,
  });
  const productCodeCatalog = React.useMemo(
    () =>
      (storeProducts?.data || []).map((item: any) => ({
        id: item?.product?.id ?? item?.productId ?? item?.id,
        productSku: item?.product?.productSku ?? item?.productSku,
        name: item?.product?.name ?? item?.name,
      })),
    [storeProducts]
  );

  const bills = React.useMemo(() => {
    return (data?.data || []).map((bill: any) => ({
      ...bill,
      ...resolveBillListPricing(bill),
    }));
  }, [data]);

  const dateRange = React.useMemo(
    () => resolvePeriodRange(period, customStart, customEnd),
    [period, customStart, customEnd]
  );
  const useMonthBuckets = shouldBucketByMonth(period, dateRange.start, dateRange.end);

  const filteredBills = React.useMemo(() => {
    const { start, end } = dateRange;
    return bills.filter((bill: any) => {
      if (!bill.createdAt) return !start && !end;
      const created = new Date(bill.createdAt);
      if (start && created < start) return false;
      if (end && created > end) return false;
      return true;
    });
  }, [bills, dateRange]);

  const summary = React.useMemo(() => {
    return filteredBills.reduce(
      (acc: any, bill: any) => {
        const type = String(bill.invoiceType || "Invoice");
        acc.count += 1;
        acc.sales += Number(bill.total) || 0;
        acc.discount += Number(bill.discount) || 0;
        acc.tax += Number(bill.tax) || 0;
        acc.subtotal += Number(bill.subtotal) || 0;
        acc.byType[type] = (acc.byType[type] || 0) + 1;
        acc.salesByType[type] = (acc.salesByType[type] || 0) + (Number(bill.total) || 0);
        return acc;
      },
      {
        count: 0,
        sales: 0,
        discount: 0,
        tax: 0,
        subtotal: 0,
        byType: {} as Record<string, number>,
        salesByType: {} as Record<string, number>,
      }
    );
  }, [filteredBills]);

  const paymentSummary = React.useMemo(() => {
    return filteredBills.reduce(
      (acc, bill: any) => {
        const payment = resolveBillPayment(bill);
        acc.cash += payment.cash;
        acc.online += payment.online;
        acc.cashBills += payment.cash > 0 ? 1 : 0;
        acc.onlineBills += payment.online > 0 ? 1 : 0;
        acc.splitBills += payment.method === "Cash+Online" ? 1 : 0;
        return acc;
      },
      { cash: 0, online: 0, cashBills: 0, onlineBills: 0, splitBills: 0 }
    );
  }, [filteredBills]);

  const paymentChart = React.useMemo(
    () =>
      [
        { name: "Cash", value: Math.round(paymentSummary.cash * 100) / 100 },
        { name: "Online", value: Math.round(paymentSummary.online * 100) / 100 },
      ].filter((row) => row.value > 0),
    [paymentSummary]
  );

  const trendData = React.useMemo(() => {
    const buckets = new Map<
      string,
      { label: string; bills: number; sales: number; discount: number; cash: number; online: number }
    >();

    filteredBills.forEach((bill: any) => {
      const created = bill.createdAt ? new Date(bill.createdAt) : new Date();
      const key = bucketKey(created, useMonthBuckets);
      const payment = resolveBillPayment(bill);
      const current = buckets.get(key) || {
        label: key,
        bills: 0,
        sales: 0,
        discount: 0,
        cash: 0,
        online: 0,
      };
      current.bills += 1;
      current.sales += Number(bill.total) || 0;
      current.discount += Number(bill.discount) || 0;
      current.cash += payment.cash;
      current.online += payment.online;
      buckets.set(key, current);
    });

    return Array.from(buckets.values())
      .sort((a, b) => a.label.localeCompare(b.label))
      .map((row) => ({
        ...row,
        sales: Math.round(row.sales * 100) / 100,
        discount: Math.round(row.discount * 100) / 100,
        cash: Math.round(row.cash * 100) / 100,
        online: Math.round(row.online * 100) / 100,
        axis: formatAxisDate(row.label, useMonthBuckets),
      }));
  }, [filteredBills, useMonthBuckets]);

  const typeChart = React.useMemo(() => {
    return Object.entries(summary.byType).map(([name, value]) => ({
      name,
      value,
      sales: Math.round((summary.salesByType[name] || 0) * 100) / 100,
    }));
  }, [summary]);

  const topCustomers = React.useMemo(() => {
    const map = new Map<string, { name: string; bills: number; sales: number }>();
    filteredBills.forEach((bill: any) => {
      const name = String(bill.customerName || "Walk-in").trim() || "Walk-in";
      const current = map.get(name) || { name, bills: 0, sales: 0 };
      current.bills += 1;
      current.sales += Number(bill.total) || 0;
      map.set(name, current);
    });
    return Array.from(map.values())
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 6)
      .map((row) => ({ ...row, sales: Math.round(row.sales * 100) / 100 }));
  }, [filteredBills]);

  const topProducts = React.useMemo(() => {
    const map = new Map<
      string,
      { label: string; fullName: string; qty: number; sales: number }
    >();
    filteredBills.forEach((bill: any) => {
      parseBillProducts(bill.products).forEach((product, index) => {
        const fullName =
          String(product.productName ?? product.name ?? "").trim() || "Product";
        const label = formatBillProductCode(product, index, productCodeCatalog);
        const key = label || fullName;
        const qty = Number(product.quantity) || 0;
        const sales = Number(product.total) || 0;
        const current = map.get(key) || { label: key, fullName, qty: 0, sales: 0 };
        current.qty += qty;
        current.sales += sales;
        if (!current.fullName || current.fullName === "Product") {
          current.fullName = fullName;
        }
        map.set(key, current);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 6)
      .map((row) => ({
        ...row,
        sales: Math.round(row.sales * 100) / 100,
      }));
  }, [filteredBills, productCodeCatalog]);

  const recentBills = React.useMemo(() => {
    return [...filteredBills]
      .sort(
        (a: any, b: any) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      )
      .slice(0, 8);
  }, [filteredBills]);

  const averageBill = summary.count ? summary.sales / summary.count : 0;

  const handleExcel = async () => {
    const XLSX = await import("xlsx");
    const periodLabel = PERIOD_OPTIONS.find((p) => p.id === period)?.label || period;
    const rangeLabel =
      dateRange.start && dateRange.end
        ? `${dateRange.start.toLocaleDateString("en-IN")} - ${dateRange.end.toLocaleDateString("en-IN")}`
        : periodLabel;
    const summarySheet = [
      ["Metric", "Value"],
      ["Period", periodLabel],
      ["Date range", rangeLabel],
      ["Total bills", summary.count],
      ["Subtotal", summary.subtotal],
      ["Discount", summary.discount],
      ["Tax", summary.tax],
      ["Total sales", summary.sales],
      ["Average bill", averageBill],
      ["Cash collected", paymentSummary.cash],
      ["Online collected", paymentSummary.online],
      ["Cash bills", paymentSummary.cashBills],
      ["Online bills", paymentSummary.onlineBills],
      ["Split bills", paymentSummary.splitBills],
    ];
    const billsSheet = [BILL_EXPORT_HEADERS, ...filteredBills.map(billExportRow)];
    const cashSheet = [
      BILL_EXPORT_HEADERS,
      ...filteredBills.filter((bill: any) => resolveBillPayment(bill).cash > 0).map(billExportRow),
    ];
    const onlineSheet = [
      BILL_EXPORT_HEADERS,
      ...filteredBills.filter((bill: any) => resolveBillPayment(bill).online > 0).map(billExportRow),
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summarySheet), "Summary");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(billsSheet), "All bills");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cashSheet), "Cash report");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(onlineSheet), "Online report");
    XLSX.writeFile(wb, `billing-overview-${period}.xlsx`);
  };

  if (!storeId) {
    return <p className="p-4">Store ID required to view billing reports.</p>;
  }

  return (
    <div className="max-w-7xl mx-auto px-3 md:px-4 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 my-4 pb-4 border-b border-default-200">
        <div>
          <p className="text-xs text-default-500 mb-0.5">Store / Billing</p>
          <h2 className="text-2xl font-bold text-foreground">Billing overview</h2>
          <p className="text-sm text-default-500 mt-0.5">
            Sales, cash, and online reports for the selected date range
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-end">
          <Select
            size="sm"
            label="Period"
            className="w-44"
            selectedKeys={new Set([period])}
            onSelectionChange={(keys) => {
              const value = String(Array.from(keys)[0] || "month") as Period;
              setPeriod(value);
              if (value === "custom" && !customStart) {
                const now = today(getLocalTimeZone());
                setCustomStart(now.set({ day: 1 }));
                setCustomEnd(now);
              }
            }}
          >
            {PERIOD_OPTIONS.map((option) => (
              <SelectItem key={option.id}>{option.label}</SelectItem>
            ))}
          </Select>
          {period === "custom" ? (
            <>
              <DatePicker
                size="sm"
                label="From"
                className="w-40"
                value={customStart}
                onChange={setCustomStart}
              />
              <DatePicker
                size="sm"
                label="To"
                className="w-40"
                value={customEnd}
                onChange={setCustomEnd}
              />
            </>
          ) : null}
          <Button size="sm" variant="flat" onPress={handleExcel} isDisabled={!filteredBills.length}>
            Export Excel
          </Button>
          <Button size="sm" variant="flat" onPress={() => navigate("/Billing/List")}>
            View bills
          </Button>
          <Button size="sm" variant="flat" onPress={() => navigate("/Billing/Expenses")}>
            Expense sheet
          </Button>
          <Button size="sm" color="primary" onPress={() => navigate("/Billing/Add")}>
            Add bill
          </Button>
        </div>
      </header>

      {isLoading || isFetching ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
            <Card className="border-l-4 border-l-primary">
              <CardBody className="py-4">
                <p className="text-xs text-default-500">Total bills</p>
                <p className="text-2xl font-bold">{summary.count}</p>
              </CardBody>
            </Card>
            <Card className="border-l-4 border-l-success">
              <CardBody className="py-4">
                <p className="text-xs text-default-500">Total sales</p>
                <p className="text-2xl font-bold text-success">{formatMoney(summary.sales)}</p>
              </CardBody>
            </Card>
            <Card className="border-l-4 border-l-danger">
              <CardBody className="py-4">
                <p className="text-xs text-default-500">Total discount</p>
                <p className="text-2xl font-bold text-danger">{formatMoney(summary.discount)}</p>
              </CardBody>
            </Card>
            <Card className="border-l-4 border-l-warning">
              <CardBody className="py-4">
                <p className="text-xs text-default-500">Total tax</p>
                <p className="text-2xl font-bold">{formatMoney(summary.tax)}</p>
              </CardBody>
            </Card>
            <Card className="border-l-4 border-l-secondary">
              <CardBody className="py-4">
                <p className="text-xs text-default-500">Average bill</p>
                <p className="text-2xl font-bold">{formatMoney(averageBill)}</p>
              </CardBody>
            </Card>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <Card className="border-l-4 border-l-success">
              <CardBody className="py-4">
                <p className="text-xs text-default-500">Cash collected</p>
                <p className="text-2xl font-bold text-success">{formatMoney(paymentSummary.cash)}</p>
                <p className="text-xs text-default-400 mt-1">
                  {paymentSummary.cashBills} bill{paymentSummary.cashBills === 1 ? "" : "s"}
                </p>
              </CardBody>
            </Card>
            <Card className="border-l-4 border-l-primary">
              <CardBody className="py-4">
                <p className="text-xs text-default-500">Online collected</p>
                <p className="text-2xl font-bold text-primary">{formatMoney(paymentSummary.online)}</p>
                <p className="text-xs text-default-400 mt-1">
                  {paymentSummary.onlineBills} bill{paymentSummary.onlineBills === 1 ? "" : "s"}
                </p>
              </CardBody>
            </Card>
            <Card className="border-l-4 border-l-warning">
              <CardBody className="py-4">
                <p className="text-xs text-default-500">Split payments</p>
                <p className="text-2xl font-bold">{paymentSummary.splitBills}</p>
                <p className="text-xs text-default-400 mt-1">Cash + Online on the same bill</p>
              </CardBody>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
            <Card>
              <CardHeader>
                <div>
                  <p className="font-semibold">Sales trend</p>
                  <p className="text-xs text-default-400">Total amount billed over time</p>
                </div>
              </CardHeader>
              <CardBody>
                {trendData.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="axis" angle={-35} textAnchor="end" height={70} />
                      <YAxis />
                      <Tooltip formatter={(value: number) => formatMoney(Number(value) || 0)} />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="sales"
                        name="Sales"
                        stroke="#17C964"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="cash"
                        name="Cash"
                        stroke={PAYMENT_COLORS.Cash}
                        strokeDasharray="4 4"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="online"
                        name="Online"
                        stroke="#006FEE"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-default-500">No sales in this period</p>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <p className="font-semibold">Bills and discount</p>
                  <p className="text-xs text-default-400">Bill count vs discount given</p>
                </div>
              </CardHeader>
              <CardBody>
                {trendData.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="axis" angle={-35} textAnchor="end" height={70} />
                      <YAxis yAxisId="left" allowDecimals={false} />
                      <YAxis yAxisId="right" orientation="right" />
                      <Tooltip />
                      <Legend />
                      <Bar
                        yAxisId="left"
                        dataKey="bills"
                        name="Bills"
                        fill="#006FEE"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        yAxisId="right"
                        dataKey="discount"
                        name="Discount"
                        fill="#F31260"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-default-500">No bills in this period</p>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <p className="font-semibold">Cash vs Online</p>
                  <p className="text-xs text-default-400">Separate payment collections over time</p>
                </div>
              </CardHeader>
              <CardBody>
                {trendData.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="axis" angle={-35} textAnchor="end" height={70} />
                      <YAxis />
                      <Tooltip formatter={(value: number) => formatMoney(Number(value) || 0)} />
                      <Legend />
                      <Bar dataKey="cash" name="Cash" fill={PAYMENT_COLORS.Cash} radius={[6, 6, 0, 0]} />
                      <Bar dataKey="online" name="Online" fill={PAYMENT_COLORS.Online} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-default-500">No payment data in this period</p>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <p className="font-semibold">Payment mix</p>
                  <p className="text-xs text-default-400">Cash and online share of collections</p>
                </div>
              </CardHeader>
              <CardBody>
                {paymentChart.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie
                        data={paymentChart}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={90}
                        label={(entry) => `${entry.name} ${formatMoney(entry.value)}`}
                      >
                        {paymentChart.map((entry) => (
                          <Cell key={entry.name} fill={PAYMENT_COLORS[entry.name]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: number) => formatMoney(Number(value) || 0)} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-default-500">No payment data</p>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                {typeChart.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie
                        data={typeChart}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={90}
                        label={(entry) => `${entry.name} (${entry.value})`}
                      >
                        {typeChart.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={TYPE_COLORS[entry.name] || PIE_COLORS[0]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-default-500">No type data</p>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <p className="font-semibold">Top customers</p>
                  <p className="text-xs text-default-400">Highest billed customers</p>
                </div>
              </CardHeader>
              <CardBody className="overflow-hidden">
                {topCustomers.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={topCustomers} layout="vertical" margin={{ left: 8, right: 12 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={96}
                        interval={0}
                        tick={{ fontSize: 11 }}
                        tickFormatter={(value) => truncateLabel(String(value), 14)}
                      />
                      <Tooltip
                        formatter={(value: number) => formatMoney(Number(value) || 0)}
                        labelFormatter={(label) => String(label)}
                      />
                      <Bar dataKey="sales" name="Sales" fill="#7828C8" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-default-500">No customer data</p>
                )}
              </CardBody>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <div>
                  <p className="font-semibold">Top products</p>
                  <p className="text-xs text-default-400">Best selling billed items</p>
                </div>
              </CardHeader>
              <CardBody className="overflow-hidden">
                {topProducts.length ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={topProducts} layout="vertical" margin={{ left: 8, right: 12 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={108}
                        interval={0}
                        tick={{ fontSize: 11 }}
                        tickFormatter={(value) => truncateLabel(String(value), 16)}
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const row = payload[0].payload;
                          return (
                            <div className="bg-content1 border border-default-200 rounded-lg px-3 py-2 shadow-md text-sm max-w-[260px]">
                              <p className="font-medium font-mono">{row.label}</p>
                              {row.fullName && row.fullName !== row.label ? (
                                <p className="text-xs text-default-500 mt-0.5 break-words">
                                  {row.fullName}
                                </p>
                              ) : null}
                              <p className="mt-1">Qty: {row.qty}</p>
                              <p>Sales: {formatMoney(Number(row.sales) || 0)}</p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="sales" name="Sales" fill="#006FEE" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-default-500">No product data</p>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader className="flex justify-between items-center">
                <div>
                  <p className="font-semibold">Recent bills</p>
                  <p className="text-xs text-default-400">Latest invoices in this period</p>
                </div>
                <Button size="sm" variant="light" onPress={() => navigate("/Billing/List")}>
                  See all
                </Button>
              </CardHeader>
              <CardBody className="pt-0">
                {recentBills.length ? (
                  <div className="space-y-2">
                    {recentBills.map((bill: any) => (
                      <button
                        key={bill.id}
                        type="button"
                        className="w-full flex items-center justify-between gap-3 p-3 rounded-lg bg-default-50 hover:bg-default-100 text-left"
                        onClick={() => navigate(`/Billing/View/${bill.id}`)}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">#{bill.id}</span>
                            <Chip size="sm" variant="flat" color="primary">
                              {bill.invoiceType || "Invoice"}
                            </Chip>
                          </div>
                          <p className="text-xs text-default-500 mt-0.5">
                            {bill.customerName || "Walk-in"} ·{" "}
                            {bill.createdAt
                              ? new Date(bill.createdAt).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                })
                              : "—"}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold tabular-nums">{formatMoney(bill.total)}</p>
                          {(Number(bill.discount) || 0) > 0 && (
                            <p className="text-xs text-danger">
                              Disc {formatMoney(bill.discount)}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-default-500">No bills in this period</p>
                )}
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};

export default BillingOverview;
