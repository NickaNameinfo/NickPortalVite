import React from "react";
import { Chip, Spinner, Switch } from "@nextui-org/react";
import { useUpdateStoreMutation } from "./Service.mjs";
import {
  useLazyGetStoreMenuPermissionsQuery,
  useUpdateStoreMenuPermissionMutation,
} from "../Settings/Service.mjs";
import {
  useLazyGetRentalSettingsQuery,
  useUpdateRentalSettingsMutation,
} from "../RentalStore/Service.mjs";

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

type Props = {
  storeId: string | number;
  storeActive: boolean;
  storeRow?: any;
  onEnabledChange?: (storeId: string, enabled: boolean) => void;
};

export function RentalStoreSwitch({ storeId, storeActive, storeRow, onEnabledChange }: Props) {
  const id = String(storeId);
  const numericId = Number(storeId);

  const [enabled, setEnabled] = React.useState<boolean | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [updateStore] = useUpdateStoreMutation();
  const [updateMenuPermission] = useUpdateStoreMenuPermissionMutation();
  const [updateRentalSettings] = useUpdateRentalSettingsMutation();
  const [fetchRentalSettings] = useLazyGetRentalSettingsQuery();
  const [fetchMenuPerms] = useLazyGetStoreMenuPermissionsQuery();

  const loadEnabled = React.useCallback(async () => {
    if (isTruthyFlag(storeRow?.rentalEnabled)) return true;
    if (isTruthyFlag(storeRow?.menuPermissions?.RentalStore)) return true;

    try {
      const res = await fetchRentalSettings(id, false).unwrap();
      if (res?.data && "rentalEnabled" in res.data) {
        return !!res.data.rentalEnabled;
      }
    } catch {
      /* ignore */
    }

    try {
      const perms = await fetchMenuPerms(id).unwrap();
      if (isTruthyFlag(perms?.data?.RentalStore)) return true;
    } catch {
      /* ignore */
    }

    return false;
  }, [storeRow?.rentalEnabled, storeRow?.menuPermissions?.RentalStore, fetchRentalSettings, fetchMenuPerms, id]);

  React.useEffect(() => {
    let cancelled = false;
    loadEnabled().then((value) => {
      if (!cancelled) setEnabled(value);
    });
    return () => {
      cancelled = true;
    };
  }, [loadEnabled]);

  const onToggle = async (nextEnabled: boolean) => {
    if (saving || nextEnabled === enabled) return;
    const previous = enabled ?? false;
    setEnabled(nextEnabled);
    setSaving(true);

    const errors: string[] = [];
    let settingsOk = false;
    let menuOk = false;

    try {
      const settingsResult = await updateRentalSettings({
        storeId: id,
        rentalEnabled: nextEnabled,
      });
      settingsOk = isApiSuccess(settingsResult);
      if (!settingsOk) errors.push("rental settings");
    } catch {
      errors.push("rental settings");
    }

    try {
      const menuResult = await updateMenuPermission({
        storeId: id,
        menuKey: "RentalStore",
        enabled: nextEnabled,
      });
      menuOk = isApiSuccess(menuResult);
      if (!menuOk) errors.push("menu permission");
    } catch {
      errors.push("menu permission");
    }

    try {
      await updateStore({ id: numericId, rentalEnabled: nextEnabled });
    } catch {
      /* optional */
    }

    setSaving(false);

    if (!settingsOk && !menuOk) {
      setEnabled(previous);
      alert(
        errors.length
          ? `Failed to save rental store for store #${id}.\n${errors.join("\n")}`
          : `Failed to save rental store for store #${id}.`
      );
      return;
    }

    setEnabled(nextEnabled);
    onEnabledChange?.(id, nextEnabled);
  };

  if (enabled === null) {
    return <Spinner size="sm" />;
  }

  return (
    <div className="flex items-center gap-2">
      <Switch
        size="sm"
        isSelected={enabled}
        isDisabled={!storeActive || saving}
        onValueChange={onToggle}
        aria-label="Rental store"
      />
      {enabled ? (
        <Chip size="sm" color="secondary" variant="flat">
          On
        </Chip>
      ) : (
        <Chip size="sm" variant="flat">
          Off
        </Chip>
      )}
    </div>
  );
}

export default RentalStoreSwitch;
