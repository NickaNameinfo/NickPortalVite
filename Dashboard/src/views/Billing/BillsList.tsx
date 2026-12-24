import {
  Button,
  Chip,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  DatePicker,
  Input,
} from "@nextui-org/react";
import React from "react";
import { TableList } from "../../Components/Table/TableList";
import { useGetBillsQuery } from "./Service.mjs";
import { useNavigate } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { CalendarDate, getLocalTimeZone, today } from "@internationalized/date";
import { ChevronDownIcon } from "../../Components/Icons";
import { resolveBillListPricing } from "../../utils/billingProductHelpers";
import {
  BILL_EXPORT_HEADERS,
  billExportRow,
  billMatchesPaymentFilter,
  resolveBillPayment,
  type PaymentFilter,
} from "../../utils/billingPaymentHelpers";

type DatePreset = "all" | "today" | "week" | "month" | "last30" | "custom";

const DATE_PRESET_OPTIONS: { id: DatePreset; label: string }[] = [
  { id: "all", label: "All time" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "last30", label: "Last 30 days" },
  { id: "custom", label: "Custom range" },
];

const INVOICE_TYPE_OPTIONS = [
  { id: "all", name: "All types" },
  { id: "Invoice", name: "Invoice" },
  { id: "DC", name: "DC" },
  { id: "Quotation", name: "Quotation" },
];

const DISCOUNT_FILTER_OPTIONS = [
  { id: "all", name: "Discount" },
  { id: "with", name: "With discount" },
  { id: "without", name: "No discount" },
];

const PAYMENT_FILTER_OPTIONS = [
  { id: "all", name: "All payments" },
  { id: "cash", name: "Cash" },
  { id: "online", name: "Online" },
  { id: "split", name: "Cash + Online" },
];

const TAX_FILTER_OPTIONS = [
  { id: "all", name: "Tax" },
  { id: "with", name: "With tax" },
  { id: "without", name: "No tax" },
];

const INVOICE_TYPE_COLORS: Record<string, "primary" | "secondary" | "warning" | "default"> = {
  Invoice: "primary",
  DC: "secondary",
  Quotation: "warning",
};

function resolveDateRange(
  preset: DatePreset,
  customStart: CalendarDate | null,
  customEnd: CalendarDate | null
): { start: CalendarDate | null; end: CalendarDate | null } {
  const tz = getLocalTimeZone();
  const now = today(tz);

  if (preset === "all") return { start: null, end: null };
  if (preset === "today") return { start: now, end: now };
  if (preset === "week") {
    const dayOfWeek = now.toDate(tz).getDay();
    return { start: now.subtract({ days: dayOfWeek }), end: now };
  }
  if (preset === "month") return { start: now.set({ day: 1 }), end: now };
  if (preset === "last30") return { start: now.subtract({ days: 29 }), end: now };
  return { start: customStart, end: customEnd };
}

function billInDateRange(
  bill: any,
  start: CalendarDate | null,
  end: CalendarDate | null
): boolean {
  if (!start && !end) return true;
  if (!bill.createdAt) return false;

  const billDate = new Date(bill.createdAt);
  billDate.setHours(0, 0, 0, 0);

  if (start && end) {
    const startDt = new Date(start.year, start.month - 1, start.day);
    const endDt = new Date(end.year, end.month - 1, end.day);
    endDt.setHours(23, 59, 59, 999);
    return billDate >= startDt && billDate <= endDt;
  }
  if (start) {
    const startDt = new Date(start.year, start.month - 1, start.day);
    return billDate >= startDt;
  }
  if (end) {
    const endDt = new Date(end.year, end.month - 1, end.day);
    endDt.setHours(23, 59, 59, 999);
    return billDate <= endDt;
  }
  return true;
}

