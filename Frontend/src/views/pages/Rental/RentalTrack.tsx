import React from "react";
import { Link, useParams } from "react-router-dom";
import {
  Button,
  Card,
  CardBody,
  Chip,
  Image,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Spinner,
  Textarea,
  useDisclosure,
} from "@nextui-org/react";
import { toast } from "react-toastify";
import { infoData } from "../../../configData";
import {
  useAddPyamentMutation,
  useCancelRentalBookingMutation,
  useConfirmRentalHandoverMutation,
  useExtendRentalBookingMutation,
  useGetRentalBookingQuery,
  useQuoteRentalExtensionMutation,
  useRequestRentalReturnMutation,
} from "../Store/Service.mjs";
import { getResolvedUserId } from "../../../utils/authHelper.mjs";
import {
  formatRentalStatus,
  rentalStatusColor,
  rentalStatusStyles,
  RENTAL_BOOKING_PIPELINE,
  RENTAL_RETURN_PIPELINE,
  rentalPipelineIndex,
} from "./components/rentalStatus";
import { getRentalItemPhoto } from "../../../utils/resolveMediaUrl.mjs";
import {
  datetimeLocalToOffsetIso,
  formatAppDateTime,
  parseApiDate,
  toDatetimeLocalValue,
} from "../../../utils/dateTime.mjs";
import { RentalDeliveryLocationView } from "./components/RentalDeliveryLocationView";
import { OrderInvoiceActions } from "../../../Components/OrderInvoiceActions";
import "../../../Components/style.scss";

