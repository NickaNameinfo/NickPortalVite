import {
  Modal,
  ModalBody,
  ModalContent,
  Button,
  Chip,
  Tooltip,
} from "@nextui-org/react";
import React from "react";
import {
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
} from "@nextui-org/react";
import { ModalCloseIcon } from "../Icons";
import {
  useGetOrderByOrderIdQuery,
  useLazyShiprocketTrackAwbQuery,
} from "../../views/pages/Store/Service.mjs";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useAppDispatch, useAppSelector } from "../Common/hooks";
import {
  onUpdateOrderModal,
  onUpdateProductDetailsModal,
} from "../Common/globalSlice";
import { useNavigate } from "react-router-dom";
import { formatAppDateTime } from "../../utils/dateTime.mjs";

const columns = [
  { name: "Product", uid: "productImage" },
  { name: "Product Name", uid: "productName" },
  { name: "Qty", uid: "qty" },
  { name: "Price", uid: "grandtotal" },
  { name: "Delivery", uid: "deliveryPartner" },
  { name: "Status", uid: "status" },
  { name: "Del. date", uid: "deliverydate" },
  { name: "Action", uid: "actions" },
];

function isOneDayOrder(row: any) {
  return String(row?.deliveryType || "").toLowerCase() === "one_day";
}

function parseDeliveryAddress(row: any) {
  try {
    const raw = row?.deliveryAddress;
    if (raw && typeof raw === "object") return raw;
    if (!raw) return null;
    return JSON.parse(String(raw));
  } catch {
    return null;
  }
}

function formatOneDayStatus(status: string) {
  if (!status) return "placed";
  return String(status).replace(/_/g, " ");
}

const ONE_DAY_STATUS_COLOR: Record<string, "default" | "primary" | "success" | "warning" | "danger"> = {
  placed: "default",
  assigned: "primary",
  picked_up: "warning",
  out_for_delivery: "warning",
  delivered: "success",
  cancelled: "danger",
};

