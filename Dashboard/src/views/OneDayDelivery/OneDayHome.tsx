import { Navigate } from "react-router-dom";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import OneDayOverview from "./Overview";

const OneDayHome = () => {
  const role = getCookie("role");
  if (role === "0") {
    return <Navigate to="/OneDay/AdminReports/orders" replace />;
  }
  return <OneDayOverview />;
};

export default OneDayHome;
