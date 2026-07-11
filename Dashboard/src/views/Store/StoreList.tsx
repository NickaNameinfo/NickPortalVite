import React from "react";
import { TableList } from "../../Components/Table/TableList";
import {
  useGetStoreQuery,
  useDeleteStoreMutation,
  useUpdateStoreMutation,
} from "./Service.mjs";
import { OneDayStoreSwitch } from "./OneDayStoreSwitch";
import { RentalStoreSwitch } from "./RentalStoreSwitch";
import {
  Button,
  Chip,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  User,
} from "@nextui-org/react";
import { useNavigate } from "react-router-dom";
import { getCookie, setCookie } from "../../JsFiles/CommonFunction.mjs";

function isStoreActive(store: any) {
  const status = store?.status;
  if (status === 1 || status === "1" || status === true) return true;
  const normalized = String(status || "").toLowerCase();
  return normalized === "active" || normalized === "1";
}

function isTruthyFlag(value: unknown) {
  return value === true || value === "true" || value === 1 || value === "1";
}

function isOneDayEnabled(store: any, oneDayStatus: Record<string, boolean>) {
  const id = String(store?.id ?? "");
  if (oneDayStatus[id] !== undefined) return oneDayStatus[id];
  return isTruthyFlag(store?.oneDayDeliveryEnabled) || isTruthyFlag(store?.menuPermissions?.OneDayDelivery);
}

function isRentalEnabled(store: any, rentalStatus: Record<string, boolean>) {
  const id = String(store?.id ?? "");
  if (rentalStatus[id] !== undefined) return rentalStatus[id];
  return isTruthyFlag(store?.rentalEnabled) || isTruthyFlag(store?.menuPermissions?.RentalStore);
}

