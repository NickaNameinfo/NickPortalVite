import React from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, CardBody, Chip, Spinner } from "@nextui-org/react";
import { getResolvedUserId } from "../../../utils/authHelper.mjs";
import { useGetCustomerRentalsQuery } from "../Store/Service.mjs";
import { RentalStoreInfoBar } from "./components/RentalStoreInfoBar";
import {
  formatRentalStatus,
  rentalStatusColor,
} from "./components/rentalStatus";
import "../../../Components/style.scss";

import {
  formatAppDateTimeShort,
} from "../../../utils/dateTime.mjs";

function formatInr(amount: number) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function RentalBookingCard({
  row,
  onPress,
  isLast,
}: {
  row: any;
  onPress: () => void;
  isLast?: boolean;
}) {
  const total = Number(row?.rentalTotalAmount ?? row?.grandtotal ?? 0);
  const advance = Number(row?.rentalAdvanceAmount ?? 0);
  const balance = Number(row?.rentalBalanceAmount ?? 0);

  return (
    <div className="relative flex gap-3 w-full">
      {/* Vertical timeline rail */}
      <div className="flex flex-col items-center w-5 shrink-0 pt-4">
        <span className="w-3 h-3 rounded-full bg-[#6942CB] ring-4 ring-[#6942CB]/15 shrink-0" />
        {!isLast && <span className="w-0.5 flex-1 bg-[#6942CB]/20 min-h-[12px] mt-1" />}
      </div>

      <Card
        className="Storecard cursor-pointer flex-1 min-w-0 mb-3"
        isPressable
        onPress={onPress}
      >
        <CardBody className="p-0 overflow-hidden">
          {/* Top: id + status */}
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-100 bg-slate-50/60">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <p className="font-semibold TextMaincolor text-sm m-0">
                Booking #{row.id}
              </p>
              <Chip
                size="sm"
                variant="flat"
                color={rentalStatusColor(row.rentalStatus)}
                classNames={{
                  base: "capitalize h-5 min-h-5",
                  content: "text-[10px] px-1 font-semibold",
                }}
              >
                {formatRentalStatus(row.rentalStatus)}
              </Chip>
            </div>
            <span className="text-xs text-primary font-semibold shrink-0">View →</span>
          </div>
          {String(row.rentalStatus || "") === "handover_pending" && (
            <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-900">
              Confirm receipt to activate this rental
            </div>
          )}

          {/* Middle: dates — vertical label + value */}
          <div className="px-3 py-2.5 border-b border-slate-100">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 m-0 mb-1.5">
              Rental period
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 text-xs text-slate-700">
              <span className="font-medium TextMaincolor">{formatAppDateTimeShort(row.rentalStartAt)}</span>
              <span className="hidden sm:inline text-slate-400">→</span>
              <span className="sm:hidden text-slate-400 text-[10px]">to</span>
              <span className="font-medium TextMaincolor">{formatAppDateTimeShort(row.rentalEndAt)}</span>
            </div>
          </div>

          {/* Bottom: payment — 3 columns */}
          <div className="grid grid-cols-3 divide-x divide-slate-100">
            <div className="px-2 py-2.5 text-center sm:px-3">
              <p className="text-[10px] text-slate-500 m-0 mb-0.5">Total</p>
              <p className="text-sm font-bold Pricecolor m-0">{formatInr(total)}</p>
            </div>
            <div className="px-2 py-2.5 text-center sm:px-3">
              <p className="text-[10px] text-slate-500 m-0 mb-0.5">Advance</p>
              <p className="text-sm font-semibold text-[#6942CB] m-0">{formatInr(advance)}</p>
            </div>
            <div className="px-2 py-2.5 text-center sm:px-3">
              <p className="text-[10px] text-slate-500 m-0 mb-0.5">Pickup</p>
              <p className="text-sm font-semibold TextMaincolor m-0">{formatInr(balance)}</p>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

const MyRentals = () => {
  const navigate = useNavigate();
  const userId = getResolvedUserId();
  const { data, isLoading, refetch, isFetching } = useGetCustomerRentalsQuery(
    Number(userId),
    { skip: !userId, refetchOnMountOrArgChange: true }
  );
  const rows = data?.data || [];

  if (!userId) {
    return (
      <div className="w-full p-4">
        <Card className="Storecard p-8 text-center max-w-md mx-auto">
          <CardBody>
            <p className="text-slate-600 m-0">Please login to view your rentals.</p>
            <Button className="mt-4" color="primary" variant="flat" onPress={() => navigate("/")}>
              Go home
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0">
      <RentalStoreInfoBar
        storeId={0}
        title="My rentals"
        subtitle="Track bookings, payments, and pickup status"
        className="ring-2 ring-violet-200/60"
        actions={
          <>
            <Button
              size="sm"
              variant="flat"
              color="primary"
              onPress={() => refetch()}
              isDisabled={isFetching}
            >
              {isFetching ? <Spinner size="sm" color="current" /> : "Refresh"}
            </Button>
            <Button
              size="sm"
              variant="bordered"
              className="border-[#6942CB]/40 text-[#6942CB] font-medium"
              onPress={() => navigate("/RentalStores")}
            >
              Browse stores
            </Button>
          </>
        }
      />

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner color="primary" />
        </div>
      ) : rows.length === 0 ? (
        <Card className="Storecard p-8 text-center w-full">
          <CardBody className="gap-3">
            <p className="TextMaincolor font-medium m-0">No rental bookings yet</p>
            <p className="text-sm text-slate-500 m-0">
              Browse rental stores and book items by the hour or day.
            </p>
            <Button
              className="mt-2"
              color="primary"
              variant="flat"
              onPress={() => navigate("/RentalStores")}
            >
              Find rental stores
            </Button>
          </CardBody>
        </Card>
      ) : (
        <div className="w-full">
          <div className="flex items-center justify-between mb-3 px-1">
            <p className="text-sm font-semibold TextMaincolor m-0">
              {rows.length} booking{rows.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="w-full pb-2">
            {rows.map((row: any, idx: number) => (
              <RentalBookingCard
                key={row.id}
                row={row}
                isLast={idx === rows.length - 1}
                onPress={() => navigate(`/Rentals/${row.id}`)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MyRentals;
