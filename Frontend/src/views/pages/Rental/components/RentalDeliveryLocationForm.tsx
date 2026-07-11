import React from "react";
import { Button, Input, Radio, RadioGroup, Textarea, Tooltip } from "@nextui-org/react";
import { toast } from "react-toastify";
import { IconLocation } from "../../../../Components/Icons";
import {
  buildRentalDeliveryAddress,
  parseCustomerLocationInput,
  validateRentalDeliveryLocation,
} from "../../../../utils/rentalLocation.mjs";

export type RentalLocationMode = "address" | "maps" | "gps";

export type RentalDeliveryLocationValue = {
  locationMode: RentalLocationMode;
  addressLine: string;
  city: string;
  pincode: string;
  landmark: string;
  latitude: string;
  longitude: string;
  locationUrl: string;
};

type Props = {
  value: RentalDeliveryLocationValue;
  onChange: (next: RentalDeliveryLocationValue) => void;
  inputClassNames?: Record<string, string | string[]>;
};

const emptyValue: RentalDeliveryLocationValue = {
  locationMode: "address",
  addressLine: "",
  city: "",
  pincode: "",
  landmark: "",
  latitude: "",
  longitude: "",
  locationUrl: "",
};

export function createEmptyRentalDeliveryLocation(): RentalDeliveryLocationValue {
  return { ...emptyValue };
}

export function rentalDeliveryLocationPayload(
  value: RentalDeliveryLocationValue,
  bookerName: string,
  bookerPhone: string
) {
  return buildRentalDeliveryAddress({
    bookerName,
    bookerPhone,
    locationMode: value.locationMode,
    addressLine: value.addressLine,
    city: value.city,
    pincode: value.pincode,
    landmark: value.landmark,
    latitude: value.latitude,
    longitude: value.longitude,
    locationUrl: value.locationUrl,
  });
}

export function validateRentalDeliveryLocationValue(value: RentalDeliveryLocationValue) {
  return validateRentalDeliveryLocation(rentalDeliveryLocationPayload(value, "", ""));
}

export function RentalDeliveryLocationForm({ value, onChange, inputClassNames }: Props) {
  const [mapsInput, setMapsInput] = React.useState("");
  const [fetchingGps, setFetchingGps] = React.useState(false);

  const patch = (partial: Partial<RentalDeliveryLocationValue>) => {
    onChange({ ...value, ...partial });
  };

  const captureCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported on this device.");
      return;
    }
    setFetchingGps(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = String(position.coords.latitude);
        const lng = String(position.coords.longitude);
        patch({
          locationMode: "gps",
          latitude: lat,
          longitude: lng,
          locationUrl: `https://www.google.com/maps?q=${lat},${lng}`,
        });
        setMapsInput(`${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`);
        setFetchingGps(false);
        toast.success("Current location captured");
      },
      (err) => {
        setFetchingGps(false);
        toast.error(err?.message || "Could not get your current location");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  };

  const applyMapsInput = () => {
    const parsed = parseCustomerLocationInput(mapsInput);
    if (!parsed) {
      toast.error("Paste a Google Maps link or coordinates like 13.08, 80.21");
      return;
    }
    patch({
      locationMode: "maps",
      latitude: String(parsed.lat),
      longitude: String(parsed.lng),
      locationUrl: `https://www.google.com/maps?q=${parsed.lat},${parsed.lng}`,
    });
    setMapsInput(`${parsed.lat}, ${parsed.lng}`);
    toast.success("Location updated from Google Maps");
  };

  const hasGps = Boolean(value.latitude && value.longitude);

  return (
    <div className="space-y-3">
      <div>
        <p className="font-semibold TextMaincolor m-0">Delivery / pickup location</p>
        <p className="text-sm text-slate-600 m-0 mt-1">
          Where should the store deliver or pick up the item? Share your address or location.
        </p>
      </div>

      <RadioGroup
        size="sm"
        value={value.locationMode}
        onValueChange={(mode) => patch({ locationMode: mode as RentalLocationMode })}
      >
        <Radio value="address">Enter address</Radio>
        <Radio value="maps">Paste Google Maps link</Radio>
        <Radio value="gps">Use current location</Radio>
      </RadioGroup>

      {value.locationMode === "address" && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <Textarea
            label="Street / house / area"
            labelPlacement="outside"
            minRows={2}
            value={value.addressLine}
            onValueChange={(v) => patch({ addressLine: v })}
            variant="bordered"
            classNames={inputClassNames}
            placeholder="Flat, street, area"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="City"
              labelPlacement="outside"
              value={value.city}
              onChange={(e) => patch({ city: e.target.value })}
              variant="bordered"
              classNames={inputClassNames}
            />
            <Input
              label="Pincode"
              labelPlacement="outside"
              value={value.pincode}
              onChange={(e) => patch({ pincode: e.target.value })}
              variant="bordered"
              classNames={inputClassNames}
            />
          </div>
          <Input
            label="Landmark (optional)"
            labelPlacement="outside"
            value={value.landmark}
            onChange={(e) => patch({ landmark: e.target.value })}
            variant="bordered"
            classNames={inputClassNames}
            placeholder="Near temple, opposite park, etc."
          />
        </div>
      )}

      {value.locationMode === "maps" && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2">
          <div className="flex items-start gap-2">
            <Input
              className="flex-1"
              label="Google Maps link or coordinates"
              labelPlacement="outside"
              value={mapsInput}
              onChange={(e) => setMapsInput(e.target.value)}
              variant="bordered"
              classNames={inputClassNames}
              placeholder="https://maps.google.com/... or 13.08, 80.21"
            />
            <Button
              size="sm"
              color="secondary"
              variant="flat"
              className="mt-6 shrink-0"
              onPress={applyMapsInput}
            >
              Apply
            </Button>
          </div>
          {hasGps && (
            <p className="text-xs text-emerald-700 m-0">
              Location set: {Number(value.latitude).toFixed(5)}, {Number(value.longitude).toFixed(5)}
            </p>
          )}
        </div>
      )}

      {value.locationMode === "gps" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
          <div className="flex items-center gap-2">
            <Tooltip content="Use my current location" showArrow>
              <Button
                isIconOnly
                size="sm"
                color="success"
                variant="flat"
                aria-label="Use current location"
                isLoading={fetchingGps}
                onPress={captureCurrentLocation}
              >
                <IconLocation fill="#16a34a" width={20} height={20} />
              </Button>
            </Tooltip>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-emerald-900 m-0">Current GPS location</p>
              {hasGps ? (
                <p className="text-xs text-emerald-800 m-0 mt-0.5">
                  {Number(value.latitude).toFixed(5)}, {Number(value.longitude).toFixed(5)}
                </p>
              ) : (
                <p className="text-xs text-emerald-800 m-0 mt-0.5">
                  Tap the location button to share where you are.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
