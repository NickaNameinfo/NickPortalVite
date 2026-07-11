import * as React from "react";
import "../style.scss";
import {
  IconCall,
  IconMap,
  IconMapRound,
  IconMinus,
  IconNext,
  IconPrev,
  IconShare2,
  IconStar,
  Iconwhatsup,
} from "../Icons";
import { Button, Chip, Image, Tooltip } from "@nextui-org/react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { infoData } from "../../configData";
import {
  useGetStoresByIdQuery,
  useGetStoresProductByIDQuery,
  useGetStoresQuery,
  useGetOneDaySettingsQuery,
  useGetRentalSettingsQuery,
} from "../../views/pages/Store/Service.mjs";
import { toast } from "react-toastify";
import { useAppSelector } from "../Common/hooks";
import {
  haversineKm,
  resolveStoreCoordinates,
} from "../../utils/oneDayQuote.mjs";

function isOneDayDeliveryEnabled(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function isRentalEnabled(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

export const StoreHeaderCard = () => {
  const { id, storeId: storeIdParam } = useParams();
  const storeRouteId = id ?? storeIdParam;
  const storeIdNum = Number(storeRouteId);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const shoppingDeliveryMode = useAppSelector(
    (state) => state.globalConfig.shoppingDeliveryMode
  );
  const isOneDayShopping = shoppingDeliveryMode === "oneday";
  const { data, error, refetch } = useGetStoresByIdQuery(storeIdNum, { skip: !storeRouteId });
  const enabledOnStore = isOneDayDeliveryEnabled(data?.data?.oneDayDeliveryEnabled);
  const { data: oneDaySettings } = useGetOneDaySettingsQuery(storeIdNum, {
    skip: !storeRouteId || enabledOnStore,
  });
  const showOneDayDelivery =
    enabledOnStore ||
    isOneDayDeliveryEnabled(oneDaySettings?.data?.oneDayDeliveryEnabled);
  const enabledRentalOnStore = isRentalEnabled(data?.data?.rentalEnabled);
  const { data: rentalSettings } = useGetRentalSettingsQuery(storeIdNum, {
    skip: !storeRouteId || enabledRentalOnStore,
  });
  const showRentalStore =
    enabledRentalOnStore || isRentalEnabled(rentalSettings?.data?.rentalEnabled);

  const storeCoords = React.useMemo(
    () => resolveStoreCoordinates(data, oneDaySettings?.data),
    [data, oneDaySettings?.data]
  );

  const customerDistanceKm = React.useMemo(() => {
    const lat = localStorage.getItem("latitude");
    const lng = localStorage.getItem("longitude");
    if (!lat || !lng || !storeCoords) return null;
    return (
      Math.round(
        haversineKm(
          storeCoords.lat,
          storeCoords.lng,
          Number(lat),
          Number(lng)
        ) * 100
      ) / 100
    );
  }, [storeCoords, isOneDayShopping, searchParams.get("delivery")]);

  const goOneDayStore = () => {
    navigate(`/Store/StoreDetails/${storeRouteId}?delivery=oneday`);
  };

  const goRentalStore = () => {
    navigate(`/Store/${storeRouteId}/Rental`);
  };

  const storeList = useAppSelector((state) => state.globalConfig.storeList);
  const notify = (value) => toast(value);
  const handleShare = () => {
    const url = window.location.href; // Get the current URL
    navigator.clipboard
      .writeText(url)
      .then(() => {
        notify("URL copied to clipboard!");
      })
      .catch((err) => {
        console.error("Failed to copy the URL: ", err);
      });
  };

  return (
    <div className="mt-2 StorecardHeader mb-2 rounded-2xl overflow-hidden">
    <div className="grid md:grid-cols-2 gap-2 p-2">
    {/* Left Section */}
    <div className="flex items-center min-w-0">
      <div className="ps-1 items-center flex justify-start shrink-0">
        <Image
          isZoomed
          alt="Here no Image"
          className="w-full object-contain max-h-[85px] max-w-[85px] p-1 rounded-xl"
          src={`${data?.data?.storeImage}`}
        />
      </div>
      <div className="px-3 min-w-0 flex-1">
        <div className="maincolor text-base font-bold truncate">
          {data?.data?.storename}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
          <div className="flex items-center">
            <IconStar fill="#FF9900" />
            <span className="textColortimingColor text-sm ms-1">4.2</span>
          </div>
          <span className="textColortimingColor text-xs sm:text-sm">
            Open: {data?.data?.openTime} AM – {data?.data?.closeTime} PM
          </span>
          <span className="textColortimingColor text-xs sm:text-sm">
            Products: {data?.data?.totalProducts || 0}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-2">
          {showOneDayDelivery && (
            <Chip
              size="sm"
              color="success"
              variant={
                isOneDayShopping || searchParams.get("delivery") === "oneday"
                  ? "solid"
                  : "flat"
              }
              className="cursor-pointer font-semibold"
              onClick={goOneDayStore}
            >
              1-Day Delivery
            </Chip>
          )}
          {showRentalStore && (
            <Chip
              size="sm"
              color="secondary"
              variant="flat"
              className="cursor-pointer font-semibold"
              onClick={goRentalStore}
            >
              Rent items
            </Chip>
          )}
          {showOneDayDelivery && customerDistanceKm != null && (
            <Chip size="sm" variant="bordered" color="success" className="text-emerald-800">
              {customerDistanceKm.toFixed(1)} km away
            </Chip>
          )}
          {storeCoords?.locationUrl && (
            <Tooltip content="View shop on Google Maps">
              <Chip
                as="a"
                href={storeCoords.locationUrl}
                target="_blank"
                size="sm"
                variant="flat"
                className="cursor-pointer text-default-600"
              >
                Shop on map
              </Chip>
            </Tooltip>
          )}
        </div>
      </div>
    </div>
  
    {/* Right Section */}
    <div className="xl:order-2 2xl:order-3 3xl:order-3 md:flex w-full items-center justify-between px-2 md:pb-2 xm:pb-2 mm:pb-2 ml:pb-2 sm:pb-2 lg:pb-2">
      <div className="w-full pe-2 md:w-8/12 flex items-center justify-between">
        {/* WhatsApp Button */}
        <div className="flex items-center justify-around my-2">
          <Link
            to={`https://api.whatsapp.com/send?phone=+91${data?.data?.phone}&&text=Hello`}
            target="_blank"
          >
            <Button
              radius="full"
              variant="shadow"
              isIconOnly
              aria-label="Like"
              className="Iconwhatsup md:w-10"
            >
              <Iconwhatsup
                fill="#FFFFFF"
                width="20"
                height="22"
                className="cursor-pointer"
              />
            </Button>
          </Link>
        </div>
  
        {/* Call Button */}
        <div className="flex items-center justify-around">
          <a href={`tel:+91${data?.data?.phone}`}>
            <Button
              radius="full"
              variant="shadow"
              isIconOnly
              aria-label="Like"
              className="IconCall md:w-10"
              size="md"
            >
              <IconCall
                fill="#FFFFFF"
                width="20"
                height="22"
                className="cursor-pointer"
              />
            </Button>
          </a>
        </div>
  
        {/* Location Button */}
        <div className="flex items-center justify-around">
          <a href={data?.data?.location || storeCoords?.locationUrl || "#"} target="_blank" rel="noreferrer">
            <Button
              radius="full"
              variant="shadow"
              isIconOnly
              aria-label="Like"
              className="Iconlocation md:w-10"
              size="md"
            >
              <IconMap
                fill="#FFFFFF"
                width="20"
                height="22"
                className="cursor-pointer"
              />
            </Button>
          </a>
        </div>
  
        {/* Website Button */}
        <div className="flex items-center justify-around">
          <Link to={data?.data?.website} target="_blank">
            <Button
              radius="full"
              variant="shadow"
              isIconOnly
              aria-label="Like"
              size="md"
              className="Iconweb md:w-10"
            >
              <IconMapRound
                fill="#FFFFFF"
                width="20"
                height="22"
                className="cursor-pointer"
              />
            </Button>
          </Link>
        </div>
  
        {/* Share Button */}
        <div className="flex items-center justify-around">
          <Button
            onClick={() => handleShare()}
            radius="full"
            variant="shadow"
            isIconOnly
            aria-label="Like"
            className="IconShare md:w-10"
            size="md"
          >
            <IconShare2
              fill="#FFFFFF"
              width="20"
              height="22"
              className="cursor-pointer"
            />
          </Button>
        </div>
      </div>
  
      {/* Navigation Buttons */}
      <div className="md:w-4/12 items-center justify-between flex">
        <div className="p-1 w-full items-center justify-between Boxshadow rounded-xl in-h-[45px] flex">
          <Button
            onClick={() => navigate(`/`)}
            radius="full"
            isIconOnly
            aria-label="Like"
            className="bgnone"
          >
            <IconMinus
              fill="#6942CB"
              width="18px"
              height="18px"
              className="cursor-pointer ml:h-[16px] ml:w-[18px] xm:h-[12px] xm:w-[16px]"
            />
          </Button>
  
          <Button
            onClick={() =>
              storeList.findIndex((store) => store.id === data?.data?.id) !== 0 &&
              storeList?.[
                Number(
                  storeList?.findIndex((store) => store.id === data?.data?.id)
                ) - 1
              ]?.status
                ? navigate(
                    `/Store/StoreDetails/${
                      storeList?.[
                        Number(
                          storeList?.findIndex(
                            (store) => store.id === data?.data?.id
                          )
                        ) - 1
                      ]?.id
                    }`
                  )
                : navigate(`/`)
            }
            radius="full"
            isIconOnly
            aria-label="Like"
            size="md"
            className={`bgnone ml:min-w-unit-8 ml:w-unit-8 ml:h-unit-8 mm:min-w-unit-8 mm:w-unit-8 mm:h-unit-8 xm:min-w-unit-6 xm:w-unit-6 xm:h-unit-6 ${
              !data ? "cursor-not-allowed" : "cursor-pointer"
            }`}
          >
            <IconPrev
              fill="#636060"
              width="18px"
              height="18px"
              className="ml:h-[16px] ml:w-[18px] xm:h-[12px] xm:w-[16px]"
            />
          </Button>
  
          <Button
            onClick={() =>
              storeList?.[storeList?.length - 1]?.id !== data?.data?.id &&
              storeList?.[
                Number(
                  storeList?.findIndex((store) => store.id === data?.data?.id)
                ) + 1
              ]?.status
                ? navigate(
                    `/Store/StoreDetails/${
                      storeList?.[
                        Number(
                          storeList?.findIndex(
                            (store) => store.id === data?.data?.id
                          )
                        ) + 1
                      ]?.id
                    }`
                  )
                : navigate(`/`)
            }
            disabled={
              storeList?.[storeList?.length - 1]?.id !== data?.data?.id
                ? false
                : true
            }
            radius="full"
            isIconOnly
            aria-label="Like"
            size="md"
            className={`bgnone flex mm:justify-start ml:justify-center ml:min-w-unit-8 ml:w-unit-8 ml:h-unit-8 mm:min-w-unit-8 mm:w-unit-8 mm:h-unit-8 xm:min-w-unit-6 xm:w-unit-6 xm:h-unit-6 ${
              storeList?.[storeList?.length - 1]?.id !== data?.data?.id
                ? "cursor-pointer"
                : "cursor-not-allowed"
            }`}
          >
            <IconNext
              fill="#4C86F9"
              width="18px"
              height="18px"
              className="ml:h-[16px] ml:w-[16px] xm:h-[12px] xm:w-[16px]"
            />
          </Button>
        </div>
      </div>
    </div>
    </div>
  </div>
  );
};
export default StoreHeaderCard;
