import React from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Button, Card, CardBody, Chip, Input, Spinner } from "@nextui-org/react";
import { toast } from "react-toastify";
import { infoData } from "../../../configData";
import { getResolvedUserId, isAuthenticated } from "../../../utils/authHelper.mjs";
import { useAppDispatch } from "../../../Components/Common/hooks";
import { onOpenLogin } from "../../../Components/Common/globalSlice";
import { useUploadFileMutation } from "../login/Service.mjs";
import {
  resolveUploadStoreName,
  uploadToCloudflareR2,
  validateUploadFile,
} from "../../../utils/cloudflareUpload.mjs";
import {
  useAddPyamentMutation,
  useCreateRentalBookingMutation,
  useGetRentalCatalogQuery,
  useGetRentalSettingsQuery,
  useGetStoresByIdQuery,
  useQuoteRentalBookingMutation,
} from "../Store/Service.mjs";
import StoreHeaderCard from "../../../Components/Card/StoreHeaderCard";
import { RentalStoreInfoBar } from "./components/RentalStoreInfoBar";
import { RentalItemCard } from "./components/RentalItemCard";
import {
  RentalDeliveryLocationForm,
  createEmptyRentalDeliveryLocation,
  rentalDeliveryLocationPayload,
  validateRentalDeliveryLocationValue,
} from "./components/RentalDeliveryLocationForm";
import {
  datetimeLocalToOffsetIso,
  toDatetimeLocalValue,
} from "../../../utils/dateTime.mjs";
import {
  getRentalDocumentLabel,
  resolveItemRequiredDocuments,
} from "../../../utils/rentalDocuments.mjs";
import "../../../Components/style.scss";

const rentalInputClassNames = {
  label: "text-slate-800 font-semibold text-sm !text-slate-800",
  input: [
    "text-slate-900",
    "placeholder:text-slate-400",
    "[color-scheme:light]",
  ],
  inputWrapper: [
    "bg-white",
    "border border-slate-200",
    "shadow-sm",
    "min-h-[48px]",
    "data-[hover=true]:bg-white",
    "group-data-[focus=true]:bg-white",
    "group-data-[focus=true]:border-violet-400",
  ],
};

