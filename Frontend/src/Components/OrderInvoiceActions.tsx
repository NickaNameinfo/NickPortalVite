import React from "react";
import { Button } from "@nextui-org/react";
import { toast } from "react-toastify";
import { getAuthHeaders } from "../utils/authHelper.mjs";
import { printOrderInvoice } from "../utils/orderInvoicePrint.mjs";

type Props = {
  order: any;
  store?: any;
  size?: "sm" | "md";
  variant?: "flat" | "bordered" | "light";
  className?: string;
};

export function OrderInvoiceActions({
  order,
  store,
  size = "sm",
  variant = "flat",
  className = "",
}: Props) {
  const [busy, setBusy] = React.useState(false);

  const opts = React.useMemo(
    () => ({
      store,
      storeId: order?.storeId,
      headers: getAuthHeaders(),
    }),
    [order?.storeId, store]
  );

  const onPrint = async () => {
    setBusy(true);
    try {
      await printOrderInvoice(order, opts);
    } catch (e: any) {
      toast.error(e?.message || "Could not open invoice for printing");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`flex flex-wrap gap-1 ${className}`}>
      <Button
        size={size}
        variant={variant}
        color="primary"
        className="min-w-0 h-7 text-xs"
        isLoading={busy}
        isDisabled={busy}
        onPress={onPrint}
      >
        Print
      </Button>
    </div>
  );
}
