import React from "react";
import { Button, Input, Tooltip } from "@nextui-org/react";
import { toast } from "react-toastify";
import { IconLocation } from "../Icons";
import {
  useGetOneDaySettingsQuery,
  useQuoteOneDayDeliveryMutation,
} from "../../views/pages/Store/Service.mjs";
import {
  computeClientOneDayQuote,
  getEffectiveMaxRadiusKm,
  shouldPreferClientQuote,
  haversineKm,
  resolveStoreCoordinates,
  normalizeStoreRow,
  parseCustomerLocationInput,
} from "../../utils/oneDayQuote.mjs";

type Props = {
  storeId: number;
  storeData?: any;
};

export function OneDayStoreLocationBar({ storeId, storeData }: Props) {
  const storeRow = React.useMemo(
    () => normalizeStoreRow(storeData),
    [storeData]
  );

  const { data: oneDaySettingsRes } = useGetOneDaySettingsQuery(storeId, {
    skip: !storeId,
  });
  const [quoteOneDayDelivery, { isLoading: isQuoting }] =
    useQuoteOneDayDeliveryMutation();

  const [customerLat, setCustomerLat] = React.useState("");
  const [customerLng, setCustomerLng] = React.useState("");
  const [locationInput, setLocationInput] = React.useState("");
  const [isFetchingGps, setIsFetchingGps] = React.useState(false);
  const [quote, setQuote] = React.useState<any>(null);

  const oneDaySettings = oneDaySettingsRes?.data;
  const storeCoords = React.useMemo(
    () => resolveStoreCoordinates(storeRow, oneDaySettings),
    [storeRow, oneDaySettings]
  );

  const hasCustomerLocation = Boolean(customerLat && customerLng);
  const hasStoreLocation = storeCoords != null;

  const distanceKm = React.useMemo(() => {
    if (quote?.distanceKm != null) return Number(quote.distanceKm);
    if (!hasCustomerLocation || !hasStoreLocation) return null;
    return (
      Math.round(
        haversineKm(
          storeCoords!.lat,
          storeCoords!.lng,
          Number(customerLat),
          Number(customerLng)
        ) * 100
      ) / 100
    );
  }, [quote?.distanceKm, hasCustomerLocation, hasStoreLocation, storeCoords, customerLat, customerLng]);

  const maxRadiusKm = oneDaySettings
    ? getEffectiveMaxRadiusKm(oneDaySettings)
    : quote?.maxDeliveryRadiusKm ?? null;

  const applyCoords = React.useCallback((lat: string, lng: string) => {
    localStorage.setItem("latitude", lat);
    localStorage.setItem("longitude", lng);
    setCustomerLat(lat);
    setCustomerLng(lng);
    setLocationInput(`${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`);
  }, []);

  const captureGps = React.useCallback(() => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported on this device.");
      return;
    }
    setIsFetchingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyCoords(String(pos.coords.latitude), String(pos.coords.longitude));
        setIsFetchingGps(false);
        toast.success("Location captured");
      },
      (err) => {
        setIsFetchingGps(false);
        toast.error(err?.message || "Could not get your location");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }, [applyCoords]);

  const applyFromInput = React.useCallback(() => {
    const parsed = parseCustomerLocationInput(locationInput);
    if (!parsed) {
      toast.error("Paste Google Maps link or lat, lng");
      return;
    }
    applyCoords(String(parsed.lat), String(parsed.lng));
    toast.success("Location updated");
  }, [locationInput, applyCoords]);

  React.useEffect(() => {
    const lat = localStorage.getItem("latitude");
    const lng = localStorage.getItem("longitude");
    if (lat && lng && !customerLat && !customerLng) {
      applyCoords(lat, lng);
    }
  }, [applyCoords, customerLat, customerLng]);

  const runQuote = React.useCallback(async () => {
    if (!storeId || !customerLat || !customerLng) return;
    const settingsData = oneDaySettings;
    const cLat = Number(customerLat);
    const cLng = Number(customerLng);
    const clientQuote = settingsData
      ? computeClientOneDayQuote(settingsData, cLat, cLng, storeRow)
      : null;
    const effectiveMaxRadius = settingsData
      ? getEffectiveMaxRadiusKm(settingsData)
      : undefined;

    let apiQuote: any = null;
    try {
      const res: any = await quoteOneDayDelivery({
        storeId,
        customerLat: cLat,
        customerLng: cLng,
        ...(effectiveMaxRadius != null
          ? { maxDeliveryRadiusKm: effectiveMaxRadius }
          : {}),
      }).unwrap();
      apiQuote = res?.data ?? res;
    } catch {
      apiQuote = null;
    }

    if (shouldPreferClientQuote(apiQuote, clientQuote)) {
      setQuote(clientQuote);
    } else if (apiQuote) {
      setQuote(apiQuote);
    } else if (clientQuote) {
      setQuote(clientQuote);
    } else {
      setQuote(null);
    }
  }, [
    storeId,
    customerLat,
    customerLng,
    oneDaySettings,
    storeRow,
    quoteOneDayDelivery,
  ]);

  React.useEffect(() => {
    if (hasCustomerLocation) runQuote();
    else setQuote(null);
  }, [hasCustomerLocation, customerLat, customerLng, runQuote]);

  const statusText = React.useMemo(() => {
    if (isQuoting) return "Checking…";
    if (!quote) return null;
    if (quote.serviceable === false) {
      return quote.reason || "Out of range";
    }
    return `Today · ₹${Number(quote.deliveryCharge || 0).toLocaleString()} · COD`;
  }, [isQuoting, quote]);

  const locationTooltip = [
    hasCustomerLocation
      ? `You: ${Number(customerLat).toFixed(5)}, ${Number(customerLng).toFixed(5)}`
      : "Your location not set",
    hasStoreLocation
      ? `Shop: ${storeCoords!.lat.toFixed(5)}, ${storeCoords!.lng.toFixed(5)}`
      : "Shop location missing",
    storeCoords?.locationUrl ? "Shop has Google Maps link" : "",
  ]
    .filter(Boolean)
    .join("\n");

  if (!storeId) return null;

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-2 py-1.5 sm:px-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 min-h-[36px]">
        <span className="text-xs font-bold text-emerald-900 whitespace-nowrap shrink-0">
          1-Day
        </span>

        <Tooltip content="Use GPS" showArrow>
          <Button
            isIconOnly
            size="sm"
            color="success"
            variant="flat"
            className="min-w-8 w-8 h-8 shrink-0"
            isLoading={isFetchingGps}
            onPress={captureGps}
            aria-label="Use GPS"
          >
            <IconLocation fill="#16a34a" width={16} height={16} />
          </Button>
        </Tooltip>

        <Input
          size="sm"
          aria-label="Google Maps link or coordinates"
          placeholder="Google Maps link or lat, lng"
          value={locationInput}
          onValueChange={setLocationInput}
          onKeyDown={(e) => {
            if (e.key === "Enter") applyFromInput();
          }}
          classNames={{
            base: "flex-1 min-w-[120px]",
            input: "text-[11px]",
            inputWrapper: "h-8 min-h-8 bg-white border border-emerald-100 shadow-none",
          }}
        />

        <Button
          size="sm"
          color="success"
          variant="flat"
          className="h-8 min-w-0 px-2.5 text-xs font-semibold shrink-0"
          onPress={applyFromInput}
        >
          Apply
        </Button>

        <span className="hidden sm:inline text-emerald-300">|</span>

        <Tooltip content={locationTooltip} showArrow>
          <span className="text-[11px] text-emerald-800 whitespace-nowrap shrink-0 cursor-default">
            {distanceKm != null ? (
              <>
                <strong>{distanceKm.toFixed(1)} km</strong>
                {maxRadiusKm != null && (
                  <span className="text-emerald-600"> / {maxRadiusKm} km</span>
                )}
              </>
            ) : (
              <span className="text-emerald-600">Set location</span>
            )}
          </span>
        </Tooltip>

        {statusText && (
          <>
            <span className="hidden sm:inline text-emerald-300">|</span>
            <span
              className={`text-[11px] font-medium whitespace-nowrap truncate max-w-[200px] sm:max-w-none ${
                quote?.serviceable === false ? "text-red-600" : "text-emerald-800"
              }`}
              title={statusText}
            >
              {statusText}
            </span>
          </>
        )}

        {storeCoords?.locationUrl && (
          <a
            href={storeCoords.locationUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[10px] text-emerald-700 underline whitespace-nowrap shrink-0 ml-auto hidden md:inline"
          >
            Shop map
          </a>
        )}
      </div>
    </div>
  );
}

export default OneDayStoreLocationBar;
