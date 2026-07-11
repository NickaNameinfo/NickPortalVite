import React from "react";
import { Button, Card, CardBody, Chip } from "@nextui-org/react";
import { formatRentalStatus } from "./rentalStatus";

type StepState = "done" | "current" | "upcoming" | "skipped";

export type StoreFlowStep = {
  key: string;
  title: string;
  description: string;
  state: StepState;
  actions?: React.ReactNode;
  badge?: string;
};

function stepDotClass(state: StepState) {
  if (state === "done") return "bg-emerald-500 text-white";
  if (state === "current") return "bg-[#6942CB] text-white ring-4 ring-[#6942CB]/20";
  return "bg-slate-200 text-slate-500";
}

export function buildStoreFlowSteps(opts: {
  status: string;
  balancePaid: boolean;
  damageAmt: number;
  damagePaid: boolean;
  returnDetails?: any;
  handlers: {
    onApprove: () => void;
    onReject: () => void;
    onMarkActive: () => void;
    onMarkReturnPickup: () => void;
    onMarkReturned: () => void;
    onRecordBalance: () => void;
    onRecordDamagePay: () => void;
    onMarkComplete: () => void;
  };
  loading: {
    approving?: boolean;
    activating?: boolean;
    pickingUp?: boolean;
    completing?: boolean;
  };
}): StoreFlowStep[] {
  const s = String(opts.status || "").toLowerCase().trim();
  const order = [
    "pending_approval",
    "confirmed",
    "handover_pending",
    "active",
    "return_requested",
    "return_pickup",
    "returned",
    "completed",
  ];
  const idx = order.indexOf(s);
  const stateFor = (stepKey: string): StepState => {
    const stepIdx = order.indexOf(stepKey);
    if (s === "cancelled" || s === "rejected") return "skipped";
    if (s === "completed") return "done";
    if (stepIdx < idx) return "done";
    if (stepIdx === idx) return "current";
    return "upcoming";
  };

  const steps: StoreFlowStep[] = [
    {
      key: "pending_approval",
      title: "Review booking",
      description: "Check ID proof and approve or reject the rental request.",
      state: stateFor("pending_approval"),
      actions:
        s === "pending_approval" ? (
          <div className="flex flex-wrap gap-2">
            <Button
              color="success"
              size="sm"
              isLoading={opts.loading.approving}
              onPress={opts.handlers.onApprove}
            >
              Approve booking
            </Button>
            <Button color="danger" variant="flat" size="sm" onPress={opts.handlers.onReject}>
              Reject
            </Button>
          </div>
        ) : undefined,
    },
    {
      key: "confirmed",
      title: "Hand over item",
      description: "Submit handover proof once the customer collects the item.",
      state: stateFor("confirmed"),
      actions:
        s === "confirmed" ? (
          <Button color="primary" size="sm" isLoading={opts.loading.activating} onPress={opts.handlers.onMarkActive}>
            Submit handover
          </Button>
        ) : undefined,
    },
    {
      key: "handover_pending",
      title: "Customer confirmation",
      description:
        "Handover submitted. The customer must confirm receipt in My Rentals / Orders before the rental becomes active.",
      state: stateFor("handover_pending"),
      badge: s === "handover_pending" ? "Waiting for customer" : undefined,
    },
    {
      key: "active",
      title: "Rental in progress",
      description:
        "Customer confirmed receipt. They can extend or request return from My Rentals — including early return before the booked end date.",
      state: stateFor("active"),
      badge: s === "active" ? "In progress" : undefined,
    },
    {
      key: "return_requested",
      title: "Return requested",
      description: opts.returnDetails?.earlyReturn
        ? "Customer requested an early return. Arrange pickup from their location."
        : "Customer requested return pickup. Collect the item from them.",
      state: stateFor("return_requested"),
      badge: opts.returnDetails?.earlyReturn ? "Early return" : undefined,
      actions:
        s === "return_requested" ? (
          <Button
            color="warning"
            size="sm"
            isLoading={opts.loading.pickingUp}
            onPress={opts.handlers.onMarkReturnPickup}
          >
            Return picked up
          </Button>
        ) : undefined,
    },
    {
      key: "return_pickup",
      title: "Item in transit",
      description: "Item picked up. Inspect condition when it arrives at the store.",
      state: stateFor("return_pickup"),
      actions:
        s === "return_pickup" ? (
          <Button color="primary" variant="flat" size="sm" onPress={opts.handlers.onMarkReturned}>
            Receive & inspect item
          </Button>
        ) : undefined,
    },
    {
      key: "returned",
      title: "Inspect & settle",
      description: "Record balance/damage payments, then close the rental.",
      state: stateFor("returned"),
      actions:
        s === "returned" ? (
          <div className="flex flex-wrap gap-2">
            {!opts.balancePaid && (
              <Button color="default" variant="bordered" size="sm" onPress={opts.handlers.onRecordBalance}>
                Record balance payment
              </Button>
            )}
            {opts.damageAmt > 0 && !opts.damagePaid && (
              <Button color="danger" variant="flat" size="sm" onPress={opts.handlers.onRecordDamagePay}>
                Record damage payment
              </Button>
            )}
            <Button
              color="success"
              size="sm"
              isLoading={opts.loading.completing}
              isDisabled={opts.damageAmt > 0 && !opts.damagePaid}
              onPress={opts.handlers.onMarkComplete}
            >
              Confirm return & close
            </Button>
          </div>
        ) : undefined,
    },
    {
      key: "completed",
      title: "Rental closed",
      description: "Booking completed. No further action needed.",
      state: stateFor("completed"),
    },
  ];

  return steps;
}

