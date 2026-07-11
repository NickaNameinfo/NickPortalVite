import React from "react";
import { Link } from "react-router-dom";
import {
  Button,
  Card,
  CardBody,
  Chip,
  Select,
  SelectItem,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@nextui-org/react";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useGetRentalOverviewQuery } from "./Service.mjs";
import { RENTAL_PERIOD_OPTIONS, RentalPeriod, rentalPeriodLabel } from "./periodFilter";
import { formatRentalStatus } from "./rentalStatus";
import { formatAppDateTime } from "../../utils/dateTime.mjs";

const STATUS_CHIP: Record<
  string,
  "default" | "primary" | "success" | "warning" | "danger" | "secondary"
> = {
  pending_approval: "warning",
  confirmed: "primary",
  handover_pending: "warning",
  active: "success",
  return_requested: "warning",
  return_pickup: "secondary",
  returned: "secondary",
  completed: "default",
  cancelled: "danger",
  rejected: "danger",
};

function formatInr(amount: number) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

type StatCardProps = {
  label: string;
  value: string | number;
  hint?: string;
  accent: string;
  icon: React.ReactNode;
};

function StatCard({ label, value, hint, accent, icon }: StatCardProps) {
  return (
    <Card className="border border-slate-200/80 shadow-sm overflow-hidden">
      <CardBody className="p-4 gap-3">
        <div className="flex items-start justify-between gap-2">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${accent}`}
          >
            {icon}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 m-0">{label}</p>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 m-0 mt-1 tabular-nums">
            {value}
          </p>
          {hint && <p className="text-[11px] text-slate-500 m-0 mt-1">{hint}</p>}
        </div>
      </CardBody>
    </Card>
  );
}

function IconCalendar() {
  return (
    <svg className="w-5 h-5 text-violet-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg className="w-5 h-5 text-amber-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function IconActive() {
  return (
    <svg className="w-5 h-5 text-sky-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  );
}

function IconRupee() {
  return (
    <span className="text-lg font-bold text-emerald-700 leading-none">₹</span>
  );
}

const RentalOverview = () => {
  const storeId = getCookie("storeId");
  const [period, setPeriod] = React.useState<RentalPeriod>("day");

  const { data, isLoading, isFetching, refetch } = useGetRentalOverviewQuery(
    { storeId, period },
    { skip: !storeId, pollingInterval: 30000 }
  );

  if (!storeId) return <p className="p-4">Store ID required</p>;

  const d = data?.data || {};
  const periodLabel = rentalPeriodLabel(period);
  const statusBreakdown = Object.entries(d.bookingsByStatus || {}).sort(
    (a, b) => Number(b[1]) - Number(a[1])
  );

  const statCards: StatCardProps[] = [
    {
      label: `Bookings · ${periodLabel}`,
      value: d.periodBookings ?? d.todayBookings ?? 0,
      hint: "New rental bookings in selected period",
      accent: "bg-violet-100",
      icon: <IconCalendar />,
    },
    {
      label: "Pending approval",
      value: d.pendingApproval ?? 0,
      hint: "Awaiting your review right now",
      accent: "bg-amber-100",
      icon: <IconClock />,
    },
    {
      label: "In progress",
      value: d.activeRentals ?? 0,
      hint: "Confirmed through return (live count)",
      accent: "bg-sky-100",
      icon: <IconActive />,
    },
    {
      label: `Advance collected · ${periodLabel}`,
      value: formatInr(d.periodAdvanceCollected ?? d.todayAdvanceCollected ?? 0),
      hint: "Advance payments received",
      accent: "bg-emerald-100",
      icon: <IconRupee />,
    },
    {
      label: `Total rental value · ${periodLabel}`,
      value: formatInr(d.periodTotalValue ?? 0),
      hint: "Sum of booking totals",
      accent: "bg-[#6942CB]/10",
      icon: <IconRupee />,
    },
    {
      label: `Balance at pickup · ${periodLabel}`,
      value: formatInr(d.periodBalanceCollected ?? 0),
      hint: "Balance collected on handover",
      accent: "bg-teal-100",
      icon: <IconRupee />,
    },
  ];

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto w-full">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center rounded-md bg-[#6942CB]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#6942CB]">
              Rental store
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 m-0 mt-2">Overview</h1>
          <p className="text-sm text-slate-600 m-0 mt-1">
            Track bookings, approvals, and collections for your rental store.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <Select
            label="Period"
            className="w-44"
            selectedKeys={[period]}
            onSelectionChange={(keys) => {
              const next = String([...keys][0]) as RentalPeriod;
              if (next) setPeriod(next);
            }}
          >
            {RENTAL_PERIOD_OPTIONS.map((o) => (
              <SelectItem key={o.key}>{o.label}</SelectItem>
            ))}
          </Select>
          <Button variant="flat" isLoading={isFetching && !isLoading} onPress={() => refetch()}>
            Refresh
          </Button>
          <Button as={Link} to="/Rental/Bookings" color="primary" variant="flat">
            All bookings
          </Button>
          <Button as={Link} to="/Rental/Reports" variant="bordered">
            Reports
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner color="secondary" size="lg" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
            {statCards.map((c) => (
              <StatCard key={c.label} {...c} />
            ))}
          </div>

          {statusBreakdown.length > 0 && (
            <Card className="mb-6 border border-slate-200/80 shadow-sm">
              <CardBody className="p-4 sm:p-5 gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900 m-0">
                    Bookings by status · {periodLabel}
                  </p>
                  <Chip size="sm" variant="flat" color="secondary">
                    {statusBreakdown.reduce((n, [, c]) => n + Number(c), 0)} total
                  </Chip>
                </div>
                <div className="flex flex-wrap gap-2">
                  {statusBreakdown.map(([status, count]) => (
                    <Chip
                      key={status}
                      size="sm"
                      variant="flat"
                      color={STATUS_CHIP[status] || "default"}
                      className="capitalize"
                    >
                      {formatRentalStatus(status)} · {count}
                    </Chip>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}

          <Card className="border border-slate-200/80 shadow-sm">
            <CardBody className="p-0 sm:p-0 gap-0">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 border-b border-slate-100">
                <div>
                  <p className="text-sm font-semibold text-slate-900 m-0">Recent bookings</p>
                  <p className="text-xs text-slate-500 m-0 mt-0.5">
                    Latest rentals for {periodLabel.toLowerCase()}
                  </p>
                </div>
                <Button as={Link} to="/Rental/Bookings" size="sm" variant="light" color="primary">
                  View all →
                </Button>
              </div>

              {(d.recentBookings || []).length === 0 ? (
                <div className="px-4 py-12 text-center">
                  <p className="text-sm font-medium text-slate-700 m-0">No bookings in this period</p>
                  <p className="text-xs text-slate-500 m-0 mt-1">
                    Try a wider date range or wait for new rental orders.
                  </p>
                </div>
              ) : (
                <Table
                  aria-label="Recent rental bookings"
                  removeWrapper
                  classNames={{
                    th: "bg-slate-50 text-slate-600 text-xs",
                    td: "text-sm",
                  }}
                >
                  <TableHeader>
                    <TableColumn>ID</TableColumn>
                    <TableColumn>Customer</TableColumn>
                    <TableColumn>Rental period</TableColumn>
                    <TableColumn>Total</TableColumn>
                    <TableColumn>Status</TableColumn>
                    <TableColumn>Action</TableColumn>
                  </TableHeader>
                  <TableBody>
                    {(d.recentBookings || []).map((row: any) => (
                      <TableRow key={row.id}>
                        <TableCell>
                          <span className="font-semibold text-slate-900">#{row.id}</span>
                        </TableCell>
                        <TableCell>
                          <p className="m-0 font-medium text-slate-800">
                            {row.bookerName || "—"}
                          </p>
                          {row.bookerPhone && (
                            <p className="m-0 text-xs text-slate-500">{row.bookerPhone}</p>
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="m-0 text-xs text-slate-700">
                            {formatAppDateTime(row.rentalStartAt)}
                          </p>
                          <p className="m-0 text-xs text-slate-500">
                            → {formatAppDateTime(row.rentalEndAt)}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p className="m-0 font-semibold">{formatInr(row.rentalTotalAmount)}</p>
                          <p className="m-0 text-xs text-slate-500">
                            Adv {formatInr(row.rentalAdvanceAmount)}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="sm"
                            variant="flat"
                            color={STATUS_CHIP[row.rentalStatus] || "default"}
                            className="capitalize"
                          >
                            {formatRentalStatus(row.rentalStatus)}
                          </Chip>
                        </TableCell>
                        <TableCell>
                          <Button
                            as={Link}
                            to={`/Rental/Bookings/${row.id}`}
                            size="sm"
                            variant="flat"
                            color="primary"
                          >
                            Open
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
};

export default RentalOverview;
