import React from "react";
import { Button } from "@nextui-org/react";
import {
  formatRentalLocationLabel,
  getRentalLocationMapsUrl,
  hasRentalDeliveryLocation,
  parseRentalDeliveryAddress,
} from "../../../../utils/rentalLocation.mjs";

type Props = {
  deliveryAddress: unknown;
  title?: string;
};

export function RentalDeliveryLocationView({
  deliveryAddress,
  title = "Delivery / pickup location",
}: Props) {
  const addr = parseRentalDeliveryAddress(deliveryAddress);
  if (!hasRentalDeliveryLocation(addr)) return null;

  const label = formatRentalLocationLabel(addr);
  const mapsUrl = getRentalLocationMapsUrl(addr);

  return (
    <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2.5 text-sm">
      <p className="text-xs text-slate-500 m-0 mb-1">{title}</p>
      <p className="font-medium TextMaincolor m-0">{label || "Location shared"}</p>
      {mapsUrl && (
        <Button
          as="a"
          href={mapsUrl}
          target="_blank"
          rel="noreferrer"
          size="sm"
          color="secondary"
          variant="flat"
          className="mt-2 h-7 min-h-7"
        >
          Open in Maps
        </Button>
      )}
    </div>
  );
}
