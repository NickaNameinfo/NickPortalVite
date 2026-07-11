import React from "react";
import { Chip, Spinner, Switch } from "@nextui-org/react";
import { useUpdateStoreMutation } from "./Service.mjs";
import {
  useLazyGetStoreMenuPermissionsQuery,
  useUpdateStoreMenuPermissionMutation,
} from "../Settings/Service.mjs";
import {
  useCreateOneDaySettingsMutation,
  useLazyGetOneDaySettingsQuery,
  useUpdateOneDaySettingsMutation,
} from "../OneDayDelivery/Service.mjs";

const DEFAULT_ONE_DAY_SETTINGS = {
  maxDeliveryRadiusKm: 10,
  cutoffTime: "14:00",
  deliveryChargeSlabs: [
    { fromKm: 0, toKm: 3, charge: 30 },
    { fromKm: 3, toKm: 5, charge: 50 },
    { fromKm: 5, toKm: 10, charge: 80 },
  ],
  holidayDates: [] as string[],
  workingHours: {} as Record<string, unknown>,
  requireDeliveryOtp: true,
  requireDeliveryPhoto: false,
  requireDeliverySignature: false,
};

function isTruthyFlag(value: unknown) {
  return value === true || value === "true" || value === 1 || value === "1";
}

function isApiSuccess(result: any) {
  if (result?.error) return false;
  const d = result?.data;
  if (!d) return false;
  if (d.success === false || d.success === "false") return false;
  if (d.success === true || d.success === "true") return true;
  return true;
}

function stripSettingsMeta(data: Record<string, unknown>) {
  const next = { ...data };
  delete next.id;
  delete next.storeId;
  delete next.createdAt;
  delete next.updatedAt;
  return next;
}

type Props = {
  storeId: string | number;
  storeActive: boolean;
  storeRow?: any;
  onEnabledChange?: (storeId: string, enabled: boolean) => void;
};

export function OneDayStoreSwitch({ storeId, storeActive, storeRow, onEnabledChange }: Props) {
  const id = String(storeId);
  const numericId = Number(storeId);

  const [enabled, setEnabled] = React.useState<boolean | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [updateStore] = useUpdateStoreMutation();
  const [updateMenuPermission] = useUpdateStoreMenuPermissionMutation();
  const [updateOneDaySettings] = useUpdateOneDaySettingsMutation();
  const [createOneDaySettings] = useCreateOneDaySettingsMutation();
  const [fetchOneDaySettings] = useLazyGetOneDaySettingsQuery();
  const [fetchMenuPerms] = useLazyGetStoreMenuPermissionsQuery();

  const loadEnabled = React.useCallback(async () => {
    if (isTruthyFlag(storeRow?.oneDayDeliveryEnabled)) return true;
    if (isTruthyFlag(storeRow?.menuPermissions?.OneDayDelivery)) return true;

    try {
      const res = await fetchOneDaySettings(id, false).unwrap();
      if (res?.data && "oneDayDeliveryEnabled" in res.data) {
        return !!res.data.oneDayDeliveryEnabled;
      }
    } catch {
      // no settings row yet
    }

    try {
      const perms = await fetchMenuPerms(id, false).unwrap();
      if (isTruthyFlag(perms?.data?.OneDayDelivery)) return true;
    } catch {
      // ignore
    }

    return false;
  }, [
    fetchMenuPerms,
    fetchOneDaySettings,
    id,
    storeRow?.menuPermissions?.OneDayDelivery,
    storeRow?.oneDayDeliveryEnabled,
  ]);

  React.useEffect(() => {
    let cancelled = false;
    loadEnabled().then((value) => {
      if (!cancelled) setEnabled(value);
    });
    return () => {
      cancelled = true;
    };
  }, [loadEnabled]);

  const persistSettings = async (nextEnabled: boolean) => {
    let payload: Record<string, unknown> = {
      ...DEFAULT_ONE_DAY_SETTINGS,
      oneDayDeliveryEnabled: nextEnabled,
    };

    let hasExisting = false;
    try {
      const existing = await fetchOneDaySettings(id, false).unwrap();
      if (existing?.data) {
        hasExisting = true;
        payload = {
          ...stripSettingsMeta(existing.data as Record<string, unknown>),
          oneDayDeliveryEnabled: nextEnabled,
        };
      }
    } catch {
      // create path
    }

    if (hasExisting) {
      const result = await updateOneDaySettings({ storeId: id, ...payload });
      if (isApiSuccess(result)) return true;
    }

    const createResult = await createOneDaySettings({
      storeId: numericId,
      ...payload,
    });
    if (isApiSuccess(createResult)) return true;

    const updateResult = await updateOneDaySettings({ storeId: id, ...payload });
    return isApiSuccess(updateResult);
  };

  const onToggle = async (nextEnabled: boolean) => {
    if (saving || nextEnabled === enabled) return;
    const previous = enabled ?? false;
    setEnabled(nextEnabled);
    setSaving(true);

    const errors: string[] = [];
    let settingsOk = false;
    let menuOk = false;
    let storeOk = false;

    try {
      settingsOk = await persistSettings(nextEnabled);
      if (!settingsOk) errors.push("one-day settings");
    } catch {
      errors.push("one-day settings");
    }

    try {
      const menuResult = await updateMenuPermission({
        storeId: id,
        menuKey: "OneDayDelivery",
        enabled: nextEnabled,
      });
      menuOk = isApiSuccess(menuResult);
      if (!menuOk) errors.push("menu permission");
    } catch {
      errors.push("menu permission");
    }

    try {
      const storeResult = await updateStore({
        id: numericId,
        oneDayDeliveryEnabled: nextEnabled,
      });
      storeOk = isApiSuccess(storeResult);
    } catch {
      // optional
    }

    setSaving(false);

    if (!settingsOk && !menuOk && !storeOk) {
      setEnabled(previous);
      alert(
        errors.length
          ? `Failed to save one-day delivery for store #${id}.\n${errors.join("\n")}`
          : `Failed to save one-day delivery for store #${id}.`
      );
      return;
    }

    setEnabled(nextEnabled);
    onEnabledChange?.(id, nextEnabled);
  };

  if (enabled === null) {
    return (
      <div className="flex items-center justify-between gap-3 min-w-[180px]">
        <Chip size="sm" variant="flat">Loading…</Chip>
        <Spinner size="sm" />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 min-w-[180px]">
      <Chip
        size="sm"
        variant="flat"
        color={enabled ? "success" : storeActive ? "default" : "warning"}
      >
        {saving ? "Saving…" : enabled ? "Enabled" : storeActive ? "Off" : "Store inactive"}
      </Chip>
      <Switch
        size="sm"
        isDisabled={!storeActive || saving}
        isSelected={enabled}
        aria-label={`One-day delivery for store ${id}`}
        onValueChange={onToggle}
      />
    </div>
  );
}

export default OneDayStoreSwitch;
