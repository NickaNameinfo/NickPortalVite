import React from "react";
import { Navigate } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";

export function rentalStoreGate<P extends object>(Component: React.ComponentType<P>) {
  const Gated = (props: P) => {
    const role = getCookie("role");
    if (role === "0") {
      return <Navigate to="/Stores/List" replace />;
    }
    return <Component {...props} />;
  };
  return Gated;
}
