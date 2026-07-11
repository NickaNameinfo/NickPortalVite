import React from "react";
import { Link } from "react-router-dom";
import {
  Button,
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
import { useGetRentalBookingsQuery, useMarkRentalReturnPickupMutation } from "./Service.mjs";
import { RENTAL_PERIOD_OPTIONS, RentalPeriod } from "./periodFilter";
import { formatAppDateTime } from "../../utils/dateTime.mjs";

const STATUS_COLORS: Record<string, "default" | "primary" | "success" | "warning" | "danger" | "secondary"> = {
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

function formatStatus(s: string) {
  return String(s || "").replace(/_/g, " ");
}

import { formatRentalLocationLabel, parseRentalDeliveryAddress } from "./rentalLocation";
import { OrderInvoiceActions } from "../../Components/OrderInvoiceActions";

const RentalBookingsList = () => {
  const storeId = getCookie("storeId");
  const [status, setStatus] = React.useState("all");
  const [period, setPeriod] = React.useState<RentalPeriod>("all");
  const [busyPickupId, setBusyPickupId] = React.useState<number | null>(null);
  const [markPickup] = useMarkRentalReturnPickupMutation();

  const { data, isLoading, refetch } = useGetRentalBookingsQuery(
    { storeId, status: status === "all" ? undefined : status, period: period === "all" ? undefined : period },
    { skip: !storeId, pollingInterval: 20000 }
  );

  const rows = data?.data || [];

  if (!storeId) return <p className="p-4">Store ID required</p>;

  return (
    <div className="p-4">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h1 className="text-2xl font-bold">Rental Bookings</h1>
        <div className="flex gap-2 flex-wrap">
          <Select
            className="w-40"
            label="Status"
            selectedKeys={[status]}
            onChange={(e) => setStatus(e.target.value)}
          >
            <SelectItem key="all">All</SelectItem>
            <SelectItem key="pending_approval">Pending approval</SelectItem>
            <SelectItem key="confirmed">Confirmed</SelectItem>
            <SelectItem key="handover_pending">Handover pending</SelectItem>
            <SelectItem key="active">Active</SelectItem>
            <SelectItem key="return_requested">Return requested</SelectItem>
            <SelectItem key="return_pickup">Return pickup</SelectItem>
            <SelectItem key="returned">Returned</SelectItem>
            <SelectItem key="completed">Completed</SelectItem>
            <SelectItem key="cancelled">Cancelled</SelectItem>
            <SelectItem key="rejected">Rejected</SelectItem>
          </Select>
          <Select
            className="w-40"
            label="Period"
            selectedKeys={[period]}
            onChange={(e) => setPeriod(e.target.value as RentalPeriod)}
          >
            {RENTAL_PERIOD_OPTIONS.map((o) => (
              <SelectItem key={o.key}>{o.label}</SelectItem>
            ))}
          </Select>
          <Button variant="flat" onPress={() => refetch()}>
            Refresh
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-8">
          <Spinner />
        </div>
      ) : (
        <Table aria-label="Rental bookings" isStriped>
          <TableHeader>
            <TableColumn>ID</TableColumn>
            <TableColumn>Booker</TableColumn>
            <TableColumn>Dates</TableColumn>
            <TableColumn>Total</TableColumn>
            <TableColumn>Advance</TableColumn>
            <TableColumn>Status</TableColumn>
            <TableColumn>Actions</TableColumn>
          </TableHeader>
          <TableBody emptyContent="No bookings">
            {rows.map((row: any) => {
              const addr = parseRentalDeliveryAddress(row.deliveryAddress);
              const proof = row.proof || {};
              const locationLabel = formatRentalLocationLabel(addr);
              return (
                <TableRow key={row.id}>
                  <TableCell>#{row.id}</TableCell>
                  <TableCell>
                    {proof.bookerName || addr.bookerName || "—"}
                    <br />
                    <span className="text-xs text-gray-500">{proof.bookerPhone || addr.bookerPhone}</span>
                    {locationLabel && (
                      <>
                        <br />
                        <span className="text-xs text-emerald-700 line-clamp-2">{locationLabel}</span>
                      </>
                    )}
                  </TableCell>
                  <TableCell>
                    {formatAppDateTime(row.rentalStartAt)}
                    <br />
                    <span className="text-xs">to {formatAppDateTime(row.rentalEndAt)}</span>
                  </TableCell>
                  <TableCell>₹{row.rentalTotalAmount ?? row.grandtotal ?? 0}</TableCell>
                  <TableCell>₹{row.rentalAdvanceAmount ?? 0}</TableCell>
                  <TableCell>
                    <Chip size="sm" color={STATUS_COLORS[row.rentalStatus] || "default"} variant="flat">
                      {formatStatus(row.rentalStatus)}
                    </Chip>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      <OrderInvoiceActions order={row} size="sm" variant="flat" />
                      {row.rentalStatus === "return_requested" && (
                        <Button
                          size="sm"
                          color="warning"
                          variant="flat"
                          isLoading={busyPickupId === row.id}
                          onPress={async () => {
                            setBusyPickupId(row.id);
                            try {
                              await markPickup({ orderId: row.id }).unwrap();
                              refetch();
                            } finally {
                              setBusyPickupId(null);
                            }
                          }}
                        >
                          Pick up
                        </Button>
                      )}
                      <Button
                        as={Link}
                        to={`/Rental/Bookings/${row.id}`}
                        size="sm"
                        variant="flat"
                        color="primary"
                        className="min-w-0"
                      >
                        View
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
};

export default RentalBookingsList;
