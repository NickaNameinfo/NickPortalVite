import React from "react";
import { Checkbox, CheckboxGroup, Input } from "@nextui-org/react";
import { RENTAL_DOCUMENT_OPTIONS, type RentalDocumentKey } from "./rentalDocuments";

type Props = {
  value: RentalDocumentKey[];
  onChange: (next: RentalDocumentKey[]) => void;
  otherDocumentLabel?: string;
  onOtherDocumentLabelChange?: (value: string) => void;
};

export function RentalRequiredDocumentsPicker({
  value,
  onChange,
  otherDocumentLabel = "",
  onOtherDocumentLabelChange,
}: Props) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
      <div>
        <p className="text-sm font-semibold text-slate-900 m-0">Required customer documents</p>
        <p className="text-xs text-slate-600 m-0 mt-1">
          Choose what the customer must upload when booking this rental item.
        </p>
      </div>
      <CheckboxGroup
        value={value}
        onValueChange={(keys) => onChange(keys as RentalDocumentKey[])}
        classNames={{ wrapper: "gap-2" }}
      >
        {RENTAL_DOCUMENT_OPTIONS.map((opt) => (
          <Checkbox key={opt.key} value={opt.key} size="sm">
            {opt.label}
          </Checkbox>
        ))}
      </CheckboxGroup>
      {value.includes("other") && (
        <Input
          size="sm"
          label="Other document name"
          labelPlacement="outside"
          placeholder="e.g. GST certificate, rental agreement"
          value={otherDocumentLabel}
          onValueChange={(v) => onOtherDocumentLabelChange?.(v)}
        />
      )}
    </div>
  );
}
