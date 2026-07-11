import React from "react";
import { Link } from "react-router-dom";
import {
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
import { useGetRentalPaymentsQuery } from "./Service.mjs";
import { RENTAL_PERIOD_OPTIONS, RentalPeriod } from "./periodFilter";
import { formatAppDateTime } from "../../utils/dateTime.mjs";

const RentalPayments = () => {
  const storeId = getCookie("storeId");
  const [period, setPeriod] = React.useState<RentalPeriod>("all");
  const { data, isLoading } = useGetRentalPaymentsQuery(
    { storeId, period: period === "all" ? undefined : period },
    { skip: !storeId }
  );

  const rows = data?.data || [];

  if (!storeId) return <p className="p-4">Store ID required</p>;

  return (
    <div className="p-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">Rental Payments</h1>
        <Select
          className="w-44"
          label="Period"
          selectedKeys={[period]}
          onChange={(e) => setPeriod(e.target.value as RentalPeriod)}
        >
          {RENTAL_PERIOD_OPTIONS.map((o) => (
            <SelectItem key={o.key}>{o.label}</SelectItem>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-8">
          <Spinner />
        </div>
      ) : (
        <Table aria-label="Rental payments" isStriped>
          <TableHeader>
            <TableColumn>Order</TableColumn>
            <TableColumn>Date</TableColumn>
            <TableColumn>Status</TableColumn>
            <TableColumn>Total</TableColumn>
            <TableColumn>Advance</TableColumn>
            <TableColumn>Balance</TableColumn>
          </TableHeader>
          <TableBody emptyContent="No payments">
            {rows.map((row: any) => (
              <TableRow key={row.orderId}>
                <TableCell>
                  <Link to={`/Rental/Bookings/${row.orderId}`} className="text-primary font-semibold">
                    #{row.orderId}
                  </Link>
                </TableCell>
                <TableCell>{formatAppDateTime(row.createdAt)}</TableCell>
                <TableCell>
                  <Chip size="sm" variant="flat">
                    {String(row.rentalStatus || "").replace(/_/g, " ")}
                  </Chip>
                </TableCell>
                <TableCell>₹{row.totalAmount ?? 0}</TableCell>
                <TableCell>₹{row.advanceAmount ?? 0}</TableCell>
                <TableCell>
                  ₹{row.balanceAmount ?? 0}
                  {row.balancePaidAt ? " (paid)" : ""}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
};

export default RentalPayments;
