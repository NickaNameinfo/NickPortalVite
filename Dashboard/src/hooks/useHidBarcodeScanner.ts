import { useEffect, useRef } from "react";

type HidBarcodeScannerOptions = {
  enabled?: boolean;
  minLength?: number;
  maxIntervalMs?: number;
};

function stripScanFromActiveInput(code: string) {
  const el = document.activeElement;
  if (
    !(el instanceof HTMLInputElement) &&
    !(el instanceof HTMLTextAreaElement)
  ) {
    return;
  }

  const value = el.value ?? "";
  if (!value) return;

  let next = value;
  if (next.endsWith(code)) {
    next = next.slice(0, -code.length);
  } else {
    for (let i = code.length - 1; i >= 1; i -= 1) {
      const prefix = code.slice(0, i);
      if (next.endsWith(prefix)) {
        next = next.slice(0, -prefix.length);
        break;
      }
    }
  }

  if (next === value) return;

  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, next);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Captures HID / Bluetooth barcode scanners that emulate a keyboard.
 * They type the code very quickly and usually send Enter at the end.
 */
export function useHidBarcodeScanner(
  onScan: (barcode: string) => void,
  options: HidBarcodeScannerOptions = {}
) {
  const { enabled = true, minLength = 3, maxIntervalMs = 120 } = options;
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) return;

    let buffer = "";
    let lastKeyAt = 0;
    let startedAt = 0;
    let idleTimer: number | undefined;
    let lastEmitted = { code: "", at: 0 };

    const reset = () => {
      buffer = "";
      lastKeyAt = 0;
      startedAt = 0;
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = undefined;
    };

    const looksLikeScanner = (avgGap: number, lastGap: number) =>
      avgGap <= maxIntervalMs || (lastGap > 0 && lastGap <= maxIntervalMs);

    const emit = (code: string) => {
      const trimmed = code.trim();
      reset();
      if (trimmed.length < minLength) return;

      const now = performance.now();
      if (trimmed === lastEmitted.code && now - lastEmitted.at < 600) return;
      lastEmitted = { code: trimmed, at: now };

      stripScanFromActiveInput(trimmed);
      onScanRef.current(trimmed);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.isComposing) return;

      const now = performance.now();
      const gap = lastKeyAt ? now - lastKeyAt : 0;

      if (event.key === "Enter" || event.key === "Tab") {
        if (buffer.length >= minLength) {
          const duration = startedAt ? now - startedAt : Number.POSITIVE_INFINITY;
          const avgGap =
            buffer.length > 1 ? duration / (buffer.length - 1) : gap;
          if (looksLikeScanner(avgGap, gap)) {
            event.preventDefault();
            event.stopPropagation();
            emit(buffer);
            return;
          }
        }
        reset();
        return;
      }

      if (event.key === "Shift") return;
      if (event.key.length !== 1) {
        if (event.key === "Backspace" || event.key === "Escape") reset();
        return;
      }

      if (lastKeyAt && gap > maxIntervalMs) {
        buffer = "";
        startedAt = now;
      }
      if (!buffer) startedAt = now;
      buffer += event.key;
      lastKeyAt = now;

      if (buffer.length >= 2 && gap > 0 && gap <= maxIntervalMs) {
        event.preventDefault();
        event.stopPropagation();
      }

      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        if (buffer.length >= minLength) {
          const duration = lastKeyAt - startedAt;
          const avgGap =
            buffer.length > 1 ? duration / (buffer.length - 1) : duration;
          if (looksLikeScanner(avgGap, duration)) {
            emit(buffer);
            return;
          }
        }
        reset();
      }, maxIntervalMs + 50);
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      reset();
    };
  }, [enabled, minLength, maxIntervalMs]);
}
