import React from "react";
import { Card, CardBody } from "@nextui-org/react";
import { getRentalItemPhoto } from "../../../../utils/resolveMediaUrl.mjs";
import "../../../../Components/style.scss";

export type RentalCatalogItem = {
  source: string;
  itemId: number;
  name?: string;
  description?: string;
  photo?: string | null;
  photoUrl?: string | null;
  pricePerHour?: number;
  pricePerDay?: number;
  rentalQuantity?: number;
};

function RentalQuantityTag({ quantity }: { quantity: number }) {
  const qty = Math.max(1, Number(quantity) || 1);

  return (
    <span className="inline-flex items-center rounded-lg bg-sky-50 px-2 py-1 text-xs font-medium text-sky-800">
      {qty} {qty === 1 ? "unit" : "units"} available
    </span>
  );
}

function RentalPriceTags({ item }: { item: RentalCatalogItem }) {
  const hasHour = Number(item.pricePerHour) > 0;
  const hasDay = Number(item.pricePerDay) > 0;

  if (!hasHour && !hasDay) {
    return <span className="text-xs text-slate-500">Price on request</span>;
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {hasHour && (
        <span className="inline-flex items-baseline gap-0.5 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
          ₹{item.pricePerHour}
          <span className="font-medium text-emerald-600">/hr</span>
        </span>
      )}
      {hasDay && (
        <span className="inline-flex items-baseline gap-0.5 rounded-lg bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-800">
          ₹{item.pricePerDay}
          <span className="font-medium text-violet-600">/day</span>
        </span>
      )}
    </div>
  );
}

function RentalImagePlaceholder({
  name,
  compact = false,
}: {
  name?: string;
  compact?: boolean;
}) {
  const letter = name?.charAt(0)?.toUpperCase() || "R";

  if (compact) {
    return (
      <div
        className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-50 to-slate-100"
        aria-hidden
      >
        <span className="text-2xl font-bold text-[#6942CB]/35">{letter}</span>
      </div>
    );
  }

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-violet-50 via-white to-slate-50"
      aria-hidden
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-xl font-bold text-[#6942CB] shadow-sm">
        {letter}
      </span>
      <span className="mt-2 text-[11px] font-medium text-slate-400">No photo</span>
    </div>
  );
}

type Props = {
  item: RentalCatalogItem;
  onPress?: () => void;
  showCta?: boolean;
  compact?: boolean;
};

export function RentalItemCard({
  item,
  onPress,
  showCta = true,
  compact = false,
}: Props) {
  const photoSrc = getRentalItemPhoto(item);

  if (compact) {
    return (
      <Card className="Storecard overflow-hidden p-0">
        <CardBody className="p-0">
          <div className="flex gap-3 p-3">
            <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-100">
              {photoSrc ? (
                <img
                  src={photoSrc}
                  alt={item.name || "Rental item"}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <RentalImagePlaceholder name={item.name} compact />
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-[#2d7a30]">
                Rental
              </span>
              <p className="TextMaincolor m-0 truncate text-base font-semibold leading-snug">
                {item.name || "Item"}
              </p>
              {item.description && (
                <p className="m-0 line-clamp-2 text-xs text-slate-500">
                  {item.description}
                </p>
              )}
              <RentalPriceTags item={item} />
              <RentalQuantityTag quantity={item.rentalQuantity ?? 1} />
            </div>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card
      className="Storecard group overflow-hidden p-0 outline-none transition-shadow hover:shadow-lg data-[pressed=true]:scale-[0.99]"
      isPressable={Boolean(onPress)}
      onPress={onPress}
    >
      <CardBody className="p-0">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
          <span className="absolute left-2 top-2 z-10 rounded-lg bg-black/55 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
            Rental
          </span>
          {photoSrc ? (
            <img
              src={photoSrc}
              alt={item.name || "Rental item"}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <RentalImagePlaceholder name={item.name} />
          )}
        </div>

        <div className="flex flex-col gap-2 p-3">
          <div className="min-w-0">
            <h3 className="TextMaincolor m-0 truncate text-[15px] font-semibold leading-snug">
              {item.name || "Item"}
            </h3>
            {item.description && (
              <p className="m-0 mt-0.5 line-clamp-1 text-xs text-slate-500">
                {item.description}
              </p>
            )}
          </div>

          <RentalPriceTags item={item} />
          <RentalQuantityTag quantity={item.rentalQuantity ?? 1} />

          {showCta && (
            <div className="mt-0.5 flex items-center justify-center rounded-xl bg-[#49a84c]/12 py-2.5 text-sm font-semibold text-[#2d7a30] transition-colors group-hover:bg-[#49a84c]/18">
              Book now
              <span className="ml-1 transition-transform group-hover:translate-x-0.5">
                →
              </span>
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
