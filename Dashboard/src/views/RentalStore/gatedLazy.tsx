import React from "react";
import { rentalStoreGate } from "./rentalStoreGate";

export function gatedLazy(
  factory: () => Promise<{ default: React.ComponentType<object> }>
) {
  return React.lazy(() =>
    factory().then((mod) => ({ default: rentalStoreGate(mod.default) }))
  );
}
