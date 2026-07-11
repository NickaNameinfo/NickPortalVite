import React from "react";
import { Button, Card, CardBody } from "@nextui-org/react";
import {
  formatRentalLocationLabel,
  getRentalLocationMapsUrl,
  hasRentalDeliveryLocation,
  parseRentalDeliveryAddress,
} from "./rentalLocation";

type Props = {
  deliveryAddress: unknown;
  title?: string;
  className?: string;
};

export function RentalDeliveryLocationCard({
  deliveryAddress,
  title = "Delivery / pickup location",
  className = "mb-3 border border-slate-200 shadow-sm",
}: Props) {
  const addr = parseRentalDeliveryAddress(deliveryAddress);
  if (!hasRentalDeliveryLocation(addr)) return null;

  const label = formatRentalLocationLabel(addr);
  const mapsUrl = getRentalLocationMapsUrl(addr);
  const modeLabel =
    addr.locationMode === "gps"
      ? "Current location"
      : addr.locationMode === "maps"
        ? "Google Maps"
        : "Address";

  return (
    <Card className={className}>
      <CardBody className="p-3 sm:p-4 gap-2">
        <p className="text-sm font-semibold text-slate-900 m-0">{title}</p>
        <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-sm">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 m-0 mb-1">
            {modeLabel}
          </p>
          <p className="font-medium text-slate-900 m-0">{label || "Location shared"}</p>
          {addr.locationMode !== "address" &&
            Number.isFinite(Number(addr.latitude)) &&
            Number.isFinite(Number(addr.longitude)) && (
            <p className="text-xs text-slate-500 m-0 mt-1">
              Coordinates: {Number(addr.latitude).toFixed(5)}, {Number(addr.longitude).toFixed(5)}
            </p>
          )}
        </div>
        {mapsUrl && (
          <Button
            as="a"
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            size="sm"
            color="primary"
            variant="flat"
            className="self-start"
          >
            Open in Google Maps
          </Button>
        )}
      </CardBody>
    </Card>
  );
}
