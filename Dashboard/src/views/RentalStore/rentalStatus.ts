export function formatRentalStatus(status: string) {
  if (!status) return "Pending";
  return String(status)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function normalizeRentalStatus(status: string) {
  const s = String(status || "").toLowerCase();
  if (["picked_up", "in_use"].includes(s)) return "active";
  if (["closed"].includes(s)) return "completed";
  if (["pending", "pending_proofs", "pending_payment"].includes(s)) return "pending_approval";
  return s;
}

export const RENTAL_STATUS_STYLES: Record<
  string,
  { dot: string; line: string; label: string }
> = {
  pending_approval: {
    dot: "bg-amber-500",
    line: "bg-amber-300",
    label: "text-amber-700",
  },
  confirmed: {
    dot: "bg-[#6942CB]",
    line: "bg-[#6942CB]/40",
    label: "text-[#6942CB]",
  },
  handover_pending: {
    dot: "bg-amber-500",
    line: "bg-amber-300",
    label: "text-amber-700",
  },
  active: {
    dot: "bg-sky-500",
    line: "bg-sky-300",
    label: "text-sky-700",
  },
  return_requested: {
    dot: "bg-orange-500",
    line: "bg-orange-300",
    label: "text-orange-700",
  },
  return_pickup: {
    dot: "bg-violet-500",
    line: "bg-violet-300",
    label: "text-violet-700",
  },
  returned: {
    dot: "bg-teal-500",
    line: "bg-teal-300",
    label: "text-teal-700",
  },
  completed: {
    dot: "bg-emerald-500",
    line: "bg-emerald-300",
    label: "text-emerald-700",
  },
  balance_paid: {
    dot: "bg-[#6942CB]",
    line: "bg-[#6942CB]/40",
    label: "text-[#6942CB]",
  },
  damage_paid: {
    dot: "bg-rose-500",
    line: "bg-rose-300",
    label: "text-rose-700",
  },
  cancelled: {
    dot: "bg-red-500",
    line: "bg-red-300",
    label: "text-red-700",
  },
  rejected: {
    dot: "bg-red-500",
    line: "bg-red-300",
    label: "text-red-700",
  },
};

const DEFAULT_STATUS_STYLE = {
  dot: "bg-slate-300",
  line: "bg-slate-200",
  label: "text-slate-500",
};

/** Resolve store flow status (handles stale cache if return was requested). */
export function resolveStoreFlowStatus(orderStatus: string, returnDetails?: any) {
  const s = String(orderStatus || "").toLowerCase().trim();
  if (s === "active" && returnDetails?.requestedReturnAt) {
    return "return_requested";
  }
  return s;
}

export function rentalStatusStyles(status: string) {
  return RENTAL_STATUS_STYLES[normalizeRentalStatus(status)] || DEFAULT_STATUS_STYLE;
}
