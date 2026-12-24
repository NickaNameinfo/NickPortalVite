import React from "react";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Chip,
  DatePicker,
  Divider,
  Image,
  Input,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  Textarea,
} from "@nextui-org/react";
import { CalendarDate } from "@internationalized/date";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useUploadFileMutation } from "../../Service.mjs";
import {
  useGetOneDaySettingsQuery,
  useUpdateOneDaySettingsMutation,
} from "./Service.mjs";

type DeliverySlab = { fromKm: number; toKm: number; charge: number };

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_UPLOAD_LABEL = "2MB";

function validateUploadFile(
  file: File,
  opts: { label: string; maxBytes?: number; allowedTypes?: string[] }
) {
  const maxBytes = opts.maxBytes ?? MAX_UPLOAD_BYTES;
  if (file.size > maxBytes) {
    return `${opts.label} is too large. Max allowed is ${MAX_UPLOAD_LABEL}.`;
  }
  if (opts.allowedTypes?.length && !opts.allowedTypes.includes(file.type)) {
    return `${opts.label} type not supported.`;
  }
  return null;
}

function FileUploadField({
  id,
  label,
  accept,
  hint,
  fileName,
  previewUrl,
  isPdf,
  onSelect,
  onClear,
}: {
  id: string;
  label: string;
  accept: string;
  hint?: string;
  fileName?: string | null;
  previewUrl?: string | null;
  isPdf?: boolean;
  onSelect: (file: File | null) => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">{label}</p>
      {hint ? <p className="text-xs text-default-500">{hint}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={id}
          className="cursor-pointer rounded-lg border border-default-300 px-4 py-2 text-sm hover:bg-default-100"
        >
          Choose file
        </label>
        <input
          id={id}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            onSelect(file);
            e.currentTarget.value = "";
          }}
        />
        <span className="text-xs text-default-500">
          {fileName || "No file selected"}
        </span>
        {(fileName || previewUrl) && (
          <Button size="sm" variant="light" color="danger" onPress={onClear}>
            Remove
          </Button>
        )}
      </div>
      {previewUrl && !isPdf ? (
        <Image
          src={previewUrl}
          alt={label}
          className="max-h-48 max-w-xs rounded-lg border border-default-200 object-contain"
        />
      ) : null}
      {previewUrl && isPdf ? (
        <a
          href={previewUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-primary underline"
        >
          View uploaded document
        </a>
      ) : null}
    </div>
  );
}

const DEFAULT_SLABS: DeliverySlab[] = [
  { fromKm: 0, toKm: 3, charge: 30 },
  { fromKm: 3, toKm: 5, charge: 50 },
  { fromKm: 5, toKm: 10, charge: 80 },
];

const WEEKDAYS = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
] as const;

type DayKey = (typeof WEEKDAYS)[number]["key"];

type WorkingHoursForm = Record<
  DayKey,
  { enabled: boolean; open: string; close: string }
>;

function createDefaultWorkingHours(): WorkingHoursForm {
  return WEEKDAYS.reduce((acc, { key }) => {
    acc[key] = { enabled: false, open: "09:00", close: "21:00" };
    return acc;
  }, {} as WorkingHoursForm);
}

function getMaxSlabKm(slabs: DeliverySlab[]) {
  if (!Array.isArray(slabs) || slabs.length === 0) return 0;
  return Math.max(...slabs.map((s) => Number(s.toKm) || 0));
}

function normalizeSlabs(slabs: unknown): DeliverySlab[] {
  if (!Array.isArray(slabs) || slabs.length === 0) return [...DEFAULT_SLABS];
  return slabs.map((s: any) => ({
    fromKm: Number(s?.fromKm ?? 0),
    toKm: Number(s?.toKm ?? 0),
    charge: Number(s?.charge ?? 0),
  }));
}

