import React from "react";
import { Link, useParams } from "react-router-dom";
import {
  Button,
  Card,
  CardBody,
  Checkbox,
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
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useUploadFileMutation } from "../../Service.mjs";
import {
  useApproveRentalBookingMutation,
  useGetRentalBookingQuery,
  useMarkRentalActiveMutation,
  useMarkRentalCompletedMutation,
  useMarkRentalReturnedMutation,
  useMarkRentalReturnPickupMutation,
  useRecordRentalBalancePaymentMutation,
  useRecordRentalDamagePaymentMutation,
  useRejectRentalBookingMutation,
} from "./Service.mjs";
import { formatAppDateTime } from "../../utils/dateTime.mjs";
import { formatRentalStatus, rentalStatusStyles, resolveStoreFlowStatus } from "./rentalStatus";
import { buildStoreFlowSteps, RentalStoreActionFlow } from "./RentalStoreActionFlow";
import { RentalDeliveryLocationCard } from "./RentalDeliveryLocationCard";
import { OrderInvoiceActions } from "../../Components/OrderInvoiceActions";
import {
  getRentalDocumentLabel,
  parseDocumentProofs,
} from "./rentalDocuments";

const STATUS_COLORS: Record<string, "default" | "primary" | "success" | "warning" | "danger" | "secondary"> = {
  pending_approval: "warning",
  pending_proofs: "warning",
  pending_payment: "warning",
  confirmed: "primary",
  handover_pending: "warning",
  active: "success",
  return_requested: "warning",
  return_pickup: "secondary",
  returned: "secondary",
  completed: "default",
  cancelled: "danger",
  rejected: "danger",
};

function formatInr(amount: number) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