function ProgressStepper({
  pipeline,
  currentStep,
  title,
  subtitle,
  actions,
}: {
  pipeline: readonly string[];
  currentStep: number;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <Card className="Storecard mb-4">
      <CardBody className="gap-4 p-4 sm:p-5">
        <div>
          <p className="text-sm font-semibold TextMaincolor m-0">{title}</p>
          {subtitle && (
            <p className="text-xs text-slate-600 m-0 mt-1 leading-relaxed">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center justify-between gap-1 sm:gap-2">
          {pipeline.map((step, idx) => {
            const done = idx <= currentStep;
            const active = idx === currentStep;
            const stepStyle = rentalStatusStyles(step);
            return (
              <React.Fragment key={step}>
                <div className="flex flex-col items-center flex-1 min-w-0">
                  <span
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      done
                        ? `${stepStyle.stepBg} text-white shadow-sm`
                        : "bg-slate-100 text-slate-400 border border-slate-200"
                    } ${active ? `ring-2 ring-offset-2 ${stepStyle.ring}` : ""}`}
                  >
                    {idx + 1}
                  </span>
                  <span
                    className={`text-[10px] sm:text-xs mt-2 text-center leading-tight capitalize ${
                      done ? `${stepStyle.label} font-medium` : "text-slate-400"
                    }`}
                  >
                    {formatRentalStatus(step)}
                  </span>
                </div>
                {idx < pipeline.length - 1 && (
                  <div
                    className={`h-0.5 flex-1 min-w-[12px] mb-6 rounded-full ${
                      idx < currentStep ? rentalStatusStyles(pipeline[idx]).line : "bg-slate-200"
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
        {actions && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">{actions}</div>
        )}
      </CardBody>
    </Card>
  );
}

function formatInr(amount: number) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function rentalDurationLabel(startAt?: string | null, endAt?: string | null) {
  if (!startAt || !endAt) return null;
  const start = parseApiDate(startAt);
  const end = parseApiDate(endAt);
  if (!start || !end) return null;
  const hours = (end.getTime() - start.getTime()) / 3600000;
  if (hours < 24) return `${Math.round(hours)} hour${hours === 1 ? "" : "s"}`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"}`;
}

const RentalTrack = () => {
  const { orderId } = useParams();
  const id = Number(orderId);
  const userId = getResolvedUserId();
  const cancelModal = useDisclosure();
  const returnModal = useDisclosure();
  const extendModal = useDisclosure();
  const [returnNote, setReturnNote] = React.useState("");
  const [extendEndAt, setExtendEndAt] = React.useState("");
  const [extendQuote, setExtendQuote] = React.useState<any>(null);
  const [payingExtend, setPayingExtend] = React.useState(false);
  const [scriptLoaded, setScriptLoaded] = React.useState(false);
  const { data, isLoading, refetch } = useGetRentalBookingQuery(
    { orderId: id, custId: Number(userId) },
    { skip: !id || !userId, refetchOnMountOrArgChange: true }
  );
  const [cancelBooking, { isLoading: cancelling }] = useCancelRentalBookingMutation();
  const [confirmHandover, { isLoading: confirmingHandover }] = useConfirmRentalHandoverMutation();
  const [requestReturn, { isLoading: requestingReturn }] = useRequestRentalReturnMutation();
  const [quoteExtension, { isLoading: quotingExtend }] = useQuoteRentalExtensionMutation();
  const [extendBooking] = useExtendRentalBookingMutation();
  const [addPayment] = useAddPyamentMutation();

  React.useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => setScriptLoaded(true);
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, []);

  const minExtendEnd = React.useMemo(() => {
    const d = parseApiDate(data?.data?.order?.rentalEndAt);
    if (!d) return toDatetimeLocalValue(new Date());
    const next = new Date(d);
    next.setHours(next.getHours() + 1);
    return toDatetimeLocalValue(next);
  }, [data?.data?.order?.rentalEndAt]);

  if (!id) {
    return <div className="p-4 text-slate-500">Booking not found.</div>;
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner color="secondary" size="lg" />
      </div>
    );
  }

  const order = data?.data?.order;
  const proof = data?.data?.proof;
  const returnDetails = data?.data?.returnDetails;
  const events = data?.data?.events || [];
  const itemName = data?.data?.itemName;
  const itemPhoto = getRentalItemPhoto({ photo: data?.data?.itemPhoto });

  if (!order) {
    return (
      <div className="p-8 text-center max-w-lg mx-auto">
        <p className="text-slate-600 mb-4">Could not load this rental booking.</p>
        <Button as={Link} to="/Rentals" variant="flat" color="secondary">
          ← Back to my rentals
        </Button>
      </div>
    );
  }

  const status = String(order.rentalStatus || "");
  const canCancel = ["pending_approval", "confirmed"].includes(status);
  const canConfirmHandover = status === "handover_pending";
  const canRequestReturn = status === "active";
  const canExtend = status === "active";
  const returnRequested = ["return_requested", "return_pickup", "returned", "completed"].includes(status);
  const inReturnPhase = ["return_requested", "return_pickup", "returned"].includes(status);
  const bookingStep = rentalPipelineIndex(status, RENTAL_BOOKING_PIPELINE);
  const returnStep = rentalPipelineIndex(status, RENTAL_RETURN_PIPELINE);
  const isTerminal = ["cancelled", "rejected", "completed", "closed"].includes(status.toLowerCase());
  const rentalEnd = parseApiDate(order.rentalEndAt);
  const isBeforeEndDate = rentalEnd ? new Date() < rentalEnd : false;
  const msUntilEnd = rentalEnd ? rentalEnd.getTime() - Date.now() : null;
  const withinOneDayOfEnd =
    rentalEnd != null &&
    msUntilEnd != null &&
    msUntilEnd > 0 &&
    msUntilEnd <= 24 * 60 * 60 * 1000;
  const showEndSoonReminder = canExtend && !inReturnPhase && withinOneDayOfEnd;
  const total = Number(order.rentalTotalAmount ?? order.grandtotal ?? 0);
  const advance = Number(order.rentalAdvanceAmount ?? 0);
  const balance = Number(order.rentalBalanceAmount ?? 0);
  const damageAmt = Number(order.rentalDamageAmount ?? returnDetails?.damageAmount ?? 0);
  const balancePaid = !!order.rentalBalancePaidAt;
  const damagePaid = !!returnDetails?.damagePaidAt;
  const duration = rentalDurationLabel(order.rentalStartAt, order.rentalEndAt);

  const onCancel = async () => {
    try {
      await cancelBooking({ orderId: id, custId: Number(userId) }).unwrap();
      cancelModal.onClose();
      toast.success("Booking cancelled");
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not cancel");
    }
  };

  const onConfirmHandover = async () => {
    try {
      await confirmHandover({ orderId: id, custId: Number(userId) }).unwrap();
      toast.success("Receipt confirmed — your rental is now active");
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not confirm receipt");
    }
  };

  const onRequestReturn = async () => {
    try {
      await requestReturn({
        orderId: id,
        custId: Number(userId),
        note: returnNote.trim() || "Customer requested return pickup",
      }).unwrap();
      returnModal.onClose();
      setReturnNote("");
      toast.success("Return pickup requested");
      refetch();
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not request return");
    }
  };

  const onGetExtendQuote = async () => {
    if (!extendEndAt) {
      toast.error("Select new end date");
      return;
    }
    try {
      const res = await quoteExtension({
        orderId: id,
        newEndAt: datetimeLocalToOffsetIso(extendEndAt),
      }).unwrap();
      if (!res?.data?.serviceable) {
        toast.error(res?.data?.reason || "Cannot extend for these dates");
        setExtendQuote(null);
        return;
      }
      setExtendQuote(res.data);
    } catch (e: any) {
      toast.error(e?.data?.message || "Could not get extension quote");
    }
  };

  const onPayExtension = async () => {
    if (!extendQuote?.serviceable || !scriptLoaded) {
      toast.error("Get extension quote first");
      return;
    }
    const activeUserId = getResolvedUserId();
    if (!activeUserId) {
      toast.error("Please log in again");
      return;
    }
    setPayingExtend(true);
    try {
      const advanceAmount = Number(extendQuote.extensionAdvance) || 0;
      const paymentResult = await addPayment({
        amount: advanceAmount,
        currency: "INR",
        order_id: activeUserId,
        payment_capture: 1,
      }).unwrap();
      if (!paymentResult?.success || !paymentResult?.data?.id) {
        toast.error("Failed to start payment");
        setPayingExtend(false);
        return;
      }
      const options = {
        key: infoData.razorpayKey,
        amount: paymentResult.data.amount,
        currency: paymentResult.data.currency,
        order_id: paymentResult.data.id,
        name: itemName || "Rental extension",
        description: `Extension advance (${extendQuote.advancePercent || 30}%)`,
        handler: async (response: any) => {
          const paymentId = response?.razorpay_payment_id;
          if (!paymentId) {
            toast.error("Payment not completed");
            setPayingExtend(false);
            return;
          }
          try {
            await extendBooking({
              orderId: id,
              custId: Number(activeUserId),
              newEndAt: datetimeLocalToOffsetIso(extendEndAt),
              razorpayPaymentId: paymentId,
              razorpayOrderId: paymentResult.data.id,
              extensionTotal: extendQuote.extensionTotal,
              extensionAdvance: extendQuote.extensionAdvance,
              extensionBalance: extendQuote.extensionBalance,
            }).unwrap();
            toast.success("Rental extended!");
            extendModal.onClose();
            setExtendEndAt("");
            setExtendQuote(null);
            refetch();
          } catch (e: any) {
            toast.error(e?.data?.message || "Extension failed after payment");
          } finally {
            setPayingExtend(false);
          }
        },
        modal: { ondismiss: () => setPayingExtend(false) },
        theme: { color: "#6942CB" },
      };
      new (window as any).Razorpay(options).open();
    } catch {
      toast.error("Payment could not be started");
      setPayingExtend(false);
    }
  };

  const openExtendModal = () => {
    setExtendEndAt("");
    setExtendQuote(null);
    extendModal.onOpen();
  };

  const returnStepperSubtitle =
    isTerminal && status === "completed"
      ? undefined
      : inReturnPhase
        ? status === "return_requested"
          ? returnDetails?.earlyReturn
            ? "Early return submitted. The store will arrange pickup soon."
            : "Waiting for the store to pick up the item."
          : status === "return_pickup"
            ? "The store is collecting your item."
            : status === "returned"
              ? "Item received at store. Waiting for final closure."
              : undefined
        : canExtend
          ? `You can extend the rental or request return pickup anytime while active${
              isBeforeEndDate && rentalEnd
                ? ` — including early return before ${formatAppDateTime(order.rentalEndAt)}`
                : ""
            }.`
          : undefined;

  return (
    <div>
      <div className="StorecardHeader rounded-2xl p-4 mb-4 mt-2 ring-2 ring-violet-200/60">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to="/Rentals"
              className="text-sm text-secondary hover:underline font-medium"
            >
              ← My rentals
            </Link>
            <div className="flex items-center gap-2 flex-wrap mt-2">
              <span className="inline-flex shrink-0 items-center rounded-lg bg-[#49a84c]/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#2d7a30]">
                Rental
              </span>
              <h1 className="text-xl font-bold text-black m-0">Booking #{order.id}</h1>
            </div>
            <p className="text-sm text-slate-600 mt-1 m-0">{itemName || "Booking details"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Chip
              size="md"
              variant="flat"
              color={rentalStatusColor(status)}
              className="capitalize font-semibold"
            >
              {formatRentalStatus(status)}
            </Chip>
            <OrderInvoiceActions
              order={{
                ...order,
                deliveryType: "rental",
                itemName,
                proof,
              }}
              size="sm"
              variant="bordered"
            />
          </div>
        </div>

        {canConfirmHandover && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-3 sm:px-4">
            <p className="text-sm font-semibold text-amber-950 m-0">Confirm you received the item</p>
            <p className="text-xs text-amber-900 m-0 mt-1 leading-relaxed">
              The store has handed over your rental. Please confirm receipt here before the rental
              becomes active. You can also confirm from My Orders.
            </p>
            {proof?.handoverAt && (
              <p className="text-xs text-amber-800 m-0 mt-2">
                Store handover: {formatAppDateTime(proof.handoverAt)}
              </p>
            )}
            <Button
              color="success"
              className="mt-3"
              size="sm"
              isLoading={confirmingHandover}
              onPress={onConfirmHandover}
            >
              I received the item
            </Button>
          </div>
        )}

        {showEndSoonReminder && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-3 sm:px-4">
            <p className="text-sm font-semibold text-amber-950 m-0">
              Rental ends in less than 1 day
            </p>
            <p className="text-xs text-amber-900 m-0 mt-1 leading-relaxed">
              Your rental ends on {formatAppDateTime(order.rentalEndAt)}. Please{" "}
              <strong>extend the rental</strong> or <strong>request return pickup</strong> before
              the end time so the store can plan handover or collection.
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <Button color="secondary" variant="flat" size="sm" onPress={openExtendModal}>
                Extend rental
              </Button>
              <Button color="warning" variant="flat" size="sm" onPress={returnModal.onOpen}>
                Request return pickup
              </Button>
            </div>
          </div>
        )}
      </div>

      {(status !== "cancelled" && status !== "rejected") && (
        <ProgressStepper
          pipeline={RENTAL_BOOKING_PIPELINE}
          currentStep={
            isTerminal && status === "completed"
              ? RENTAL_BOOKING_PIPELINE.length - 1
              : bookingStep
          }
          title="Booking progress"
          subtitle={
            canConfirmHandover
              ? "Confirm receipt to activate your rental. Extend and return options unlock after confirmation."
              : undefined
          }
          actions={
            canConfirmHandover ? (
              <Button
                color="success"
                size="sm"
                isLoading={confirmingHandover}
                onPress={onConfirmHandover}
              >
                Confirm receipt
              </Button>
            ) : canCancel ? (
              <Button color="danger" variant="flat" size="sm" onPress={cancelModal.onOpen}>
                Cancel booking
              </Button>
            ) : undefined
          }
        />
      )}

      {(returnRequested || (status === "active" && !inReturnPhase)) && (
        <ProgressStepper
          pipeline={RENTAL_RETURN_PIPELINE}
          currentStep={
            isTerminal && status === "completed"
              ? RENTAL_RETURN_PIPELINE.length - 1
              : inReturnPhase
                ? returnStep
                : -1
          }
          title={
            isTerminal && status === "completed"
              ? "Return completed"
              : inReturnPhase
                ? "Return progress"
                : "Return (starts when you request)"
          }
          subtitle={returnStepperSubtitle}
          actions={
            canExtend ? (
              <>
                <Button color="secondary" variant="flat" size="sm" onPress={openExtendModal}>
                  Extend rental
                </Button>
                <Button color="warning" variant="flat" size="sm" onPress={returnModal.onOpen}>
                  Request return pickup
                </Button>
              </>
            ) : inReturnPhase && status === "return_requested" ? (
              <Chip size="sm" color="warning" variant="flat">
                Return pickup requested
              </Chip>
            ) : undefined
          }
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 mb-3">
        <Card className="Storecard lg:col-span-2">
          <CardBody className="gap-4 p-4">
            <div className="rounded-xl overflow-hidden bg-slate-50 border border-slate-100">
              {itemPhoto ? (
                <Image
                  radius="none"
                  className="w-full object-contain min-h-[180px] max-h-[220px] bg-white"
                  src={itemPhoto}
                  alt={itemName || "Rental item"}
                />
              ) : (
                <div className="min-h-[180px] flex items-center justify-center bg-secondary/10 text-[#6942CB] font-bold text-4xl">
                  {itemName?.charAt(0)?.toUpperCase() || "R"}
                </div>
              )}
            </div>
            <div>
              <p className="text-sm text-slate-600 m-0">Rented item</p>
              <p className="font-semibold TextMaincolor text-lg m-0 mt-1">{itemName || "—"}</p>
            </div>
            {(proof?.bookerName || proof?.bookerPhone) && (
              <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2.5 text-sm">
                <p className="text-xs text-slate-500 m-0 mb-1">Booked by</p>
                <p className="font-medium TextMaincolor m-0">{proof.bookerName || "—"}</p>
                {proof.bookerPhone && (
                  <p className="text-slate-600 m-0 mt-0.5">{proof.bookerPhone}</p>
                )}
              </div>
            )}
            <RentalDeliveryLocationView deliveryAddress={order?.deliveryAddress} />
          </CardBody>
        </Card>

        <Card className="Storecard lg:col-span-3">
          <CardBody className="gap-4 p-4 sm:p-5">
            <div>
              <p className="font-semibold TextMaincolor m-0">Rental period</p>
              <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
                  <div>
                    <p className="text-xs text-slate-500 m-0">From</p>
                    <p className="font-medium TextMaincolor m-0 mt-0.5">
                      {formatAppDateTime(order.rentalStartAt)}
                    </p>
                  </div>
                  <span className="hidden sm:inline text-slate-400">→</span>
                  <div className="sm:text-right">
                    <p className="text-xs text-slate-500 m-0">To</p>
                    <p className="font-medium TextMaincolor m-0 mt-0.5">
                      {formatAppDateTime(order.rentalEndAt)}
                    </p>
                  </div>
                </div>
                {duration && (
                  <p className="text-xs text-slate-600 mt-2 m-0">Duration: {duration}</p>
                )}
              </div>
            </div>

            <Card className="Storecard border border-emerald-200 shadow-none">
              <CardBody className="text-sm gap-2 p-4">
                <p className="font-semibold TextMaincolor m-0 mb-1">Payment summary</p>
                <div className="flex justify-between">
                  <span className="text-slate-700">Total</span>
                  <span className="font-bold Pricecolor">{formatInr(total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700">Advance paid</span>
                  <span className="font-semibold text-[#6942CB]">{formatInr(advance)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <span className="text-slate-700">Balance at pickup</span>
                  <span className="font-medium text-slate-900">
                    {formatInr(balance)}
                    {balancePaid && (
                      <span className="text-emerald-600 text-xs ml-1">(paid)</span>
                    )}
                  </span>
                </div>
                {damageAmt > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-700">Damage charge</span>
                    <span className="font-medium text-rose-700">
                      {formatInr(damageAmt)}
                      {damagePaid && (
                        <span className="text-emerald-600 text-xs ml-1">(paid)</span>
                      )}
                    </span>
                  </div>
                )}
                <p className="text-xs text-slate-500 m-0 pt-1">
                  Advance paid online. Balance due at pickup unless already collected.
                </p>
              </CardBody>
            </Card>

            {proof?.rejectReason && (
              <div className="rounded-lg bg-danger-50 border border-danger-200 px-3 py-2 text-danger text-sm">
                <p className="font-semibold m-0 mb-1">Store note</p>
                <p className="m-0">{proof.rejectReason}</p>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {returnDetails && (
        <Card className="Storecard mb-3">
          <CardBody className="p-4 sm:p-5 gap-2">
            <h2 className="font-semibold TextMaincolor m-0">Return status</h2>
            {returnDetails.customerReturnNote && (
              <p className="text-sm text-slate-700 m-0">{returnDetails.customerReturnNote}</p>
            )}
            <div className="flex flex-wrap gap-3 text-xs text-slate-600">
              {returnDetails.returnPickupAt && (
                <span>Picked up: {formatAppDateTime(returnDetails.returnPickupAt)}</span>
              )}
              {returnDetails.returnedAt && (
                <span>At store: {formatAppDateTime(returnDetails.returnedAt)}</span>
              )}
            </div>
            {returnDetails.damageReported ? (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm">
                <p className="font-semibold text-rose-800 m-0">
                  Damage reported — extra {formatInr(damageAmt)}
                </p>
                {returnDetails.damageNote && (
                  <p className="text-rose-700 m-0 mt-1">{returnDetails.damageNote}</p>
                )}
                {returnDetails.damageProofUrl && (
                  <a href={returnDetails.damageProofUrl} target="_blank" rel="noreferrer">
                    <img
                      src={returnDetails.damageProofUrl}
                      alt="Damage proof"
                      className="max-h-24 mt-2 rounded border border-rose-200"
                    />
                  </a>
                )}
                {!damagePaid && damageAmt > 0 && (
                  <p className="text-xs text-rose-600 m-0 mt-2">
                    Pay damage charge at the store before rental is closed.
                  </p>
                )}
              </div>
            ) : returnDetails.returnedAt ? (
              <p className="text-sm text-emerald-700 m-0">Item returned in good condition</p>
            ) : null}
          </CardBody>
        </Card>
      )}

      {events.length > 0 && (
        <Card className="Storecard">
          <CardBody className="p-4 sm:p-5">
            <h2 className="font-semibold TextMaincolor mb-3 m-0">Timeline</h2>
            <ul className="m-0 p-0 list-none space-y-0">
              {events.map((ev: any, idx: number) => {
                const isLatest = idx === 0;
                const evStyle = rentalStatusStyles(ev.status);
                return (
                  <li key={ev.id} className="flex gap-3 text-sm">
                    <div className="flex flex-col items-center pt-1">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${evStyle.dot} ${
                          isLatest ? "ring-2 ring-offset-1 ring-slate-200" : ""
                        }`}
                      />
                      {idx < events.length - 1 && (
                        <span className={`w-px flex-1 min-h-[24px] mt-1 ${evStyle.line}`} />
                      )}
                    </div>
                    <div className={`pb-4 flex-1 min-w-0 ${isLatest ? "" : "opacity-90"}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={`font-medium m-0 capitalize ${evStyle.label}`}>
                          {formatRentalStatus(ev.status)}
                        </p>
                        {isLatest && (
                          <Chip size="sm" color="secondary" variant="flat" className="h-5">
                            Latest
                          </Chip>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 m-0 mt-0.5">
                        {formatAppDateTime(ev.createdAt)}
                      </p>
                      {ev.note && (
                        <p className="text-xs text-slate-600 mt-1 m-0 leading-relaxed">
                          {ev.note}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardBody>
        </Card>
      )}

      <Modal isOpen={cancelModal.isOpen} onOpenChange={cancelModal.onOpenChange} placement="center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1 TextMaincolor">
                Cancel rental?
              </ModalHeader>
              <ModalBody>
                <p className="text-sm text-slate-600 m-0">
                  This will cancel booking #{order.id}. If you already paid an advance, contact the
                  store about their refund policy.
                </p>
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Keep booking
                </Button>
                <Button color="danger" variant="flat" isLoading={cancelling} onPress={onCancel}>
                  Yes, cancel
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal isOpen={returnModal.isOpen} onOpenChange={returnModal.onOpenChange} placement="center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="TextMaincolor">Request return pickup</ModalHeader>
              <ModalBody>
                <p className="text-sm text-slate-600 m-0 mb-2">
                  The store will arrange to pick up the rented item after you submit this request.
                  {isBeforeEndDate && rentalEnd && (
                    <span className="block mt-2 text-amber-800 font-medium">
                      Early return: your booked end date is {formatAppDateTime(order.rentalEndAt)}.
                    </span>
                  )}
                </p>
                <Textarea
                  label="Note (optional)"
                  placeholder="Preferred time, address reminder, etc."
                  value={returnNote}
                  onValueChange={setReturnNote}
                />
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button
                  color="warning"
                  isLoading={requestingReturn}
                  onPress={onRequestReturn}
                >
                  Submit request
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal isOpen={extendModal.isOpen} onOpenChange={extendModal.onOpenChange} placement="center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="TextMaincolor">Extend rental</ModalHeader>
              <ModalBody className="gap-3">
                <p className="text-sm text-slate-600 m-0">
                  Current end: {formatAppDateTime(order.rentalEndAt)}. Pay{" "}
                  {Number(order.rentalAdvancePercent) || 30}% advance on the extra rental amount.
                </p>
                <Input
                  type="datetime-local"
                  label="New end date & time"
                  value={extendEndAt}
                  min={minExtendEnd}
                  onValueChange={(v) => {
                    setExtendEndAt(v);
                    setExtendQuote(null);
                  }}
                />
                {extendQuote?.serviceable && (
                  <Card className="border border-violet-200 bg-violet-50/50">
                    <CardBody className="p-3 text-sm gap-1">
                      <div className="flex justify-between">
                        <span>Extension total</span>
                        <span className="font-bold">{formatInr(extendQuote.extensionTotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Advance due now ({extendQuote.advancePercent || 30}%)</span>
                        <span className="font-semibold text-[#6942CB]">
                          {formatInr(extendQuote.extensionAdvance)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Added to balance later</span>
                        <span>{formatInr(extendQuote.extensionBalance)}</span>
                      </div>
                      <div className="flex justify-between border-t pt-1 mt-1">
                        <span>New rental total</span>
                        <span className="font-semibold">{formatInr(extendQuote.newRentalTotal)}</span>
                      </div>
                    </CardBody>
                  </Card>
                )}
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Cancel
                </Button>
                {!extendQuote?.serviceable ? (
                  <Button color="primary" isLoading={quotingExtend} onPress={onGetExtendQuote}>
                    Get quote
                  </Button>
                ) : (
                  <Button
                    color="success"
                    isLoading={payingExtend}
                    isDisabled={!scriptLoaded}
                    onPress={onPayExtension}
                  >
                    Pay advance & extend
                  </Button>
                )}
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
};

export default RentalTrack;
