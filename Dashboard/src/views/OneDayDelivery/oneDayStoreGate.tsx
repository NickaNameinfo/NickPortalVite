import React from "react";
import { Navigate } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";

export function oneDayStoreGate<P extends object>(Component: React.ComponentType<P>) {
  const Gated = (props: P) => {
    const role = getCookie("role");
    if (role === "0") {
      return <Navigate to="/OneDay/AdminReports/orders" replace />;
    }
    return <Component {...props} />;
  };
  return Gated;
}