const StoreList = () => {
  const navigate = useNavigate();
  const currentRole = getCookie("role");

  const [DeleteData] = useDeleteStoreMutation();
  const [UpdateStore, { isLoading: isUpdatingStore }] = useUpdateStoreMutation();
  const { data, refetch } = useGetStoreQuery(undefined, { refetchOnMountOrArgChange: true });
  const [oneDayStatus, setOneDayStatus] = React.useState<Record<string, boolean>>({});
  const [rentalStatus, setRentalStatus] = React.useState<Record<string, boolean>>({});

  const stores = React.useMemo(
    () => (data?.data || []).filter((s: any) => !Boolean(s?.isTrashed)),
    [data?.data]
  );

  const onOneDayEnabledChange = React.useCallback((storeId: string, enabled: boolean) => {
    setOneDayStatus((prev) => ({ ...prev, [storeId]: enabled }));
  }, []);

  const onRentalEnabledChange = React.useCallback((storeId: string, enabled: boolean) => {
    setRentalStatus((prev) => ({ ...prev, [storeId]: enabled }));
  }, []);

  const defaultCloumns = [
    "storename",
    "deliveryPartner",
    "shiprocketPickupLocation",
    "oneDayDelivery",
    "rentalStore",
    "storeaddress",
    "ownername",
    "phone",
    "email",
    "actions",
    "status",
  ];

  const columns = [
    { name: "S.No", id: "id", sortable: true },
    { name: "storename", id: "storename", sortable: true },
    { name: "Delivery partner", id: "deliveryPartner", sortable: true },
    { name: "Shiprocket pickup", id: "shiprocketPickupLocation", sortable: true },
    { name: "One-day delivery", id: "oneDayDelivery", sortable: true },
    { name: "Rental store", id: "rentalStore", sortable: true },
    { name: "storeaddress", id: "storeaddress", sortable: true },
    { name: "email", id: "email", sortable: true },
    { name: "phone", id: "phone" },
    { name: "Actions", id: "actions" },
    { name: "Status", id: "status" },
  ];

  const statusColorMap = {
    active: "success",
    paused: "danger",
    vacation: "warning",
  };

  const onDelete = React.useCallback(
    async (deleteID: any) => {
      if (!deleteID) return;
      try {
        const result = await DeleteData(deleteID).unwrap();
        if (result?.success) {
          refetch();
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error("[StoreList] Delete failed", e);
      }
    },
    [DeleteData, refetch]
  );

  const renderCell = React.useCallback(
    (user, columnKey) => {
      const cellValue = user[columnKey];
      switch (columnKey) {
        case "storename":
          return (
            <User
              avatarProps={{ radius: "lg", src: user.avatar }}
              description={user.email}
              name={cellValue}
            >
              {user.email}
            </User>
          );
        case "deliveryPartner": {
          const partner = String(user?.deliveryPartner || "").toLowerCase();
          const isShiprocket = partner === "shiprocket";
          return (
            <div className="flex items-center justify-between gap-2">
              <Chip
                size="sm"
                variant="flat"
                color={isShiprocket ? "secondary" : "default"}
                className="capitalize"
              >
                {isShiprocket ? "Shiprocket" : "None"}
              </Chip>
              <Dropdown>
                <DropdownTrigger>
                  <Button size="sm" variant="flat" isDisabled={isUpdatingStore}>
                    Map
                  </Button>
                </DropdownTrigger>
                <DropdownMenu aria-label="Delivery partner mapping">
                  <DropdownItem
                    onPress={async () => {
                      try {
                        await UpdateStore({ id: user?.id, deliveryPartner: "shiprocket" }).unwrap();
                        refetch();
                      } catch (e) {
                        // eslint-disable-next-line no-console
                        console.error("[StoreList] deliveryPartner update failed", e);
                      }
                    }}
                  >
                    Shiprocket
                  </DropdownItem>
                  <DropdownItem
                    onPress={async () => {
                      try {
                        await UpdateStore({ id: user?.id, deliveryPartner: null }).unwrap();
                        refetch();
                      } catch (e) {
                        // eslint-disable-next-line no-console
                        console.error("[StoreList] deliveryPartner update failed", e);
                      }
                    }}
                  >
                    None (local)
                  </DropdownItem>
                </DropdownMenu>
              </Dropdown>
            </div>
          );
        }
        case "shiprocketPickupLocation": {
          const partner = String(user?.deliveryPartner || "").toLowerCase();
          const pickup = String(user?.shiprocketPickupLocation || "");
          if (partner !== "shiprocket") {
            return <span className="text-default-400 text-xs">—</span>;
          }
          return (
            <div className="flex items-center justify-between gap-2">
              <Chip size="sm" variant="flat" color={pickup ? "secondary" : "warning"}>
                {pickup ? pickup : "Set pickup"}
              </Chip>
              <Button
                size="sm"
                variant="flat"
                isDisabled={isUpdatingStore}
                onPress={async () => {
                  const v = window.prompt(
                    "Enter Shiprocket pickup location name (as configured in Shiprocket). Example: Primary",
                    pickup || "Primary"
                  );
                  if (v == null) return;
                  try {
                    await UpdateStore({ id: user?.id, shiprocketPickupLocation: String(v).trim() || null }).unwrap();
                    refetch();
                  } catch (e) {
                    // eslint-disable-next-line no-console
                    console.error("[StoreList] pickup location update failed", e);
                  }
                }}
              >
                Edit
              </Button>
            </div>
          );
        }
        case "oneDayDelivery": {
          if (currentRole !== "0") {
            return <span className="text-default-400 text-xs">—</span>;
          }
          return (
            <OneDayStoreSwitch
              key={`oneday-${user?.id}`}
              storeId={user?.id}
              storeActive={isStoreActive(user)}
              storeRow={user}
              onEnabledChange={onOneDayEnabledChange}
            />
          );
        }
        case "rentalStore": {
          if (currentRole !== "0") {
            return <span className="text-default-400 text-xs">—</span>;
          }
          return (
            <RentalStoreSwitch
              key={`rental-${user?.id}`}
              storeId={user?.id}
              storeActive={isStoreActive(user)}
              storeRow={user}
              onEnabledChange={onRentalEnabledChange}
            />
          );
        }
        case "status":
          return (
            <Chip
              className="capitalize"
              color={statusColorMap[user.status]}
              size="lg"
              variant="flat"
            >
              {cellValue}
            </Chip>
          );
        case "actions": {
          const storeId = String(user?.id ?? "");
          const mapped = isOneDayEnabled(user, oneDayStatus);
          const rentalMapped = isRentalEnabled(user, rentalStatus);
          return (
            <div className="relative flex justify-end items-center gap-2">
              <Dropdown>
                <DropdownTrigger>
                  <Button size="sm" variant="flat">
                    Action
                  </Button>
                </DropdownTrigger>
                <DropdownMenu aria-label="Store actions">
                  <DropdownItem
                    key="edit"
                    onPress={() => {
                      navigate(`/Stores/Edit/${user?.id}`);
                    }}
                  >
                    Edit
                  </DropdownItem>
                  {mapped && currentRole === "0" ? (
                    <DropdownItem
                      key="oneday-admin"
                      onPress={() => navigate("/OneDay/AdminReports/orders")}
                    >
                      One-day reports
                    </DropdownItem>
                  ) : null}
                  {mapped && currentRole !== "0" ? (
                    <DropdownItem
                      key="oneday-store"
                      onPress={() => {
                        setCookie("storeId", storeId, 60 * 24 * 7);
                        navigate("/OneDay");
                      }}
                    >
                      One-day delivery
                    </DropdownItem>
                  ) : null}
                  {rentalMapped && currentRole !== "0" ? (
                    <DropdownItem
                      key="rental-store"
                      onPress={() => {
                        setCookie("storeId", storeId, 60 * 24 * 7);
                        navigate("/Rental");
                      }}
                    >
                      Rental store
                    </DropdownItem>
                  ) : null}
                  <DropdownItem
                    key="delete"
                    className="text-danger"
                    color="danger"
                    onPress={() => {
                      onDelete(user?.id);
                    }}
                  >
                    Delete
                  </DropdownItem>
                </DropdownMenu>
              </Dropdown>
            </div>
          );
        }
        default:
          return cellValue;
      }
    },
    [
      UpdateStore,
      currentRole,
      isUpdatingStore,
      navigate,
      onDelete,
      onOneDayEnabledChange,
      oneDayStatus,
      refetch,
    ]
  );

  return (
    <div className="mx-2">
      {data && (
        <TableList
          defaultCloumns={defaultCloumns}
          renderCell={renderCell}
          columns={columns}
          tableItems={stores}
          isStatusFilter={true}
          showColumnsFilter={false}
        />
      )}
    </div>
  );
};

export default StoreList;
