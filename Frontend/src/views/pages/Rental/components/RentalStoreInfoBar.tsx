import React from "react";
import { useGetRentalSettingsQuery } from "../../Store/Service.mjs";
import "../../../../Components/style.scss";

function buildMetaLine(
  itemCount: number,
  advance: number,
  filteredCount?: number,
  searchActive?: boolean
): string {
  const parts: string[] = [];
  if (searchActive && filteredCount !== undefined) {
    parts.push(
      `${filteredCount} of ${itemCount} item${itemCount === 1 ? "" : "s"}`
    );
  } else if (itemCount > 0) {
    parts.push(`${itemCount} item${itemCount === 1 ? "" : "s"}`);
  }
  parts.push("Hourly or daily");
  parts.push(`${advance}% advance online`);
  parts.push("Balance at pickup");
  return parts.join(" · ");
}

type Props = {
  storeId: number;
  itemCount?: number;
  filteredCount?: number;
  searchActive?: boolean;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  search?: React.ReactNode;
  className?: string;
};

export function RentalStoreInfoBar({
  storeId,
  itemCount = 0,
  filteredCount,
  searchActive = false,
  title,
  subtitle,
  actions,
  search,
  className = "",
}: Props) {
  const { data } = useGetRentalSettingsQuery(storeId, { skip: !storeId });
  const settings = data?.data;
  const advance = Number(settings?.rentalAdvancePercent) || 30;
  const metaLine =
    !subtitle && title
      ? buildMetaLine(itemCount, advance, filteredCount, searchActive)
      : null;

  return (
    <div
      className={`StorecardHeader rounded-2xl p-4 mb-4 mt-2 ring-1 ring-violet-200/40 ${className}`}
    >
      <div className="flex flex-col gap-4">
        {(title || subtitle || metaLine || actions) && (
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1">
              {title && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex shrink-0 items-center rounded-lg bg-[#49a84c]/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#2d7a30]">
                    Rental
                  </span>
                  <h1 className="text-xl font-bold text-black m-0">{title}</h1>
                </div>
              )}
              {subtitle && (
                <p className="text-sm text-slate-600 mt-1.5 m-0">{subtitle}</p>
              )}
              {metaLine && (
                <p className="text-sm text-slate-500 mt-1.5 m-0">{metaLine}</p>
              )}
            </div>
            {actions && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {actions}
              </div>
            )}
          </div>
        )}

        {search && (
          <div className="flex flex-wrap items-end gap-3">{search}</div>
        )}
      </div>
    </div>
  );
}
