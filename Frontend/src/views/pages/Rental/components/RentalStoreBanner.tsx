import React from "react";
import { Chip, Image, Spinner } from "@nextui-org/react";
import { useGetStoresByIdQuery } from "../../Store/Service.mjs";
import { resolveMediaUrl } from "../../../../utils/resolveMediaUrl.mjs";
import "../../../../Components/style.scss";

type Props = {
  storeId: number;
  badge?: string;
};

export function RentalStoreBanner({ storeId, badge = "Rental store" }: Props) {
  const { data, isLoading } = useGetStoresByIdQuery(storeId, { skip: !storeId });
  const store = data?.data;

  if (!storeId) return null;

  if (isLoading) {
    return (
      <div className="StorecardHeader rounded-2xl p-6 mb-4 flex justify-center">
        <Spinner size="sm" color="secondary" />
      </div>
    );
  }

  if (!store) return null;

  return (
    <div className="StorecardHeader rounded-2xl overflow-hidden mb-4">
      <div className="flex items-center gap-3 p-3 sm:p-4">
        <Image
          alt={store.storename}
          className="w-[72px] h-[72px] object-cover rounded-xl shrink-0"
          src={resolveMediaUrl(store.storeImage) || undefined}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="maincolor text-base sm:text-lg font-bold truncate m-0">
              {store.storename}
            </p>
            <Chip size="sm" color="secondary" variant="flat" className="font-semibold">
              {badge}
            </Chip>
          </div>
          <p className="textColortimingColor text-xs sm:text-sm mt-1 m-0">
            Open {store.openTime} AM – {store.closeTime} PM
            {store.totalProducts != null ? ` · ${store.totalProducts} products` : ""}
          </p>
          <p className="text-xs text-slate-500 mt-1 m-0">
            Book items by hour or day · advance via Razorpay
          </p>
        </div>
      </div>
    </div>
  );
}