const RentalBookingDetail = () => {
  const { orderId } = useParams();
  const id = Number(orderId);
  const storeId = getCookie("storeId");
  const rejectModal = useDisclosure();
  const activeModal = useDisclosure();
  const returnedModal = useDisclosure();
  const completeModal = useDisclosure();
  const balanceModal = useDisclosure();
  const damagePayModal = useDisclosure();

  const [rejectReason, setRejectReason] = React.useState("");
  const [recordBalanceOnHandover, setRecordBalanceOnHandover] = React.useState(false);
  const [damageReported, setDamageReported] = React.useState(false);
  const [damageAmount, setDamageAmount] = React.useState("");
  const [damageNote, setDamageNote] = React.useState("");
  const [damageProofFile, setDamageProofFile] = React.useState<File | null>(null);
  const [handoverProofFile, setHandoverProofFile] = React.useState<File | null>(null);
  const [handoverLocation, setHandoverLocation] = React.useState<{
    latitude: number;
    longitude: number;
    locationUrl: string;
  } | null>(null);
  const [capturingHandoverLocation, setCapturingHandoverLocation] = React.useState(false);
  const [returnableConfirmed, setReturnableConfirmed] = React.useState(true);
  const [paymentMethod, setPaymentMethod] = React.useState("cash");
  const [paymentReference, setPaymentReference] = React.useState("");

  const { data, isLoading, isError, error, refetch } = useGetRentalBookingQuery(id, {
    skip: !id,
    refetchOnMountOrArgChange: true,
    pollingInterval: 15000,
  });
  const [approve, { isLoading: approving }] = useApproveRentalBookingMutation();
  const [reject, { isLoading: rejecting }] = useRejectRentalBookingMutation();
  const [markActive, { isLoading: activating }] = useMarkRentalActiveMutation();
  const [markReturnPickup, { isLoading: pickingUp }] = useMarkRentalReturnPickupMutation();
  const [markReturned, { isLoading: markingReturned }] = useMarkRentalReturnedMutation();
  const [recordBalance, { isLoading: recordingBalance }] = useRecordRentalBalancePaymentMutation();
  const [recordDamagePay, { isLoading: recordingDamage }] = useRecordRentalDamagePaymentMutation();
  const [markComplete, { isLoading: completing }] = useMarkRentalCompletedMutation();
  const [uploadFile, { isLoading: uploadingProof }] = useUploadFileMutation();

  const uploadDamageProof = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("storeName", storeId || "rental");
    const res = await uploadFile(fd).unwrap();
    if (!res?.success || !res?.fileUrl) {
      throw new Error(res?.message || "Upload failed");
    }
    return res.fileUrl as string;
  };

  const captureHandoverLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported on this device.");
      return;
    }
    setCapturingHandoverLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        setHandoverLocation({
          latitude,
          longitude,
          locationUrl: `https://www.google.com/maps?q=${latitude},${longitude}`,
        });
        setCapturingHandoverLocation(false);
      },
      (err) => {
        setCapturingHandoverLocation(false);
        alert(err?.message || "Could not get current location");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  };

  if (!id) return <p className="p-4 text-slate-600">Invalid booking</p>;

  if (isLoading) {
    return (
      <div className="p-12 flex justify-center">
        <Spinner color="primary" size="lg" />
      </div>
    );
  }

  const order = data?.data?.order;
  const proof = data?.data?.proof;
  const returnDetails = data?.data?.returnDetails;
  const events = data?.data?.events || [];
  const itemName = data?.data?.itemName;
  const itemPhoto = data?.data?.itemPhoto;

  if (!order) {
    return (
      <div className="p-4 max-w-3xl mx-auto">
        <Link to="/Rental/Bookings" className="text-sm text-primary hover:underline font-medium">
          ← Back to bookings
        </Link>
        <p className="mt-4 text-slate-600">
          {isError
            ? (error as any)?.data?.message || "Could not load this booking."
            : "Booking not found."}
        </p>
      </div>
    );
  }

  const status = resolveStoreFlowStatus(order.rentalStatus, returnDetails);
  const total = Number(order.rentalTotalAmount ?? order.grandtotal ?? 0);
  const advance = Number(order.rentalAdvanceAmount ?? 0);
  const balance = Number(order.rentalBalanceAmount ?? 0);
  const damageAmt = Number(order.rentalDamageAmount ?? returnDetails?.damageAmount ?? 0);
  const balancePaid = !!order.rentalBalancePaidAt;
  const damagePaid = !!returnDetails?.damagePaidAt;
  const documentProofs = parseDocumentProofs(proof?.documentProofs);
  const documentProofEntries = Object.entries(documentProofs);

  const showStoreFlow = !["cancelled", "rejected"].includes(status);

  const flowSteps = buildStoreFlowSteps({
    status,
    balancePaid,
    damageAmt,
    damagePaid,
    returnDetails,
    handlers: {
      onApprove: async () => {
        await approve(id).unwrap();
        refetch();
      },
      onReject: () => rejectModal.onOpen(),
      onMarkActive: () => activeModal.onOpen(),
      onMarkReturnPickup: async () => {
        await markReturnPickup({ orderId: id }).unwrap();
        refetch();
      },
      onMarkReturned: () => returnedModal.onOpen(),
      onRecordBalance: () => balanceModal.onOpen(),
      onRecordDamagePay: () => damagePayModal.onOpen(),
      onMarkComplete: () => completeModal.onOpen(),
    },
    loading: { approving, activating, pickingUp, completing },
  });

  const resetReturnedForm = () => {
    setDamageReported(false);
    setDamageAmount("");
    setDamageNote("");
    setDamageProofFile(null);
  };

  const handleReject = async () => {
    await reject({ orderId: id, reason: rejectReason.trim() || "Rejected" }).unwrap();
    rejectModal.onClose();
    setRejectReason("");
    refetch();
  };

  const handleMarkActive = async () => {
    if (!handoverProofFile) {
      alert("Upload handover photo proof before submitting handover.");
      return;
    }
    if (!handoverLocation) {
      alert("Capture current location before submitting handover.");
      return;
    }
    const handoverProofUrl = await uploadDamageProof(handoverProofFile);
    await markActive({
      orderId: id,
      recordBalancePaid: recordBalanceOnHandover,
      handoverProofUrl,
      handoverLatitude: handoverLocation.latitude,
      handoverLongitude: handoverLocation.longitude,
      handoverLocationUrl: handoverLocation.locationUrl,
    }).unwrap();
    activeModal.onClose();
    setRecordBalanceOnHandover(false);
    setHandoverProofFile(null);
    setHandoverLocation(null);
    refetch();
  };

  const handleMarkReturned = async () => {
    let damageProofUrl: string | undefined;
    if (damageProofFile) {
      damageProofUrl = await uploadDamageProof(damageProofFile);
    }
    await markReturned({
      orderId: id,
      damageReported,
      damageAmount: damageReported ? Number(damageAmount) || 0 : 0,
      damageNote: damageReported ? damageNote.trim() : undefined,
      damageProofUrl,
      returnCondition: damageReported ? "damaged" : "good",
    }).unwrap();
    returnedModal.onClose();
    resetReturnedForm();
    refetch();
  };

  const handleRecordBalance = async () => {
    await recordBalance({
      orderId: id,
      paymentMethod,
      paymentReference: paymentReference.trim() || undefined,
    }).unwrap();
    balanceModal.onClose();
    setPaymentReference("");
    refetch();
  };

  const handleRecordDamagePay = async () => {
    await recordDamagePay({
      orderId: id,
      paymentMethod,
      paymentReference: paymentReference.trim() || undefined,
    }).unwrap();
    damagePayModal.onClose();
    setPaymentReference("");
    refetch();
  };

  const handleComplete = async () => {
    await markComplete({
      orderId: id,
      returnableConfirmed,
      note: returnableConfirmed
        ? "Return confirmed — item checked and rental closed"
        : "Rental closed after return inspection",
    }).unwrap();
    completeModal.onClose();
    refetch();
  };

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto w-full">
      <div className="mb-4">
        <Link to="/Rental/Bookings" className="text-sm text-primary hover:underline font-medium">
          ← Back to bookings
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3 mt-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                Rental
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 m-0">
                Booking #{order.id}
              </h1>
            </div>
            <p className="text-sm text-slate-600 mt-1 m-0">{itemName || "Rental item"}</p>
          </div>
          <Chip
            size="md"
            variant="flat"
            color={STATUS_COLORS[status] || "default"}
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
            variant="flat"
          />
          <Button size="sm" variant="light" onPress={() => refetch()}>
            Refresh
          </Button>
        </div>
      </div>

      {showStoreFlow && <RentalStoreActionFlow steps={flowSteps} />}

      {status === "handover_pending" && (
        <Card className="mb-4 border-2 border-amber-300 bg-amber-50 shadow-sm">
          <CardBody className="p-4">
            <p className="text-sm font-bold text-amber-900 m-0">Waiting for customer confirmation</p>
            <p className="text-xs text-amber-800 m-0 mt-1 leading-relaxed">
              Handover proof is saved. The rental becomes active only after the customer confirms
              receipt in My Rentals or Orders.
            </p>
            {proof?.customerConfirmedAt == null && proof?.handoverAt && (
              <p className="text-xs text-amber-700 m-0 mt-2">
                Handed over {formatAppDateTime(proof.handoverAt)}
              </p>
            )}
          </CardBody>
        </Card>
      )}

      {status === "return_requested" && (
        <Card className="mb-4 border-2 border-amber-300 bg-amber-50 shadow-sm">
          <CardBody className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-amber-900 m-0">Customer requested return</p>
              <p className="text-xs text-amber-800 m-0 mt-1">
                {returnDetails?.earlyReturn ? "Early return — " : ""}
                Mark pickup once you collect the item from the customer.
              </p>
            </div>
            <Button
              color="warning"
              isLoading={pickingUp}
              onPress={async () => {
                await markReturnPickup({ orderId: id }).unwrap();
                refetch();
              }}
            >
              Return picked up
            </Button>
          </CardBody>
        </Card>
      )}

      {status === "return_pickup" && (
        <Card className="mb-4 border-2 border-violet-300 bg-violet-50 shadow-sm">
          <CardBody className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-violet-900 m-0">Item picked up — receive at store</p>
              <p className="text-xs text-violet-800 m-0 mt-1">
                Inspect the item and record any damage before closing.
              </p>
            </div>
            <Button color="primary" onPress={returnedModal.onOpen}>
              Receive & inspect item
            </Button>
          </CardBody>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 mb-3">
        <Card className="lg:col-span-2 border border-slate-200 shadow-sm">
          <CardBody className="p-3 sm:p-4 gap-3">
            <div className="rounded-lg overflow-hidden bg-slate-50 border border-slate-100">
              {itemPhoto ? (
                <Image
                  radius="none"
                  className="w-full object-contain max-h-[180px] bg-white"
                  src={itemPhoto}
                  alt={itemName || "Item"}
                />
              ) : (
                <div className="h-32 flex items-center justify-center bg-slate-100 text-slate-400 font-bold text-3xl">
                  {itemName?.charAt(0)?.toUpperCase() || "R"}
                </div>
              )}
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 m-0">
                Rented item
              </p>
              <p className="font-semibold text-slate-900 m-0 mt-1">{itemName || "—"}</p>
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-3 border border-slate-200 shadow-sm">
          <CardBody className="p-0 overflow-hidden">
            <div className="px-3 py-3 sm:px-4 border-b border-slate-100">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 m-0 mb-1.5">
                Rental period
              </p>
              <p className="text-sm text-slate-800 m-0">
                {formatAppDateTime(order.rentalStartAt)}
                <span className="text-slate-400 mx-2">→</span>
                {formatAppDateTime(order.rentalEndAt)}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-slate-100">
              <div className="px-2 py-3 text-center sm:px-3">
                <p className="text-[10px] text-slate-500 m-0 mb-0.5">Total</p>
                <p className="text-sm font-bold text-emerald-700 m-0">{formatInr(total)}</p>
              </div>
              <div className="px-2 py-3 text-center sm:px-3">
                <p className="text-[10px] text-slate-500 m-0 mb-0.5">Advance</p>
                <p className="text-sm font-semibold text-primary m-0">{formatInr(advance)}</p>
              </div>
              <div className="px-2 py-3 text-center sm:px-3">
                <p className="text-[10px] text-slate-500 m-0 mb-0.5">Balance</p>
                <p className="text-sm font-semibold text-slate-900 m-0">
                  {formatInr(balance)}
                  {balancePaid && (
                    <span className="block text-[10px] text-emerald-600 font-medium">Paid</span>
                  )}
                </p>
              </div>
              <div className="px-2 py-3 text-center sm:px-3">
                <p className="text-[10px] text-slate-500 m-0 mb-0.5">Damage</p>
                <p className="text-sm font-semibold text-rose-700 m-0">
                  {damageAmt > 0 ? formatInr(damageAmt) : "—"}
                  {damageAmt > 0 && (
                    <span className="block text-[10px] font-medium text-slate-500">
                      {damagePaid ? "Paid" : "Due"}
                    </span>
                  )}
                </p>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      <RentalDeliveryLocationCard deliveryAddress={order.deliveryAddress} />

      {proof?.handoverProofUrl && (
        <Card className="mb-3 border border-emerald-200 shadow-sm">
          <CardBody className="p-3 sm:p-4 gap-3">
            <p className="text-sm font-semibold text-slate-900 m-0">Handover proof</p>
            <div className="flex flex-wrap gap-3">
              <a href={proof.handoverProofUrl} target="_blank" rel="noreferrer" className="block">
                <img
                  src={proof.handoverProofUrl}
                  alt="Handover proof"
                  className="max-h-32 rounded-lg border border-emerald-200 object-cover"
                />
              </a>
              <div className="rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-2 text-sm min-w-[220px]">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 m-0 mb-1">
                  Captured location
                </p>
                {Number.isFinite(Number(proof.handoverLatitude)) &&
                  Number.isFinite(Number(proof.handoverLongitude)) && (
                    <p className="font-medium text-emerald-900 m-0">
                      {Number(proof.handoverLatitude).toFixed(5)},{" "}
                      {Number(proof.handoverLongitude).toFixed(5)}
                    </p>
                  )}
                {proof.handoverAt && (
                  <p className="text-xs text-emerald-800 m-0 mt-1">
                    {formatAppDateTime(proof.handoverAt)}
                  </p>
                )}
                {proof.handoverLocationUrl && (
                  <a
                    href={proof.handoverLocationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-xs font-semibold text-primary"
                  >
                    Open in Google Maps
                  </a>
                )}
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {returnDetails && (
        <Card className="mb-3 border border-slate-200 shadow-sm">
          <CardBody className="p-3 sm:p-4 gap-2">
            <p className="text-sm font-semibold text-slate-900 m-0">Return details</p>
            {returnDetails.customerReturnNote && (
              <p className="text-sm text-slate-700 m-0">{returnDetails.customerReturnNote}</p>
            )}
            {returnDetails.earlyReturn ? (
              <Chip size="sm" color="warning" variant="flat" className="w-fit">
                Early return (before booked end date)
              </Chip>
            ) : null}
            <div className="flex flex-wrap gap-3 text-xs text-slate-600">
              {returnDetails.returnPickupAt && (
                <span>Pickup: {formatAppDateTime(returnDetails.returnPickupAt)}</span>
              )}
              {returnDetails.returnedAt && (
                <span>Received: {formatAppDateTime(returnDetails.returnedAt)}</span>
              )}
              {returnDetails.returnCondition && (
                <span className="capitalize">Condition: {returnDetails.returnCondition}</span>
              )}
            </div>
            {returnDetails.damageReported ? (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm">
                <p className="font-semibold text-rose-800 m-0">
                  Damage reported — {formatInr(damageAmt)}
                </p>
                {returnDetails.damageNote && (
                  <p className="text-rose-700 m-0 mt-1">{returnDetails.damageNote}</p>
                )}
                {returnDetails.damageProofUrl && (
                  <a
                    href={returnDetails.damageProofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block mt-2"
                  >
                    <img
                      src={returnDetails.damageProofUrl}
                      alt="Damage proof"
                      className="max-h-24 rounded border border-rose-200"
                    />
                  </a>
                )}
              </div>
            ) : (
              <p className="text-sm text-emerald-700 m-0">Item returned in good condition</p>
            )}
          </CardBody>
        </Card>
      )}

      {proof && (
        <Card className="mb-3 border border-slate-200 shadow-sm">
          <CardBody className="p-3 sm:p-4 gap-3">
            <p className="text-sm font-semibold text-slate-900 m-0">Customer proofs</p>
            <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-sm">
              <p className="font-medium text-slate-900 m-0">{proof.bookerName || "—"}</p>
              {proof.bookerPhone && (
                <p className="text-slate-600 m-0 mt-0.5">{proof.bookerPhone}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              {documentProofEntries.length > 0
                ? documentProofEntries.map(([docKey, url]) => (
                    <div key={docKey} className="min-w-[140px] max-w-[200px]">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 m-0 mb-1">
                        {getRentalDocumentLabel(docKey, proof?.otherDocumentLabel)}
                      </p>
                      <a href={url} target="_blank" rel="noreferrer" className="block">
                        <img
                          src={url}
                          alt={getRentalDocumentLabel(docKey, proof?.otherDocumentLabel)}
                          className="w-full max-h-28 object-cover rounded-lg border border-slate-200"
                        />
                      </a>
                    </div>
                  ))
                : proof.idProofUrl && (
                    <div className="min-w-[140px] max-w-[200px]">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 m-0 mb-1">
                        ID proof
                      </p>
                      <a href={proof.idProofUrl} target="_blank" rel="noreferrer" className="block">
                        <img
                          src={proof.idProofUrl}
                          alt="ID proof"
                          className="w-full max-h-28 object-cover rounded-lg border border-slate-200"
                        />
                      </a>
                    </div>
                  )}
            </div>
          </CardBody>
        </Card>
      )}

      {events.length > 0 && (
        <Card className="border border-slate-200 shadow-sm">
          <CardBody className="p-3 sm:p-4">
            <p className="text-sm font-semibold text-slate-900 m-0 mb-3">Timeline</p>
            <ul className="m-0 p-0 list-none">
              {events.map((ev: any, idx: number) => {
                const isLatest = idx === 0;
                const evStyle = rentalStatusStyles(ev.status);
                return (
                  <li key={ev.id} className="flex gap-3">
                    <div className="flex flex-col items-center pt-1">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${evStyle.dot} ${
                          isLatest ? "ring-2 ring-offset-1 ring-slate-200" : ""
                        }`}
                      />
                      {idx < events.length - 1 && (
                        <span className={`w-px flex-1 min-h-[20px] mt-1 ${evStyle.line}`} />
                      )}
                    </div>
                    <div className={`pb-3 flex-1 min-w-0 ${isLatest ? "" : "opacity-90"}`}>
                      <p className={`text-sm font-medium m-0 capitalize ${evStyle.label}`}>
                        {formatRentalStatus(ev.status)}
                      </p>
                      <p className="text-xs text-slate-500 m-0 mt-0.5">
                        {formatAppDateTime(ev.createdAt)}
                      </p>
                      {ev.note && (
                        <p className="text-xs text-slate-600 mt-1 m-0 bg-slate-50 rounded px-2 py-1.5 border border-slate-100">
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

      <Modal isOpen={rejectModal.isOpen} onOpenChange={rejectModal.onOpenChange} placement="center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader>Reject booking?</ModalHeader>
              <ModalBody>
                <Textarea
                  label="Reason (optional)"
                  placeholder="Shown to customer"
                  value={rejectReason}
                  onValueChange={setRejectReason}
                />
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button color="danger" isLoading={rejecting} onPress={handleReject}>
                  Reject booking
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal isOpen={activeModal.isOpen} onOpenChange={activeModal.onOpenChange} placement="center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader>Hand over item</ModalHeader>
              <ModalBody className="gap-3">
                <p className="text-sm text-slate-600 m-0">
                  Submit handover proof once the item is handed to the customer. The rental becomes
                  active only after they confirm receipt.
                </p>
                <div>
                  <p className="text-sm text-slate-600 mb-1">Handover photo proof (required)</p>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setHandoverProofFile(e.target.files?.[0] || null)}
                  />
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-900 m-0">
                        Current handover location (required)
                      </p>
                      {handoverLocation ? (
                        <p className="text-xs text-emerald-700 m-0 mt-0.5">
                          {handoverLocation.latitude.toFixed(5)},{" "}
                          {handoverLocation.longitude.toFixed(5)}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-500 m-0 mt-0.5">
                          Capture GPS at the time of handover.
                        </p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      color="success"
                      variant="flat"
                      isLoading={capturingHandoverLocation}
                      onPress={captureHandoverLocation}
                    >
                      Use current location
                    </Button>
                  </div>
                  {handoverLocation?.locationUrl && (
                    <a
                      href={handoverLocation.locationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-xs font-medium text-primary"
                    >
                      Open captured location in Maps
                    </a>
                  )}
                </div>
                <Checkbox
                  isSelected={recordBalanceOnHandover}
                  onValueChange={setRecordBalanceOnHandover}
                >
                  Balance ({formatInr(balance)}) collected at pickup
                </Checkbox>
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button
                  color="primary"
                  isLoading={activating || uploadingProof}
                  onPress={handleMarkActive}
                >
                  Confirm handover
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal isOpen={returnedModal.isOpen} onOpenChange={returnedModal.onOpenChange} placement="center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader>Item returned at store</ModalHeader>
              <ModalBody className="gap-3">
                <Checkbox isSelected={damageReported} onValueChange={setDamageReported}>
                  Damage / extra charges apply
                </Checkbox>
                {damageReported && (
                  <>
                    <Input
                      type="number"
                      label="Extra damage amount (₹)"
                      value={damageAmount}
                      onValueChange={setDamageAmount}
                      min={0}
                    />
                    <Textarea
                      label="Damage description"
                      placeholder="Scratches, missing parts, etc."
                      value={damageNote}
                      onValueChange={setDamageNote}
                    />
                    <div>
                      <p className="text-sm text-slate-600 mb-1">Damage proof (optional)</p>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setDamageProofFile(e.target.files?.[0] || null)}
                      />
                    </div>
                  </>
                )}
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button
                  color="primary"
                  isLoading={markingReturned || uploadingProof}
                  onPress={handleMarkReturned}
                >
                  Confirm return
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal isOpen={balanceModal.isOpen} onOpenChange={balanceModal.onOpenChange} placement="center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader>Record balance payment</ModalHeader>
              <ModalBody className="gap-3">
                <p className="text-sm m-0">Amount due: {formatInr(balance)}</p>
                <Input label="Payment method" value={paymentMethod} onValueChange={setPaymentMethod} />
                <Input
                  label="Reference (optional)"
                  value={paymentReference}
                  onValueChange={setPaymentReference}
                />
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button color="success" isLoading={recordingBalance} onPress={handleRecordBalance}>
                  Record payment
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal isOpen={damagePayModal.isOpen} onOpenChange={damagePayModal.onOpenChange} placement="center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader>Record damage payment</ModalHeader>
              <ModalBody className="gap-3">
                <p className="text-sm m-0">Damage charge: {formatInr(damageAmt)}</p>
                <Input label="Payment method" value={paymentMethod} onValueChange={setPaymentMethod} />
                <Input
                  label="Reference (optional)"
                  value={paymentReference}
                  onValueChange={setPaymentReference}
                />
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button color="danger" isLoading={recordingDamage} onPress={handleRecordDamagePay}>
                  Record payment
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal isOpen={completeModal.isOpen} onOpenChange={completeModal.onOpenChange} placement="center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader>Close rental</ModalHeader>
              <ModalBody className="gap-3">
                <Checkbox
                  isSelected={returnableConfirmed}
                  onValueChange={setReturnableConfirmed}
                >
                  Item returnable / condition confirmed
                </Checkbox>
                {damageAmt > 0 && !damagePaid && (
                  <p className="text-sm text-rose-600 m-0">
                    Record damage payment before closing.
                  </p>
                )}
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button
                  color="success"
                  isLoading={completing}
                  isDisabled={damageAmt > 0 && !damagePaid}
                  onPress={handleComplete}
                >
                  Complete rental
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
};

export default RentalBookingDetail;