export function RentalStoreActionFlow({ steps }: { steps: StoreFlowStep[] }) {
  const visible = steps.filter((st) => st.state !== "skipped");
  if (!visible.length) return null;

  return (
    <Card className="mb-4 border border-slate-200 shadow-sm">
      <CardBody className="p-3 sm:p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 m-0 mb-1">
          Store actions
        </p>
        <p className="text-sm text-slate-600 m-0 mb-4">
          Follow each step in order. Return starts only when the customer requests it.
        </p>
        <ol className="m-0 p-0 list-none space-y-0">
          {visible.map((step, i) => (
            <li key={step.key} className="flex gap-3">
              <div className="flex flex-col items-center pt-0.5">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${stepDotClass(step.state)}`}
                >
                  {step.state === "done" ? "✓" : i + 1}
                </span>
                {i < visible.length - 1 && (
                  <span
                    className={`w-px flex-1 min-h-[20px] mt-1 ${
                      step.state === "done" ? "bg-emerald-300" : "bg-slate-200"
                    }`}
                  />
                )}
              </div>
              <div className={`pb-4 flex-1 min-w-0 ${step.state === "upcoming" ? "opacity-55" : ""}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <p
                    className={`text-sm font-semibold m-0 ${
                      step.state === "current" ? "text-[#6942CB]" : "text-slate-900"
                    }`}
                  >
                    {step.title}
                  </p>
                  {step.state === "current" && (
                    <Chip size="sm" color="secondary" variant="flat" className="h-5">
                      Current
                    </Chip>
                  )}
                  {step.badge && (
                    <Chip size="sm" color="warning" variant="flat" className="h-5">
                      {step.badge}
                    </Chip>
                  )}
                  {step.state === "done" && (
                    <Chip size="sm" color="success" variant="flat" className="h-5">
                      {formatRentalStatus(step.key)}
                    </Chip>
                  )}
                </div>
                <p className="text-xs text-slate-600 m-0 mt-1 leading-relaxed">{step.description}</p>
                {step.state === "current" && step.actions && (
                  <div className="mt-3">{step.actions}</div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}