export const OrderCard = () => {
  const userId = getCookie("id") || localStorage.getItem("id");
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [trackAwb, { isFetching: isTracking }] = useLazyShiprocketTrackAwbQuery();
  const {
    data: orderList,
    refetch: orderListRefetch,
  } = useGetOrderByOrderIdQuery(Number(userId), { skip: !userId });

  const isOPenOrderModal = useAppSelector(
    (state) => state.globalConfig.isOpenOrderModal
  );

  React.useEffect(() => {
    if (isOPenOrderModal) {
      orderListRefetch();
    }
  }, [isOPenOrderModal, orderListRefetch]);

  const renderCell = React.useCallback(
    (data: any, columnKey: string) => {
      switch (columnKey) {
        case "productImage":
          return (
            <img
              alt=""
              src={data?.products?.[0]?.photo}
              className="w-10 h-10 rounded-lg object-cover"
            />
          );
        case "productName":
          return (
            <p className="text-sm font-medium truncate max-w-[120px]">
              {data?.products?.[0]?.name}
            </p>
          );
        case "grandtotal":
          return (
            <p className="text-sm font-semibold m-0">
              ₹{Number(data?.grandtotal || 0).toLocaleString()}
            </p>
          );
        case "actions":
          return (
            <div className="flex flex-wrap items-center gap-1">
              <Button
                size="sm"
                variant="bordered"
                color="warning"
                className="min-w-0 h-7 text-xs"
                onClick={() => {
                  dispatch(
                    onUpdateProductDetailsModal({
                      isOpen: true,
                      item: data?.products?.[0],
                    })
                  );
                }}
              >
                View
              </Button>
              {isOneDayOrder(data) && (
                <Button
                  size="sm"
                  variant="flat"
                  color="success"
                  className="min-w-0 h-7 text-xs"
                  onClick={() => {
                    dispatch(onUpdateOrderModal(false));
                    navigate(`/Orders/${data.id}/track`);
                  }}
                >
                  Track
                </Button>
              )}
              {String(data?.deliveryPartner || "").toLowerCase() === "shiprocket" &&
                data?.shiprocketAwb && (
                  <Button
                    size="sm"
                    variant="flat"
                    color="secondary"
                    className="min-w-0 h-7 text-xs"
                    isDisabled={isTracking}
                    onClick={async () => {
                      try {
                        const out = await trackAwb(String(data.shiprocketAwb)).unwrap();
                        const sr = out?.data ?? out;
                        const track =
                          sr?.tracking_data?.track_status ||
                          sr?.tracking_data?.shipment_track?.[0]?.current_status ||
                          "";
                        const url =
                          sr?.tracking_data?.track_url ||
                          sr?.tracking_data?.shipment_track?.[0]?.tracking_url ||
                          data?.shiprocketTrackingUrl ||
                          "";
                        alert(
                          `AWB: ${data.shiprocketAwb}\n${track ? `Status: ${track}\n` : ""}${url ? `Track: ${url}` : ""}`.trim()
                        );
                      } catch {
                        alert("Tracking not available right now");
                      }
                    }}
                  >
                    AWB
                  </Button>
                )}
            </div>
          );
        case "deliveryPartner": {
          if (isOneDayOrder(data)) {
            const addr = parseDeliveryAddress(data);
            const dist =
              data?.distanceKm != null
                ? `${Number(data.distanceKm).toFixed(1)} km`
                : null;
            const charge =
              data?.deliveryCharge != null
                ? `₹${Number(data.deliveryCharge).toLocaleString()}`
                : null;
            const gps =
              addr?.latitude && addr?.longitude
                ? `${Number(addr.latitude).toFixed(4)}, ${Number(addr.longitude).toFixed(4)}`
                : null;
            const parts = [
              "1-Day",
              dist,
              charge,
              formatOneDayStatus(data?.oneDayStatus),
              "COD",
            ].filter(Boolean);

            return (
              <Tooltip
                content={
                  <div className="text-xs">
                    {gps ? <p>You: {gps}</p> : <p>GPS delivery</p>}
                    {data?.promisedDeliveryAt && (
                      <p>
                        Promised:{" "}
                        {formatAppDateTime(data.promisedDeliveryAt)}
                      </p>
                    )}
                  </div>
                }
              >
                <p className="m-0 text-[11px] leading-tight text-emerald-900 font-medium max-w-[200px] truncate">
                  {parts.join(" · ")}
                </p>
              </Tooltip>
            );
          }

          const partner = String(data?.deliveryPartner || "").toLowerCase();
          if (partner === "shiprocket") {
            return (
              <p className="m-0 text-[11px] leading-tight">
                <span className="font-semibold text-slate-800">Shiprocket</span>
                {data?.shiprocketAwb ? (
                  <span className="text-slate-500"> · {data.shiprocketAwb}</span>
                ) : (
                  <span className="text-slate-500"> · AWB pending</span>
                )}
              </p>
            );
          }
          return (
            <p className="m-0 text-[11px] text-slate-600">Standard · Store</p>
          );
        }
        case "deliverydate": {
          if (isOneDayOrder(data)) {
            const promised = data?.promisedDeliveryAt;
            if (promised) {
              const d = new Date(promised);
              if (!Number.isNaN(d.getTime())) {
                return (
                  <p className="m-0 text-[11px]">
                    {d.toLocaleDateString()}{" "}
                    <span className="text-emerald-700">Today</span>
                  </p>
                );
              }
            }
            return <p className="m-0 text-[11px] text-emerald-700">Same day</p>;
          }

          const v = data?.deliverydate || data?.cutomerDeliveryDate || "";
          const d = v ? new Date(v) : null;
          const isValid = d && !Number.isNaN(d.getTime());
          if (isValid) {
            return <p className="m-0 text-[11px]">{d.toLocaleDateString()}</p>;
          }
          if (String(data?.deliveryPartner || "").toLowerCase() === "shiprocket") {
            return (
              <p className="m-0 text-[11px] text-slate-500">
                {data?.shiprocketAwb ? "Track for ETA" : "—"}
              </p>
            );
          }
          return <p className="m-0 text-[11px]">—</p>;
        }
        case "status": {
          if (isOneDayOrder(data)) {
            const od = formatOneDayStatus(data?.oneDayStatus);
            return (
              <Chip
                size="sm"
                variant="flat"
                color={ONE_DAY_STATUS_COLOR[data?.oneDayStatus] || "success"}
                className="capitalize text-[10px] h-6"
              >
                {od}
              </Chip>
            );
          }
          return (
            <Chip size="sm" variant="flat" className="capitalize text-[10px] h-6">
              {data?.status || "—"}
            </Chip>
          );
        }
        default:
          return <p className="m-0 text-sm">{data?.[columnKey]}</p>;
      }
    },
    [dispatch, navigate, isTracking, trackAwb]
  );

  return (
    <Modal
      isOpen={isOPenOrderModal}
      onClose={() => {
        if (isOPenOrderModal) {
          dispatch(onUpdateOrderModal(false));
        }
      }}
      size="5xl"
      shadow="md"
      placement="center"
      backdrop="blur"
      scrollBehavior="inside"
      hideCloseButton
    >
      <ModalContent className="pb-3">
        <ModalCloseIcon
          onClick={() => dispatch(onUpdateOrderModal(false))}
          className="modalIconClose"
        />
        <ModalBody className="p-2 pt-2">
          <Table
            isHeaderSticky
            aria-label="Your orders"
            classNames={{
              base: "max-h-[420px] overflow-auto",
              table: "min-w-[720px]",
              th: "text-xs bg-slate-50",
              td: "py-2",
            }}
          >
            <TableHeader columns={columns}>
              {(column) => (
                <TableColumn
                  key={column.uid}
                  align={column.uid === "actions" ? "center" : "start"}
                >
                  {column.name}
                </TableColumn>
              )}
            </TableHeader>
            <TableBody
              items={orderList?.data || []}
              emptyContent="No orders yet"
            >
              {(item: any) => (
                <TableRow key={item?.id}>
                  {(columnKey) => (
                    <TableCell>{renderCell(item, String(columnKey))}</TableCell>
                  )}
                </TableRow>
              )}
            </TableBody>
          </Table>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default OrderCard;
