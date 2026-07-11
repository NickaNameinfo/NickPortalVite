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

/** Distinct timeline / step colors per rental status. */
export const RENTAL_STATUS_STYLES: Record<
  string,
  { dot: string; line: string; label: string; ring: string; stepBg: string }
> = {
  pending_approval: {
    dot: "bg-amber-500",
    line: "bg-amber-300",
    label: "text-amber-700",
    ring: "ring-amber-400/40",
    stepBg: "bg-amber-500",
  },
  confirmed: {
    dot: "bg-[#6942CB]",
    line: "bg-[#6942CB]/40",
    label: "text-[#6942CB]",
    ring: "ring-[#6942CB]/30",
    stepBg: "bg-[#6942CB]",
  },
  handover_pending: {
    dot: "bg-amber-500",
    line: "bg-amber-300",
    label: "text-amber-700",
    ring: "ring-amber-400/40",
    stepBg: "bg-amber-500",
  },
  active: {
    dot: "bg-sky-500",
    line: "bg-sky-300",
    label: "text-sky-700",
    ring: "ring-sky-400/40",
    stepBg: "bg-sky-500",
  },
  return_requested: {
    dot: "bg-orange-500",
    line: "bg-orange-300",
    label: "text-orange-700",
    ring: "ring-orange-400/40",
    stepBg: "bg-orange-500",
  },
  return_pickup: {
    dot: "bg-violet-500",
    line: "bg-violet-300",
    label: "text-violet-700",
    ring: "ring-violet-400/40",
    stepBg: "bg-violet-500",
  },
  returned: {
    dot: "bg-teal-500",
    line: "bg-teal-300",
    label: "text-teal-700",
    ring: "ring-teal-400/40",
    stepBg: "bg-teal-500",
  },
  completed: {
    dot: "bg-emerald-500",
    line: "bg-emerald-300",
    label: "text-emerald-700",
    ring: "ring-emerald-400/40",
    stepBg: "bg-emerald-500",
  },
  balance_paid: {
    dot: "bg-[#6942CB]",
    line: "bg-[#6942CB]/40",
    label: "text-[#6942CB]",
    ring: "ring-[#6942CB]/30",
    stepBg: "bg-[#6942CB]",
  },
  damage_paid: {
    dot: "bg-rose-500",
    line: "bg-rose-300",
    label: "text-rose-700",
    ring: "ring-rose-400/40",
    stepBg: "bg-rose-500",
  },
  cancelled: {
    dot: "bg-red-500",
    line: "bg-red-300",
    label: "text-red-700",
    ring: "ring-red-400/40",
    stepBg: "bg-red-500",
  },
  rejected: {
    dot: "bg-red-500",
    line: "bg-red-300",
    label: "text-red-700",
    ring: "ring-red-400/40",
    stepBg: "bg-red-500",
  },
};

const DEFAULT_STATUS_STYLE = {
  dot: "bg-slate-300",
  line: "bg-slate-200",
  label: "text-slate-500",
  ring: "ring-slate-300/40",
  stepBg: "bg-slate-300",
};

export function rentalStatusStyles(status: string) {
  return RENTAL_STATUS_STYLES[normalizeRentalStatus(status)] || DEFAULT_STATUS_STYLE;
}

export function rentalStatusColor(
  status: string
): "default" | "primary" | "secondary" | "success" | "warning" | "danger" {
  const s = String(status || "").toLowerCase();
  if (["completed", "closed"].includes(s)) return "success";
  if (["returned"].includes(s)) return "secondary";
  if (["return_requested", "return_pickup"].includes(s)) return "warning";
  if (["handover_pending"].includes(s)) return "warning";
  if (["confirmed", "active", "picked_up", "in_use", "balance_paid"].includes(s)) return "primary";
  if (["pending_approval", "pending"].includes(s)) return "warning";
  if (["cancelled", "rejected", "damage_paid"].includes(s)) return "danger";
  return "default";
}

export const RENTAL_BOOKING_PIPELINE = [
  "pending_approval",
  "confirmed",
  "handover_pending",
  "active",
] as const;

export const RENTAL_RETURN_PIPELINE = [
  "return_requested",
  "return_pickup",
  "returned",
  "completed",
] as const;

export function rentalPipelineIndex(status: string, pipeline: readonly string[]) {
  const s = normalizeRentalStatus(status);
  if (["cancelled", "rejected"].includes(s)) return -1;
  if (s === "completed") return pipeline.length - 1;
  const idx = pipeline.indexOf(s as (typeof pipeline)[number]);
  if (idx >= 0) return idx;
  if (s === "active" && pipeline.includes("active" as never)) {
    return pipeline.indexOf("active" as never);
  }
  if (["return_requested", "return_pickup", "returned"].includes(s)) {
    const returnIdx = RENTAL_RETURN_PIPELINE.indexOf(s as (typeof RENTAL_RETURN_PIPELINE)[number]);
    if (returnIdx >= 0 && pipeline === RENTAL_RETURN_PIPELINE) return returnIdx;
  }
  return 0;
}
