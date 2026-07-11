import React from "react";
import { oneDayStoreGate } from "./oneDayStoreGate";

export function gatedLazy(
  factory: () => Promise<{ default: React.ComponentType<object> }>
) {
  return React.lazy(() =>
    factory().then((mod) => ({ default: oneDayStoreGate(mod.default) }))
  );
}