function normalizeHolidayDates(dates: unknown): string[] {
  if (!Array.isArray(dates)) return [];
  return dates
    .map((d) => String(d).slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
}

function normalizeWorkingHours(hours: unknown): WorkingHoursForm {
  const base = createDefaultWorkingHours();
  if (!hours || typeof hours !== "object") return base;

  WEEKDAYS.forEach(({ key }) => {
    const day = (hours as Record<string, any>)[key];
    if (day && typeof day === "object") {
      base[key] = {
        enabled: true,
        open: String(day.open || "09:00").slice(0, 5),
        close: String(day.close || "21:00").slice(0, 5),
      };
    }
  });

  return base;
}

function workingHoursToPayload(hours: WorkingHoursForm) {
  const payload: Record<string, { open: string; close: string }> = {};
  WEEKDAYS.forEach(({ key }) => {
    const day = hours[key];
    if (day.enabled) {
      payload[key] = { open: day.open, close: day.close };
    }
  });
  return payload;
}

function formatHolidayLabel(dateStr: string) {
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const OneDaySettings = () => {
  const storeId = getCookie("storeId");
  const { data, isLoading, refetch } = useGetOneDaySettingsQuery(storeId, {
    skip: !storeId,
  });
  const [updateSettings, { isLoading: saving }] = useUpdateOneDaySettingsMutation();
  const [uploadFile] = useUploadFileMutation();
  const [form, setForm] = React.useState<any>({});
  const [newHolidayDate, setNewHolidayDate] = React.useState<CalendarDate | null>(null);
  const [qrFile, setQrFile] = React.useState<File | null>(null);
  const [returnPolicyFile, setReturnPolicyFile] = React.useState<File | null>(null);
  const [qrPreviewUrl, setQrPreviewUrl] = React.useState<string | null>(null);
  const [returnPolicyPreviewUrl, setReturnPolicyPreviewUrl] = React.useState<string | null>(null);
  const [locating, setLocating] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (qrPreviewUrl?.startsWith("blob:")) URL.revokeObjectURL(qrPreviewUrl);
      if (returnPolicyPreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(returnPolicyPreviewUrl);
      }
    };
  }, [qrPreviewUrl, returnPolicyPreviewUrl]);

  React.useEffect(() => {
    if (data?.data) {
      const normalizedSlabs = normalizeSlabs(data.data.deliveryChargeSlabs);
      const savedRadius = Number(data.data.maxDeliveryRadiusKm) || 10;
      setForm({
        ...data.data,
        deliveryChargeSlabs: normalizedSlabs,
        holidayDates: normalizeHolidayDates(data.data.holidayDates),
        workingHours: normalizeWorkingHours(data.data.workingHours),
        maxDeliveryRadiusKm: savedRadius,
      });
      setQrPreviewUrl(data.data.oneDayPaymentQrUrl || null);
      setReturnPolicyPreviewUrl(data.data.oneDayReturnPolicyUrl || null);
    }
  }, [data]);

  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  const slabs: DeliverySlab[] = Array.isArray(form.deliveryChargeSlabs)
    ? form.deliveryChargeSlabs
    : DEFAULT_SLABS;
  const holidayDates: string[] = Array.isArray(form.holidayDates)
    ? form.holidayDates
    : [];
  const workingHours: WorkingHoursForm = normalizeWorkingHours(form.workingHours);

  const syncSlabs = (nextSlabs: DeliverySlab[]) => {
    const maxSlabKm = getMaxSlabKm(nextSlabs);
    setForm((f: any) => ({
      ...f,
      deliveryChargeSlabs: nextSlabs,
      maxDeliveryRadiusKm: Math.max(Number(f?.maxDeliveryRadiusKm) || 0, maxSlabKm),
    }));
  };

  const updateSlab = (index: number, field: keyof DeliverySlab, value: string) => {
    const next = slabs.map((slab, i) =>
      i === index ? { ...slab, [field]: Number(value) || 0 } : slab
    );
    syncSlabs(next);
  };

  const addSlab = () => {
    const last = slabs[slabs.length - 1];
    const fromKm = last ? last.toKm : 0;
    syncSlabs([...slabs, { fromKm, toKm: fromKm + 2, charge: 0 }]);
  };

  const removeSlab = (index: number) => {
    if (slabs.length <= 1) return;
    syncSlabs(slabs.filter((_, i) => i !== index));
  };

  const addHoliday = () => {
    if (!newHolidayDate) return;
    const dateStr = `${newHolidayDate.year}-${String(newHolidayDate.month).padStart(2, "0")}-${String(newHolidayDate.day).padStart(2, "0")}`;
    if (holidayDates.includes(dateStr)) {
      alert("This date is already added.");
      return;
    }
    set("holidayDates", [...holidayDates, dateStr].sort());
    setNewHolidayDate(null);
  };

  const removeHoliday = (dateStr: string) => {
    set(
      "holidayDates",
      holidayDates.filter((d) => d !== dateStr)
    );
  };

  const updateWorkingDay = (
    key: DayKey,
    field: "enabled" | "open" | "close",
    value: boolean | string
  ) => {
    set("workingHours", {
      ...workingHours,
      [key]: { ...workingHours[key], [field]: value },
    });
  };

  const maxSlabKm = getMaxSlabKm(slabs);

  const fillFromCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported in this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = Number(position.coords.latitude.toFixed(6));
        const longitude = Number(position.coords.longitude.toFixed(6));
        setForm((f: any) => ({
          ...f,
          storeLatitude: latitude,
          storeLongitude: longitude,
        }));
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err?.code === 1) {
          alert("Location permission denied. Allow location access and try again.");
          return;
        }
        alert(err?.message || "Could not get current location");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const onSave = async () => {
    try {
      for (const slab of slabs) {
        if (slab.fromKm >= slab.toKm) {
          alert("Each delivery slab must have 'To km' greater than 'From km'.");
          return;
        }
        if (slab.charge < 0) {
          alert("Delivery charge cannot be negative.");
          return;
        }
      }

      const typedRadius = Number(form.maxDeliveryRadiusKm);
      if (!Number.isFinite(typedRadius) || typedRadius <= 0) {
        alert("Enter a valid max delivery radius.");
        return;
      }
      if (typedRadius < maxSlabKm) {
        alert(
          `Max delivery radius must be at least ${maxSlabKm} km (your furthest distance slab).`
        );
        return;
      }

      let oneDayPaymentQrUrl = form.oneDayPaymentQrUrl || null;
      let oneDayReturnPolicyUrl = form.oneDayReturnPolicyUrl || null;

      if (qrFile) {
        const msg = validateUploadFile(qrFile, {
          label: "Payment QR code",
          allowedTypes: ["image/png", "image/jpeg", "image/jpg", "image/webp"],
        });
        if (msg) {
          alert(msg);
          return;
        }
        const fd = new FormData();
        fd.append("file", qrFile);
        fd.append("storeName", String(storeId));
        const res = await uploadFile(fd).unwrap();
        if (!res?.success || !res?.fileUrl) {
          alert("Failed to upload payment QR code.");
          return;
        }
        oneDayPaymentQrUrl = res.fileUrl;
      }

      if (returnPolicyFile) {
        const msg = validateUploadFile(returnPolicyFile, {
          label: "Return policy document",
          allowedTypes: [
            "application/pdf",
            "image/png",
            "image/jpeg",
            "image/jpg",
            "image/webp",
          ],
        });
        if (msg) {
          alert(msg);
          return;
        }
        const fd = new FormData();
        fd.append("file", returnPolicyFile);
        fd.append("storeName", String(storeId));
        const res = await uploadFile(fd).unwrap();
        if (!res?.success || !res?.fileUrl) {
          alert("Failed to upload return policy document.");
          return;
        }
        oneDayReturnPolicyUrl = res.fileUrl;
      }

      const payload = {
        ...form,
        deliveryChargeSlabs: slabs,
        holidayDates,
        workingHours: workingHoursToPayload(workingHours),
        maxDeliveryRadiusKm: typedRadius,
        storeLatitude: form.storeLatitude ? Number(form.storeLatitude) : null,
        storeLongitude: form.storeLongitude ? Number(form.storeLongitude) : null,
        oneDayPaymentQrUrl,
        oneDayReturnPolicyUrl,
      };
      await updateSettings({ storeId, ...payload }).unwrap();
      setQrFile(null);
      setReturnPolicyFile(null);
      if (qrPreviewUrl?.startsWith("blob:")) URL.revokeObjectURL(qrPreviewUrl);
      if (returnPolicyPreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(returnPolicyPreviewUrl);
      }
      setQrPreviewUrl(oneDayPaymentQrUrl);
      setReturnPolicyPreviewUrl(oneDayReturnPolicyUrl);
      refetch();
      alert("Settings saved");
    } catch (e: any) {
      alert(e?.data?.message || "Failed to save settings");
    }
  };

  const handleQrSelect = (file: File | null) => {
    if (!file) return;
    const msg = validateUploadFile(file, {
      label: "Payment QR code",
      allowedTypes: ["image/png", "image/jpeg", "image/jpg", "image/webp"],
    });
    if (msg) {
      alert(msg);
      return;
    }
    if (qrPreviewUrl?.startsWith("blob:")) URL.revokeObjectURL(qrPreviewUrl);
    setQrFile(file);
    setQrPreviewUrl(URL.createObjectURL(file));
  };

  const handleReturnPolicySelect = (file: File | null) => {
    if (!file) return;
    const msg = validateUploadFile(file, {
      label: "Return policy document",
      allowedTypes: [
        "application/pdf",
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp",
      ],
    });
    if (msg) {
      alert(msg);
      return;
    }
    if (returnPolicyPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(returnPolicyPreviewUrl);
    }
    setReturnPolicyFile(file);
    if (file.type === "application/pdf") {
      setReturnPolicyPreviewUrl(URL.createObjectURL(file));
    } else {
      setReturnPolicyPreviewUrl(URL.createObjectURL(file));
    }
  };

  const clearQr = () => {
    if (qrPreviewUrl?.startsWith("blob:")) URL.revokeObjectURL(qrPreviewUrl);
    setQrFile(null);
    setQrPreviewUrl(null);
    set("oneDayPaymentQrUrl", null);
  };

  const clearReturnPolicy = () => {
    if (returnPolicyPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(returnPolicyPreviewUrl);
    }
    setReturnPolicyFile(null);
    setReturnPolicyPreviewUrl(null);
    set("oneDayReturnPolicyUrl", null);
  };

  if (!storeId) return <p className="p-4">Store ID required</p>;
  if (isLoading) return <p className="p-4">Loading...</p>;

  return (
    <div className="p-4">
      <Card>
        <CardHeader>
          <h1 className="text-xl font-bold">One-Day Delivery Settings</h1>
        </CardHeader>
        <CardBody className="gap-6">
          <Switch
            isSelected={!!form.oneDayDeliveryEnabled}
            onValueChange={(v) => set("oneDayDeliveryEnabled", v)}
          >
            Enable one-day delivery for this store
          </Switch>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Max delivery radius (km)"
              type="number"
              min={0}
              step="0.1"
              description={
                maxSlabKm > 0
                  ? `Must be at least your furthest distance slab (${maxSlabKm} km). You can set a larger coverage area.`
                  : "How far from the store you will deliver."
              }
              value={String(form.maxDeliveryRadiusKm ?? "")}
              onChange={(e) => set("maxDeliveryRadiusKm", e.target.value)}
            />
            <Input
              label="Cutoff time"
              type="time"
              value={form.cutoffTime || "14:00"}
              onChange={(e) => set("cutoffTime", e.target.value)}
            />
            <Input
              label="Store latitude"
              value={String(form.storeLatitude ?? "")}
              onChange={(e) => set("storeLatitude", e.target.value)}
              placeholder="e.g. 13.082700"
            />
            <Input
              label="Store longitude"
              value={String(form.storeLongitude ?? "")}
              onChange={(e) => set("storeLongitude", e.target.value)}
              placeholder="e.g. 80.270700"
            />
            <div className="md:col-span-2 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="flat"
                color="primary"
                isLoading={locating}
                onPress={fillFromCurrentLocation}
              >
                Get current location
              </Button>
              {form.storeLatitude && form.storeLongitude ? (
                <a
                  href={`https://www.google.com/maps?q=${form.storeLatitude},${form.storeLongitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-primary underline"
                >
                  Open in Maps
                </a>
              ) : (
                <span className="text-xs text-default-500">
                  Fills latitude and longitude from this device's GPS
                </span>
              )}
            </div>
            <Input
              label="Same-day promise text"
              value={form.sameDayPromiseText || ""}
              onChange={(e) => set("sameDayPromiseText", e.target.value)}
            />
            <Input
              label="Next-day promise text"
              value={form.nextDayPromiseText || ""}
              onChange={(e) => set("nextDayPromiseText", e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <h2 className="text-lg font-semibold">Delivery charge by distance</h2>
              <p className="text-sm text-default-500">
                Set how much you charge based on how far the customer is from your store.
              </p>
            </div>
            <Table aria-label="Delivery charge slabs" removeWrapper>
              <TableHeader>
                <TableColumn>From (km)</TableColumn>
                <TableColumn>To (km)</TableColumn>
                <TableColumn>Charge (₹)</TableColumn>
                <TableColumn width={80}> </TableColumn>
              </TableHeader>
              <TableBody>
                {slabs.map((slab, index) => (
                  <TableRow key={index}>
                    <TableCell>
                      <Input
                        type="number"
                        size="sm"
                        min={0}
                        value={String(slab.fromKm)}
                        onChange={(e) => updateSlab(index, "fromKm", e.target.value)}
                        aria-label={`From km row ${index + 1}`}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        size="sm"
                        min={0}
                        value={String(slab.toKm)}
                        onChange={(e) => updateSlab(index, "toKm", e.target.value)}
                        aria-label={`To km row ${index + 1}`}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        size="sm"
                        min={0}
                        value={String(slab.charge)}
                        onChange={(e) => updateSlab(index, "charge", e.target.value)}
                        aria-label={`Charge row ${index + 1}`}
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        color="danger"
                        variant="light"
                        isDisabled={slabs.length <= 1}
                        onPress={() => removeSlab(index)}
                      >
                        Remove
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Button size="sm" variant="flat" color="primary" onPress={addSlab}>
              Add distance slab
            </Button>
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <h2 className="text-lg font-semibold">Holiday dates</h2>
              <p className="text-sm text-default-500">
                Pick dates when one-day delivery is not available (e.g. public holidays).
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <DatePicker
                label="Add a holiday"
                value={newHolidayDate}
                onChange={setNewHolidayDate}
                variant="bordered"
                className="max-w-xs"
              />
              <Button
                color="primary"
                variant="flat"
                onPress={addHoliday}
                isDisabled={!newHolidayDate}
              >
                Add date
              </Button>
            </div>
            {holidayDates.length === 0 ? (
              <p className="text-sm text-default-400">No holidays added yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {holidayDates.map((dateStr) => (
                  <Chip
                    key={dateStr}
                    onClose={() => removeHoliday(dateStr)}
                    variant="flat"
                    color="warning"
                  >
                    {formatHolidayLabel(dateStr)}
                  </Chip>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <h2 className="text-lg font-semibold">Working hours</h2>
              <p className="text-sm text-default-500">
                Choose which days you accept one-day orders and your open hours.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {WEEKDAYS.map(({ key, label }) => {
                const day = workingHours[key];
                return (
                  <div
                    key={key}
                    className="grid grid-cols-1 sm:grid-cols-[140px_1fr_1fr] gap-3 items-center p-3 rounded-lg bg-default-50"
                  >
                    <Switch
                      isSelected={!!day?.enabled}
                      onValueChange={(v) => updateWorkingDay(key, "enabled", v)}
                    >
                      {label}
                    </Switch>
                    <Input
                      label="Opens at"
                      type="time"
                      size="sm"
                      value={day?.open || "09:00"}
                      isDisabled={!day?.enabled}
                      onChange={(e) => updateWorkingDay(key, "open", e.target.value)}
                    />
                    <Input
                      label="Closes at"
                      type="time"
                      size="sm"
                      value={day?.close || "21:00"}
                      isDisabled={!day?.enabled}
                      onChange={(e) => updateWorkingDay(key, "close", e.target.value)}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            {/* <Switch
              isSelected={form.requireDeliveryOtp !== false}
              onValueChange={(v) => set("requireDeliveryOtp", v)}
            >
              Require OTP
            </Switch> */}
            <Switch
              isSelected={!!form.requireDeliveryPhoto}
              onValueChange={(v) => set("requireDeliveryPhoto", v)}
            >
              Require photo
            </Switch>
            {/* <Switch
              isSelected={!!form.requireDeliverySignature}
              onValueChange={(v) => set("requireDeliverySignature", v)}
            >
              Require signature
            </Switch> */}
          </div>

          <Divider />

          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-semibold">Payment acceptance</h2>
              <p className="text-sm text-default-500">
                Upload your UPI QR code and UPI ID so customers can pay online. Delivery staff can show this when collecting payment.
              </p>
            </div>
            <Input
              label="UPI ID"
              placeholder="yourstore@upi"
              value={form.oneDayUpiId || ""}
              onChange={(e) => set("oneDayUpiId", e.target.value)}
            />
            <FileUploadField
              id="oneDayPaymentQr"
              label="Payment QR code"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              hint="PNG or JPG, max 2MB"
              fileName={qrFile?.name || (form.oneDayPaymentQrUrl ? "Saved QR code" : null)}
              previewUrl={qrPreviewUrl}
              onSelect={handleQrSelect}
              onClear={clearQr}
            />
          </div>

          <Divider />

          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-semibold">Bank details</h2>
              <p className="text-sm text-default-500">
                Used for COD collection remittance, payment returns, and refund transfers to customers.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Account holder name"
                value={form.accountHolderName || ""}
                onChange={(e) => set("accountHolderName", e.target.value)}
              />
              <Input
                label="Bank name"
                value={form.bankName || ""}
                onChange={(e) => set("bankName", e.target.value)}
              />
              <Input
                label="Account number"
                value={form.accountNo || ""}
                onChange={(e) => set("accountNo", e.target.value)}
              />
              <Input
                label="IFSC code"
                value={form.IFSC || ""}
                onChange={(e) => set("IFSC", e.target.value.toUpperCase())}
              />
              <Input
                label="Branch"
                className="md:col-span-2"
                value={form.branch || ""}
                onChange={(e) => set("branch", e.target.value)}
              />
            </div>
            <Textarea
              label="Payment return instructions"
              placeholder="How customers should request refunds or payment returns (e.g. share order ID, UPI, or bank details)."
              minRows={3}
              value={form.oneDayPaymentReturnNote || ""}
              onChange={(e) => set("oneDayPaymentReturnNote", e.target.value)}
            />
          </div>

          <Divider />

          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-semibold">Order return policy</h2>
              <p className="text-sm text-default-500">
                Upload a return policy document and/or write a short policy shown to customers.
              </p>
            </div>
            <FileUploadField
              id="oneDayReturnPolicy"
              label="Return policy document"
              accept="application/pdf,image/png,image/jpeg,image/jpg,image/webp"
              hint="PDF or image, max 2MB"
              fileName={
                returnPolicyFile?.name ||
                (form.oneDayReturnPolicyUrl ? "Saved return policy" : null)
              }
              previewUrl={returnPolicyPreviewUrl}
              isPdf={
                !!returnPolicyFile?.type?.includes("pdf") ||
                String(form.oneDayReturnPolicyUrl || "").toLowerCase().includes(".pdf")
              }
              onSelect={handleReturnPolicySelect}
              onClear={clearReturnPolicy}
            />
            <Textarea
              label="Return policy text"
              placeholder="Describe return window, conditions, and how customers can initiate a return."
              minRows={4}
              value={form.oneDayReturnPolicyText || ""}
              onChange={(e) => set("oneDayReturnPolicyText", e.target.value)}
            />
          </div>

          <Button color="primary" onPress={onSave} isLoading={saving}>
            Save settings
          </Button>
        </CardBody>
      </Card>
    </div>
  );
};

export default OneDaySettings;