const RentalBook = () => {
  const { storeId, source, itemId } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const sid = Number(storeId);
  const iid = Number(itemId);
  const src = String(source || "product");

  const userId = getResolvedUserId();

  React.useEffect(() => {
    if (!userId) {
      toast.info("Please log in again to complete your rental booking.");
    }
  }, [userId]);
  const { data: settingsRes } = useGetRentalSettingsQuery(sid, { skip: !sid });
  const { data: storeRes } = useGetStoresByIdQuery(sid, { skip: !sid });
  const { data: catalogRes } = useGetRentalCatalogQuery(sid, { skip: !sid });
  const [quote, { data: quoteData, isLoading: quoting }] = useQuoteRentalBookingMutation();
  const [createBooking, { isLoading: booking }] = useCreateRentalBookingMutation();
  const [addPayment] = useAddPyamentMutation();
  const [uploadFile] = useUploadFileMutation();

  const [scriptLoaded, setScriptLoaded] = React.useState(false);
  const [paying, setPaying] = React.useState(false);
  const [startAt, setStartAt] = React.useState("");
  const [endAt, setEndAt] = React.useState("");
  const [bookerName, setBookerName] = React.useState("");
  const [bookerPhone, setBookerPhone] = React.useState("");
  const [deliveryLocation, setDeliveryLocation] = React.useState(createEmptyRentalDeliveryLocation);
  const [documentFiles, setDocumentFiles] = React.useState<Record<string, File | null>>({});
  const [idProofFile, setIdProofFile] = React.useState<File | null>(null);

  const item = (catalogRes?.data || []).find(
    (x: any) => String(x.source) === src && Number(x.itemId) === iid
  );
  const quoteResult = quoteData?.data;
  const settings = settingsRes?.data;
  const requiredDocuments = React.useMemo(
    () => resolveItemRequiredDocuments(item, settings),
    [item, settings]
  );
  const usesLegacyIdProof = requiredDocuments.length === 0;
  const otherDocumentLabel = item?.otherDocumentLabel || null;
  const minLeadHours = Number(settings?.rentalMinLeadTimeHours) || 2;
  const [clockTick, setClockTick] = React.useState(0);

  React.useEffect(() => {
    const id = window.setInterval(() => setClockTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const minStartAt = React.useMemo(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() + minLeadHours * 60);
    return toDatetimeLocalValue(d);
  }, [minLeadHours, clockTick]);

  const minEndAt = React.useMemo(() => {
    if (!startAt) return minStartAt;
    const start = new Date(startAt);
    if (Number.isNaN(start.getTime())) return minStartAt;
    const d = new Date(start);
    d.setHours(d.getHours() + 1);
    return toDatetimeLocalValue(d);
  }, [startAt, minStartAt]);

  React.useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => setScriptLoaded(true);
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const runQuote = async () => {
    if (!startAt || !endAt) {
      toast.error("Select start and end date/time");
      return;
    }
    await quote({
      storeId: sid,
      source: src,
      itemId: iid,
      startAt: datetimeLocalToOffsetIso(startAt),
      endAt: datetimeLocalToOffsetIso(endAt),
    });
  };

  const uploadFolder = resolveUploadStoreName(storeRes, sid);

  const uploadSingleFile = async (file: File, label: string) => {
    const validationError = validateUploadFile(file, { label });
    if (validationError) throw new Error(validationError);
    return uploadToCloudflareR2(uploadFile, {
      file,
      storeName: uploadFolder,
    });
  };

  const uploadIdProof = async () => {
    if (!idProofFile) return null;
    return uploadSingleFile(idProofFile, "ID proof");
  };

  const uploadDocumentProofs = async () => {
    const proofs: Record<string, string> = {};
    for (const docKey of requiredDocuments) {
      const label = getRentalDocumentLabel(docKey, otherDocumentLabel);
      const file = documentFiles[docKey];
      if (!file) {
        throw new Error(`${label} is required`);
      }
      proofs[docKey] = await uploadSingleFile(file, label);
    }
    return proofs;
  };

  const bookingDraftRef = React.useRef<{
    startAt: string;
    endAt: string;
    bookerName: string;
    bookerPhone: string;
    deliveryAddress: Record<string, unknown>;
    idProofUrl: string | null;
    documentProofs: Record<string, string>;
    custId: number;
    totalAmount: number;
    advanceAmount: number;
    balanceAmount: number;
    advancePercent: number;
  } | null>(null);

  const rentalApiError = (e: any, paymentId?: string) => {
    const base =
      e?.data?.message ||
      e?.data?.errors?.[1] ||
      e?.data?.errors?.[0] ||
      e?.message ||
      "Payment received but booking could not be saved.";
    if (paymentId) {
      return `${base} Payment ID: ${paymentId}`;
    }
    return base;
  };

  const finalizeBooking = async (
    razorpayPaymentId: string,
    razorpayOrderId: string,
    proofPayload: { idProofUrl: string | null; documentProofs: Record<string, string> }
  ) => {
    const draft = bookingDraftRef.current;
    if (!draft) {
      throw new Error("Booking details were lost. Please try again.");
    }

    const res = await createBooking({
      storeId: sid,
      source: src,
      itemId: iid,
      startAt: datetimeLocalToOffsetIso(draft.startAt),
      endAt: datetimeLocalToOffsetIso(draft.endAt),
      bookerName: draft.bookerName,
      bookerPhone: draft.bookerPhone,
      deliveryAddress: draft.deliveryAddress,
      idProofUrl: proofPayload.idProofUrl ?? draft.idProofUrl,
      documentProofs: proofPayload.documentProofs,
      otherDocumentLabel,
      razorpayPaymentId,
      razorpayOrderId,
      custId: draft.custId,
      totalAmount: draft.totalAmount,
      advanceAmount: draft.advanceAmount,
      balanceAmount: draft.balanceAmount,
      advancePercent: draft.advancePercent,
    }).unwrap();
    toast.success(res?.message || "Booking submitted!");
    bookingDraftRef.current = null;
    const orderId = res?.data?.orderId;
    navigate(orderId ? `/Rentals/${orderId}` : "/Rentals");
  };

  const openRazorpay = async (proofPayload: {
    idProofUrl: string | null;
    documentProofs: Record<string, string>;
  }) => {
    const activeUserId = getResolvedUserId();
    if (!activeUserId) {
      toast.error("Session expired. Please log in again.");
      setPaying(false);
      return;
    }
    const advanceAmount = Number(quoteResult?.advanceAmount) || 0;
    if (advanceAmount <= 0) {
      toast.error("Invalid advance amount");
      return;
    }

    const paymentResult = await addPayment({
      amount: advanceAmount,
      currency: "INR",
      order_id: activeUserId,
      payment_capture: 1,
    }).unwrap();

    if (!paymentResult?.success || !paymentResult?.data?.id) {
      toast.error(paymentResult?.message || "Failed to start Razorpay payment");
      return;
    }

    const options = {
      key: infoData.razorpayKey,
      amount: paymentResult.data.amount,
      currency: paymentResult.data.currency,
      order_id: paymentResult.data.id,
      name: item?.name || "Rental booking",
      description: `Rental advance (${quoteResult?.advancePercent || 30}%)`,
      handler: async (response: any) => {
        const paymentId = response?.razorpay_payment_id;
        if (!paymentId) {
          toast.error("Payment was not completed");
          setPaying(false);
          return;
        }
        try {
          await finalizeBooking(paymentId, paymentResult.data.id, proofPayload);
        } catch (e: any) {
          toast.error(rentalApiError(e, paymentId));
        } finally {
          setPaying(false);
        }
      },
      modal: {
        ondismiss: () => setPaying(false),
      },
      theme: { color: "#6942CB" },
    };

    const rzp = new (window as any).Razorpay(options);
    rzp.open();
  };

  const submitBooking = async () => {
    const activeUserId = getResolvedUserId();
    if (!activeUserId) {
      toast.error("Your session expired. Please log in again, then retry booking.");
      dispatch(onOpenLogin(true));
      return;
    }
    if (!isAuthenticated()) {
      toast.error("Session expired. Please log in again before paying.");
      dispatch(onOpenLogin(true));
      return;
    }
    if (!quoteResult?.serviceable) {
      toast.error("Get quote first");
      return;
    }
    if (!bookerName || !bookerPhone) {
      toast.error("Enter booker name and phone");
      return;
    }
    const locationError = validateRentalDeliveryLocationValue(deliveryLocation);
    if (locationError) {
      toast.error(locationError);
      return;
    }
    if (usesLegacyIdProof) {
      if (settings?.rentalRequireIdProof !== false && !idProofFile) {
        toast.error("ID proof required");
        return;
      }
    } else {
      const missing = requiredDocuments.find((docKey) => !documentFiles[docKey]);
      if (missing) {
        toast.error(`${getRentalDocumentLabel(missing, otherDocumentLabel)} is required`);
        return;
      }
    }
    if (!scriptLoaded) {
      toast.error("Payment system is loading. Please try again.");
      return;
    }

    setPaying(true);
    try {
      const idProofUrl = usesLegacyIdProof ? await uploadIdProof() : null;
      const documentProofs = usesLegacyIdProof ? {} : await uploadDocumentProofs();
      const deliveryAddress = rentalDeliveryLocationPayload(
        deliveryLocation,
        bookerName,
        bookerPhone
      );
      bookingDraftRef.current = {
        startAt,
        endAt,
        bookerName,
        bookerPhone,
        deliveryAddress,
        idProofUrl,
        documentProofs,
        custId: Number(activeUserId),
        totalAmount: Number(quoteResult?.totalAmount) || 0,
        advanceAmount: Number(quoteResult?.advanceAmount) || 0,
        balanceAmount: Number(quoteResult?.balanceAmount) || 0,
        advancePercent: Number(quoteResult?.advancePercent) || 30,
      };
      await openRazorpay({ idProofUrl, documentProofs });
    } catch (e: any) {
      bookingDraftRef.current = null;
      toast.error(e?.message || e?.data?.message || "Could not start payment");
      setPaying(false);
    }
  };

  if (!sid || !iid) {
    return (
      <div className="p-4">
        <p className="text-slate-500">This booking link is not valid.</p>
      </div>
    );
  }

  const busy = paying || booking;

  return (
    <div>
      <StoreHeaderCard />
      <RentalStoreInfoBar
        storeId={sid}
        itemCount={1}
        title="Book rental"
        subtitle="Select dates, get a quote, then pay advance online"
        actions={
          <>
            <Button size="sm" variant="flat" onPress={() => navigate(`/Store/${sid}/Rental`)}>
              All items
            </Button>
            <Button size="sm" color="secondary" variant="flat" onPress={() => navigate("/Rentals")}>
              My rentals
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div>
          {item ? (
            <RentalItemCard item={item} showCta={false} compact />
          ) : (
            <Card className="Storecard p-4">
              <CardBody>
                <Spinner size="sm" color="secondary" />
              </CardBody>
            </Card>
          )}

          <Card className="Storecard mt-4 border-none shadow-sm">
            <CardBody className="gap-2 text-sm">
              <div className="flex items-center gap-2">
                <Chip size="sm" color="secondary" variant="flat">
                  Razorpay
                </Chip>
                <span className="text-slate-600">
                  Pay advance online (UPI, card, netbanking). Balance at pickup.
                </span>
              </div>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="Storecard">
            <CardBody className="gap-3">
              <p className="font-semibold TextMaincolor m-0">Rental period</p>
              <p className="text-sm text-slate-600 m-0">
                Book at least {minLeadHours} hour{minLeadHours === 1 ? "" : "s"} in advance.
                End time must be after start.
              </p>
              <Input
                type="datetime-local"
                label="Start"
                labelPlacement="outside"
                value={startAt}
                min={minStartAt}
                onChange={(e) => setStartAt(e.target.value)}
                variant="bordered"
                classNames={rentalInputClassNames}
              />
              <Input
                type="datetime-local"
                label="End"
                labelPlacement="outside"
                value={endAt}
                min={minEndAt}
                onChange={(e) => setEndAt(e.target.value)}
                variant="bordered"
                classNames={rentalInputClassNames}
              />
              {quoteResult && !quoteResult.serviceable && (
                <div
                  className="rounded-xl border border-red-300 bg-red-50 px-3 py-2.5"
                  role="alert"
                >
                  <p className="m-0 text-sm font-semibold text-red-800">
                    {quoteResult.reason || "This rental period is not available."}
                  </p>
                </div>
              )}
              <Button
                color="secondary"
                variant="flat"
                onPress={runQuote}
                isLoading={quoting}
                className="w-full font-semibold"
              >
                Get quote
              </Button>
            </CardBody>
          </Card>

          {quoteResult?.serviceable && (
            <Card className="Storecard border border-emerald-200">
              <CardBody className="text-sm gap-2">
                <div className="flex justify-between">
                  <span className="text-slate-700">Total</span>
                  <span className="font-bold Pricecolor">
                    ₹{quoteResult.totalAmount}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700">
                    Advance ({quoteResult.advancePercent}%)
                  </span>
                  <span className="font-semibold text-[#6942CB]">
                    ₹{quoteResult.advanceAmount}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <span className="text-slate-700">Balance at pickup</span>
                  <span className="font-medium text-slate-900">
                    ₹{quoteResult.balanceAmount}
                  </span>
                </div>
              </CardBody>
            </Card>
          )}

          {quoteResult?.serviceable && (
            <Card className="Storecard">
              <CardBody className="gap-3">
                <p className="font-semibold TextMaincolor m-0">Your details</p>
                <Input
                  label="Your name"
                  labelPlacement="outside"
                  value={bookerName}
                  onChange={(e) => setBookerName(e.target.value)}
                  variant="bordered"
                  classNames={rentalInputClassNames}
                />
                <Input
                  label="Phone"
                  labelPlacement="outside"
                  value={bookerPhone}
                  onChange={(e) => setBookerPhone(e.target.value)}
                  variant="bordered"
                  classNames={rentalInputClassNames}
                />
                <RentalDeliveryLocationForm
                  value={deliveryLocation}
                  onChange={setDeliveryLocation}
                  inputClassNames={rentalInputClassNames}
                />
                <div className="space-y-3">
                  <p className="text-sm font-semibold TextMaincolor m-0">Required documents</p>
                  {usesLegacyIdProof ? (
                    <>
                      <p className="text-sm text-slate-600 m-0">
                        ID proof{" "}
                        {settings?.rentalRequireIdProof === false ? "(optional)" : "(required)"}
                      </p>
                      <input
                        type="file"
                        accept="image/*"
                        className="text-sm w-full file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-secondary/10 file:text-secondary file:font-medium"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          if (file) {
                            const err = validateUploadFile(file, { label: "ID proof" });
                            if (err) {
                              toast.error(err);
                              e.target.value = "";
                              return;
                            }
                          }
                          setIdProofFile(file);
                        }}
                      />
                    </>
                  ) : (
                    requiredDocuments.map((docKey) => {
                      const label = getRentalDocumentLabel(docKey, otherDocumentLabel);
                      return (
                        <div key={docKey}>
                          <p className="text-sm text-slate-600 mb-2">{label} (required)</p>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            className="text-sm w-full file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-secondary/10 file:text-secondary file:font-medium"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              if (file) {
                                const err = validateUploadFile(file, { label });
                                if (err) {
                                  toast.error(err);
                                  e.target.value = "";
                                  return;
                                }
                              }
                              setDocumentFiles((prev) => ({ ...prev, [docKey]: file }));
                            }}
                          />
                        </div>
                      );
                    })
                  )}
                </div>
                <Button
                  color="secondary"
                  className="w-full font-semibold"
                  onPress={submitBooking}
                  isLoading={busy}
                >
                  Pay ₹{quoteResult.advanceAmount} & submit booking
                </Button>
                {!userId && (
                  <p className="text-xs text-center text-slate-500 m-0">
                    <Link to="/" className="text-secondary underline">
                      Log in
                    </Link>{" "}
                    to complete booking
                  </p>
                )}
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default RentalBook;