function formatMoney(value: number) {
  return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const BillsList = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [datePreset, setDatePreset] = React.useState<DatePreset>("month");
  const [customStartDate, setCustomStartDate] = React.useState<CalendarDate | null>(null);
  const [customEndDate, setCustomEndDate] = React.useState<CalendarDate | null>(null);
  const [invoiceTypeFilter, setInvoiceTypeFilter] = React.useState<Set<string>>(new Set(["all"]));
  const [paymentFilter, setPaymentFilter] = React.useState<Set<string>>(new Set(["all"]));
  const [discountFilter, setDiscountFilter] = React.useState<Set<string>>(new Set(["all"]));
  const [taxFilter, setTaxFilter] = React.useState<Set<string>>(new Set(["all"]));
  const [minAmount, setMinAmount] = React.useState("");
  const [maxAmount, setMaxAmount] = React.useState("");

  const { data } = useGetBillsQuery(Number(getCookie("storeId")), {
    refetchOnMountOrArgChange: true,
  });

  const billsData = data?.data;

  const { start: activeStart, end: activeEnd } = React.useMemo(
    () => resolveDateRange(datePreset, customStartDate, customEndDate),
    [datePreset, customStartDate, customEndDate]
  );

  const filteredBillsData = React.useMemo(() => {
    if (!billsData) return [];

    const query = searchQuery.trim().toLowerCase();
    const min = minAmount.trim() ? Number(minAmount) : null;
    const max = maxAmount.trim() ? Number(maxAmount) : null;
    const invoiceSelected = Array.from(invoiceTypeFilter);
    const paymentSelected = (Array.from(paymentFilter)[0] ?? "all") as PaymentFilter;
    const discountSelected = Array.from(discountFilter)[0] ?? "all";
    const taxSelected = Array.from(taxFilter)[0] ?? "all";

    return billsData
      .map((bill: any) => ({
        ...bill,
        ...resolveBillListPricing(bill),
      }))
      .filter((bill: any) => {
      if (!billInDateRange(bill, activeStart, activeEnd)) return false;

      if (query) {
        const haystack = [
          bill.id,
          bill.customerName,
          bill.customerPhone,
          bill.customerEmail,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      const invoiceType = String(bill.invoiceType || "Invoice");
      if (!invoiceSelected.includes("all") && !invoiceSelected.includes(invoiceType)) {
        return false;
      }

      if (!billMatchesPaymentFilter(bill, paymentSelected)) return false;

      const discount = Number(bill.discount) || 0;
      if (discountSelected === "with" && discount <= 0) return false;
      if (discountSelected === "without" && discount > 0) return false;

      const tax = Number(bill.tax) || 0;
      if (taxSelected === "with" && tax <= 0) return false;
      if (taxSelected === "without" && tax > 0) return false;

      const total = Number(bill.total) || 0;
      if (min != null && !Number.isNaN(min) && total < min) return false;
      if (max != null && !Number.isNaN(max) && total > max) return false;

      return true;
    })
      .sort(
        (a: any, b: any) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
  }, [
    billsData,
    activeStart,
    activeEnd,
    searchQuery,
    invoiceTypeFilter,
    paymentFilter,
    discountFilter,
    taxFilter,
    minAmount,
    maxAmount,
  ]);

  const summary = React.useMemo(() => {
    return filteredBillsData.reduce(
      (acc: any, bill: any) => {
        const payment = resolveBillPayment(bill);
        acc.count += 1;
        acc.totalAmount += Number(bill.total) || 0;
        acc.cash += payment.cash;
        acc.online += payment.online;
        return acc;
      },
      { count: 0, totalAmount: 0, cash: 0, online: 0 }
    );
  }, [filteredBillsData]);
  summary.avg = summary.count ? summary.totalAmount / summary.count : 0;

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    datePreset !== "all" ||
    !Array.from(invoiceTypeFilter).includes("all") ||
    !Array.from(paymentFilter).includes("all") ||
    !Array.from(discountFilter).includes("all") ||
    !Array.from(taxFilter).includes("all") ||
    minAmount.trim().length > 0 ||
    maxAmount.trim().length > 0;

  const clearFilters = () => {
    setSearchQuery("");
    setDatePreset("all");
    setCustomStartDate(null);
    setCustomEndDate(null);
    setInvoiceTypeFilter(new Set(["all"]));
    setPaymentFilter(new Set(["all"]));
    setDiscountFilter(new Set(["all"]));
    setTaxFilter(new Set(["all"]));
    setMinAmount("");
    setMaxAmount("");
  };

  const handleExport = async () => {
    const XLSX = await import("xlsx");
    const periodLabel = DATE_PRESET_OPTIONS.find((o) => o.id === datePreset)?.label || datePreset;
    const summarySheet = [
      ["Metric", "Value"],
      ["Period", periodLabel],
      ["Bills", summary.count],
      ["Total", summary.totalAmount],
      ["Cash collected", summary.cash],
      ["Online collected", summary.online],
    ];
    const allSheet = [BILL_EXPORT_HEADERS, ...filteredBillsData.map(billExportRow)];
    const cashSheet = [
      BILL_EXPORT_HEADERS,
      ...filteredBillsData.filter((bill: any) => resolveBillPayment(bill).cash > 0).map(billExportRow),
    ];
    const onlineSheet = [
      BILL_EXPORT_HEADERS,
      ...filteredBillsData.filter((bill: any) => resolveBillPayment(bill).online > 0).map(billExportRow),
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summarySheet), "Summary");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(allSheet), "All bills");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cashSheet), "Cash report");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(onlineSheet), "Online report");
    XLSX.writeFile(wb, `billing-list-${datePreset}.xlsx`);
  };

  const invoiceTypeLabel = React.useMemo(() => {
    const selected = Array.from(invoiceTypeFilter);
    if (selected.includes("all") || selected.length === 0) return "Type";
    if (selected.length === 1) {
      return INVOICE_TYPE_OPTIONS.find((o) => o.id === selected[0])?.name ?? "Invoice type";
    }
    return `${selected.length} types`;
  }, [invoiceTypeFilter]);

  const paymentFilterLabel =
    PAYMENT_FILTER_OPTIONS.find((o) => o.id === Array.from(paymentFilter)[0])?.name ??
    "Payment";

  const discountFilterLabel =
    DISCOUNT_FILTER_OPTIONS.find((o) => o.id === Array.from(discountFilter)[0])?.name ??
    "Discount";

  const taxFilterLabel =
    TAX_FILTER_OPTIONS.find((o) => o.id === Array.from(taxFilter)[0])?.name ?? "Tax";

  const periodLabel =
    DATE_PRESET_OPTIONS.find((o) => o.id === datePreset)?.label ?? "Period";

  const filterBtnClass = "h-9 min-h-9 px-2.5 text-sm";

  const defaultColumns = [
    "id",
    "invoiceType",
    "customerName",
    "customerPhone",
    "subtotal",
    "discount",
    "tax",
    "total",
    "payment",
    "createdAt",
    "actions",
  ];

  const columns = [
    { name: "Bill ID", id: "id", sortable: true },
    { name: "Type", id: "invoiceType", sortable: true },
    { name: "Customer", id: "customerName", sortable: true },
    { name: "Phone", id: "customerPhone", sortable: true },
    { name: "Subtotal", id: "subtotal", sortable: true },
    { name: "Discount", id: "discount", sortable: true },
    { name: "Tax", id: "tax", sortable: true },
    { name: "Total", id: "total", sortable: true },
    { name: "Payment", id: "payment", sortable: false },
    { name: "Date", id: "createdAt", sortable: true },
    { name: "Action", id: "actions", sortable: false },
  ];

  const renderCell = React.useCallback(
    (row: any, columnKey: string) => {
      switch (columnKey) {
        case "actions":
          return (
            <div className="relative flex justify-end items-center gap-2">
              <Dropdown>
                <DropdownTrigger>
                  <Button size="sm" variant="flat">
                    Action
                  </Button>
                </DropdownTrigger>
                <DropdownMenu>
                  <DropdownItem onPress={() => navigate(`/Billing/View/${row.id}`)}>
                    View
                  </DropdownItem>
                </DropdownMenu>
              </Dropdown>
            </div>
          );
        case "invoiceType": {
          const type = String(row.invoiceType || "Invoice");
          return (
            <Chip size="sm" variant="flat" color={INVOICE_TYPE_COLORS[type] || "default"}>
              {type === "DC" ? "DC" : type}
            </Chip>
          );
        }
        case "total":
        case "subtotal":
        case "discount":
        case "tax":
          return (
            <span className="font-medium tabular-nums">
              {formatMoney(Number(row[columnKey]) || 0)}
            </span>
          );
        case "payment": {
          const payment = resolveBillPayment(row);
          return (
            <div className="min-w-[120px]">
              <Chip
                size="sm"
                variant="flat"
                color={
                  payment.method === "Online"
                    ? "primary"
                    : payment.method === "Cash+Online"
                      ? "warning"
                      : "success"
                }
              >
                {payment.method}
              </Chip>
              <div className="text-[11px] text-default-500 mt-1 leading-4">
                {payment.cash > 0 ? <div>Cash {formatMoney(payment.cash)}</div> : null}
                {payment.online > 0 ? <div>Online {formatMoney(payment.online)}</div> : null}
              </div>
            </div>
          );
        }
        case "createdAt":
          return (
            <span className="text-sm text-default-600">
              {row[columnKey]
                ? new Date(row[columnKey]).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "—"}
            </span>
          );
        default:
          return row[columnKey] || "—";
      }
    },
    [navigate]
  );

  return (
    <div className="max-w-7xl mx-auto px-3 md:px-4 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 my-4 pb-4 border-b border-default-200">
        <div>
          <p className="text-xs text-default-500 mb-0.5">Store / Billing</p>
          <h2 className="text-2xl font-bold text-foreground">Bills</h2>
          <p className="text-sm text-default-500 mt-0.5">
            Search, filter, and manage invoices and delivery challans
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="flat" onPress={() => navigate("/Billing/Overview")} size="md">
            Overview
          </Button>
          <Button
            variant="flat"
            onPress={handleExport}
            size="md"
            isDisabled={!filteredBillsData.length}
          >
            Export report
          </Button>
          <Button color="primary" onPress={() => navigate("/Billing/Add")} size="md">
            Add new bill
          </Button>
        </div>
      </header>

      <div className="rounded-lg border border-default-200 bg-content1 shadow-sm px-2.5 py-2 mb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Input
            size="sm"
            className="flex-1 min-w-[200px] max-w-md"
            aria-label="Search bills"
            placeholder="Search ID, name, phone, email…"
            value={searchQuery}
            onValueChange={setSearchQuery}
            isClearable
            onClear={() => setSearchQuery("")}
            classNames={{ inputWrapper: "h-9 min-h-9" }}
          />

          <Dropdown>
            <DropdownTrigger>
              <Button
                size="sm"
                variant="flat"
                className={filterBtnClass}
                endContent={<ChevronDownIcon className="text-small" />}
              >
                {periodLabel}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Period filter"
              selectedKeys={new Set([datePreset])}
              selectionMode="single"
              onSelectionChange={(keys) => {
                const next = Array.from(keys)[0] as DatePreset | undefined;
                if (next) setDatePreset(next);
              }}
            >
              {DATE_PRESET_OPTIONS.map((option) => (
                <DropdownItem key={option.id}>{option.label}</DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>

          <Dropdown>
            <DropdownTrigger>
              <Button
                size="sm"
                variant="flat"
                className={filterBtnClass}
                endContent={<ChevronDownIcon className="text-small" />}
              >
                {invoiceTypeLabel}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Invoice type filter"
              closeOnSelect={false}
              selectedKeys={invoiceTypeFilter}
              selectionMode="multiple"
              onSelectionChange={(keys) => setInvoiceTypeFilter(keys as Set<string>)}
            >
              {INVOICE_TYPE_OPTIONS.map((option) => (
                <DropdownItem key={option.id}>{option.name}</DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>

          <Dropdown>
            <DropdownTrigger>
              <Button
                size="sm"
                variant="flat"
                className={filterBtnClass}
                endContent={<ChevronDownIcon className="text-small" />}
              >
                {paymentFilterLabel}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Payment filter"
              selectedKeys={paymentFilter}
              selectionMode="single"
              onSelectionChange={(keys) => setPaymentFilter(keys as Set<string>)}
            >
              {PAYMENT_FILTER_OPTIONS.map((option) => (
                <DropdownItem key={option.id}>{option.name}</DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>

          <Dropdown>
            <DropdownTrigger>
              <Button
                size="sm"
                variant="flat"
                className={filterBtnClass}
                endContent={<ChevronDownIcon className="text-small" />}
              >
                {discountFilterLabel}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Discount filter"
              selectedKeys={discountFilter}
              selectionMode="single"
              onSelectionChange={(keys) => setDiscountFilter(keys as Set<string>)}
            >
              {DISCOUNT_FILTER_OPTIONS.map((option) => (
                <DropdownItem key={option.id}>{option.name}</DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>

          <Dropdown>
            <DropdownTrigger>
              <Button
                size="sm"
                variant="flat"
                className={filterBtnClass}
                endContent={<ChevronDownIcon className="text-small" />}
              >
                {taxFilterLabel}
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Tax filter"
              selectedKeys={taxFilter}
              selectionMode="single"
              onSelectionChange={(keys) => setTaxFilter(keys as Set<string>)}
            >
              {TAX_FILTER_OPTIONS.map((option) => (
                <DropdownItem key={option.id}>{option.name}</DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>

          <Input
            size="sm"
            className="w-[72px]"
            aria-label="Minimum total"
            type="number"
            min={0}
            placeholder="Min ₹"
            value={minAmount}
            onValueChange={setMinAmount}
            classNames={{ inputWrapper: "h-9 min-h-9" }}
          />
          <Input
            size="sm"
            className="w-[72px]"
            aria-label="Maximum total"
            type="number"
            min={0}
            placeholder="Max ₹"
            value={maxAmount}
            onValueChange={setMaxAmount}
            classNames={{ inputWrapper: "h-9 min-h-9" }}
          />

          {hasActiveFilters ? (
            <Button size="sm" variant="light" className="h-9 min-h-9 px-2" onPress={clearFilters}>
              Clear
            </Button>
          ) : null}

          <div className="hidden lg:flex items-center gap-2 ml-auto text-xs text-default-500 whitespace-nowrap">
            <span className="font-medium text-foreground">{summary.count} bills</span>
            <span>·</span>
            <span>{formatMoney(summary.totalAmount)}</span>
            <span>·</span>
            <span>Cash {formatMoney(summary.cash)}</span>
            <span>·</span>
            <span>Online {formatMoney(summary.online)}</span>
            {summary.count > 0 ? (
              <>
                <span>·</span>
                <span>avg {formatMoney(summary.avg)}</span>
              </>
            ) : null}
          </div>
        </div>

        {(datePreset === "custom" || hasActiveFilters) && (
          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 pt-1.5 border-t border-default-100">
            {datePreset === "custom" ? (
              <>
                <DatePicker
                  aria-label="From date"
                  value={customStartDate}
                  onChange={setCustomStartDate}
                  variant="bordered"
                  size="sm"
                  className="w-[130px]"
                  classNames={{ base: "max-w-[130px]", inputWrapper: "h-9 min-h-9" }}
                />
                <span className="text-default-400 text-xs">–</span>
                <DatePicker
                  aria-label="To date"
                  value={customEndDate}
                  onChange={setCustomEndDate}
                  variant="bordered"
                  size="sm"
                  className="w-[130px]"
                  classNames={{ base: "max-w-[130px]", inputWrapper: "h-9 min-h-9" }}
                />
              </>
            ) : null}

            {hasActiveFilters ? (
              <div className="flex flex-wrap items-center gap-1 flex-1">
                {searchQuery.trim() ? (
                  <Chip size="sm" variant="flat" className="h-6" onClose={() => setSearchQuery("")}>
                    {searchQuery.trim()}
                  </Chip>
                ) : null}
                {datePreset !== "all" && datePreset !== "custom" ? (
                  <Chip
                    size="sm"
                    variant="flat"
                    className="h-6"
                    onClose={() => setDatePreset("all")}
                  >
                    {periodLabel}
                  </Chip>
                ) : null}
                {!Array.from(invoiceTypeFilter).includes("all") ? (
                  <Chip
                    size="sm"
                    variant="flat"
                    className="h-6"
                    onClose={() => setInvoiceTypeFilter(new Set(["all"]))}
                  >
                    {invoiceTypeLabel}
                  </Chip>
                ) : null}
                {!Array.from(paymentFilter).includes("all") ? (
                  <Chip
                    size="sm"
                    variant="flat"
                    className="h-6"
                    onClose={() => setPaymentFilter(new Set(["all"]))}
                  >
                    {paymentFilterLabel}
                  </Chip>
                ) : null}
                {!Array.from(discountFilter).includes("all") ? (
                  <Chip
                    size="sm"
                    variant="flat"
                    className="h-6"
                    onClose={() => setDiscountFilter(new Set(["all"]))}
                  >
                    {discountFilterLabel}
                  </Chip>
                ) : null}
                {!Array.from(taxFilter).includes("all") ? (
                  <Chip
                    size="sm"
                    variant="flat"
                    className="h-6"
                    onClose={() => setTaxFilter(new Set(["all"]))}
                  >
                    {taxFilterLabel}
                  </Chip>
                ) : null}
                {minAmount.trim() ? (
                  <Chip size="sm" variant="flat" className="h-6" onClose={() => setMinAmount("")}>
                    ≥ {formatMoney(Number(minAmount) || 0)}
                  </Chip>
                ) : null}
                {maxAmount.trim() ? (
                  <Chip size="sm" variant="flat" className="h-6" onClose={() => setMaxAmount("")}>
                    ≤ {formatMoney(Number(maxAmount) || 0)}
                  </Chip>
                ) : null}
              </div>
            ) : null}

            <div className="flex lg:hidden items-center gap-2 ml-auto text-xs text-default-500 whitespace-nowrap">
              <span className="font-medium text-foreground">{summary.count}</span>
              <span>{formatMoney(summary.totalAmount)}</span>
              <span>Cash {formatMoney(summary.cash)}</span>
              <span>Online {formatMoney(summary.online)}</span>
            </div>
          </div>
        )}

        {!hasActiveFilters && datePreset !== "custom" ? (
          <div className="flex lg:hidden items-center gap-2 mt-1.5 pt-1.5 border-t border-default-100 text-xs text-default-500">
            <span className="font-medium text-foreground">{summary.count} bills</span>
            <span>·</span>
            <span>{formatMoney(summary.totalAmount)}</span>
            <span>·</span>
            <span>Cash {formatMoney(summary.cash)}</span>
            <span>·</span>
            <span>Online {formatMoney(summary.online)}</span>
            {summary.count > 0 ? (
              <>
                <span>·</span>
                <span>avg {formatMoney(summary.avg)}</span>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {billsData && billsData.length > 0 ? (
        filteredBillsData.length > 0 ? (
          <div className="rounded-xl border border-default-200 bg-content1 shadow-sm p-2 md:p-3">
            <TableList
              defaultCloumns={defaultColumns}
              renderCell={renderCell}
              columns={columns}
              tableItems={filteredBillsData}
              isStatusFilter={false}
              defaultSortDescriptor={{ column: "createdAt", direction: "descending" }}
            />
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-default-200 bg-default-50 py-12 text-center">
            <p className="text-default-600 font-medium mb-1">No bills match your filters</p>
            <p className="text-sm text-default-400 mb-4">
              Try adjusting the search, date range, or amount limits.
            </p>
            <Button size="sm" variant="flat" onPress={clearFilters}>
              Clear filters
            </Button>
          </div>
        )
      ) : (
        <div className="rounded-xl border border-dashed border-default-200 bg-default-50 py-12 text-center">
          <p className="text-default-600 font-medium mb-1">No bills yet</p>
          <p className="text-sm text-default-400 mb-4">
            Create your first bill to start tracking invoices and delivery challans.
          </p>
          <Button color="primary" size="sm" onPress={() => navigate("/Billing/Add")}>
            Add new bill
          </Button>
        </div>
      )}
    </div>
  );
};

export default BillsList;
