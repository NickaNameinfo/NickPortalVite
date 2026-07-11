import React from "react";
import {
  Button,
  Card,
  CardBody,
  Input,
  Select,
  SelectItem,
  Spinner,
  Switch,
  Textarea,
} from "@nextui-org/react";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useUpdateStoreMenuPermissionMutation } from "../Settings/Service.mjs";
import { useGetRentalSettingsQuery, useUpdateRentalSettingsMutation } from "./Service.mjs";

const RentalSettings = () => {
  const storeId = getCookie("storeId");
  const { data, isLoading, refetch } = useGetRentalSettingsQuery(storeId, { skip: !storeId });
  const [updateSettings, { isLoading: saving }] = useUpdateRentalSettingsMutation();
  const [updateMenuPermission] = useUpdateStoreMenuPermissionMutation();
  const [form, setForm] = React.useState<any>({});
  const [toggling, setToggling] = React.useState(false);

  React.useEffect(() => {
    if (data?.data) setForm({ ...data.data });
  }, [data]);

  const set = (k: string, v: unknown) => setForm((f: any) => ({ ...f, [k]: v }));

  const persistEnabled = async (nextEnabled: boolean) => {
    if (!storeId) return false;
    setToggling(true);
    try {
      await updateSettings({ storeId, rentalEnabled: nextEnabled }).unwrap();
      try {
        await updateMenuPermission({
          storeId,
          menuKey: "RentalStore",
          enabled: nextEnabled,
        }).unwrap();
      } catch {
        // menu permission may require admin; rental flag still saved
      }
      set("rentalEnabled", nextEnabled);
      await refetch();
      return true;
    } catch (e: any) {
      alert(e?.data?.message || "Failed to update rental store status");
      return false;
    } finally {
      setToggling(false);
    }
  };

  const onToggleEnabled = async (nextEnabled: boolean) => {
    const ok = await persistEnabled(nextEnabled);
    if (!ok) await refetch();
  };

  const save = async () => {
    if (!storeId) return;
    try {
      await updateSettings({
        storeId,
        rentalEnabled: !!form.rentalEnabled,
        rentalBillingMode: form.rentalBillingMode || "auto",
        rentalAdvancePercent: Number(form.rentalAdvancePercent) || 30,
        rentalMinLeadTimeHours: Number(form.rentalMinLeadTimeHours) || 2,
        rentalMaxAdvanceBookingDays: Number(form.rentalMaxAdvanceBookingDays) || 90,
        rentalTermsUrl: form.rentalTermsUrl || null,
        rentalCancellationPolicy: form.rentalCancellationPolicy || null,
        rentalRequireIdProof: form.rentalRequireIdProof !== false,
      }).unwrap();
      await refetch();
      alert("Rental settings saved");
    } catch (e: any) {
      alert(e?.data?.message || "Failed to save rental settings");
    }
  };

  if (!storeId) return <p className="p-4">Store ID required</p>;
  if (isLoading) {
    return (
      <div className="p-8 flex justify-center">
        <Spinner />
      </div>
    );
  }

  const busy = saving || toggling;

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold mb-4">Rental Store Settings</h1>
      <Card className="mb-4 border-violet-200 bg-violet-50">
        <CardBody className="text-sm text-violet-900">
          <p className="font-semibold mb-1">Customer payments</p>
          <p>
            Rental bookings are for customers only. The advance amount is collected online via{" "}
            <strong>Razorpay</strong> at checkout (UPI / card / netbanking).
          </p>
        </CardBody>
      </Card>
      <Card className="mb-4">
        <CardBody className="gap-4">
          <Switch
            isSelected={!!form.rentalEnabled}
            isDisabled={busy}
            onValueChange={onToggleEnabled}
          >
            Enable rental store
          </Switch>
          <Select
            label="Billing mode"
            selectedKeys={[form.rentalBillingMode || "auto"]}
            onChange={(e) => set("rentalBillingMode", e.target.value)}
          >
            <SelectItem key="auto">Auto (cheaper of hour/day)</SelectItem>
            <SelectItem key="hour">Hourly</SelectItem>
            <SelectItem key="day">Daily</SelectItem>
          </Select>
          <Input
            type="number"
            label="Advance payment % (Razorpay)"
            value={String(form.rentalAdvancePercent ?? 30)}
            onValueChange={(v) => set("rentalAdvancePercent", v)}
          />
          <Input
            type="number"
            label="Min lead time (hours)"
            value={String(form.rentalMinLeadTimeHours ?? 2)}
            onValueChange={(v) => set("rentalMinLeadTimeHours", v)}
          />
          <Input
            type="number"
            label="Max advance booking (days)"
            value={String(form.rentalMaxAdvanceBookingDays ?? 90)}
            onValueChange={(v) => set("rentalMaxAdvanceBookingDays", v)}
          />
          <Input
            label="Terms URL"
            value={form.rentalTermsUrl || ""}
            onValueChange={(v) => set("rentalTermsUrl", v)}
          />
          <Textarea
            label="Cancellation policy"
            value={form.rentalCancellationPolicy || ""}
            onValueChange={(v) => set("rentalCancellationPolicy", v)}
          />
          <Switch
            isSelected={form.rentalRequireIdProof !== false}
            onValueChange={(v) => set("rentalRequireIdProof", v)}
          >
            Require ID proof on booking
          </Switch>
          <Button color="primary" isLoading={busy} onPress={save}>
            Save settings
          </Button>
        </CardBody>
      </Card>
    </div>
  );
};

export default RentalSettings;
