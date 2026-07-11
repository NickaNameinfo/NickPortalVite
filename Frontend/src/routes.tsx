import React from "react";
const StoreView = React.lazy(() => import("../src/views/pages/Store/index"));
const StoreDetails = React.lazy(
  () => import("../src/views/pages/Store/StoreDetails/index")
);
const ProductView = React.lazy(
  () => import("../src/views/pages/Product/index")
);
const VendoreView = React.lazy(() => import("../src/views/pages/Vendor/index"));
const MapView = React.lazy(() => import("../src/views/pages/MapView/index"));
const PrivacyPolicy = React.lazy(() => import("../src/views/pages/privacyPolicy/index"));
const TermsAndCondition = React.lazy(() => import("../src/views/pages/termsAndCondition/index"));
const CancellationAndRefund = React.lazy(() => import("../src/views/pages/cancellationAndRefund/index"));
const ShippingPolicy = React.lazy(() => import("../src/views/pages/shippinPolicy/index"));
const Contactus = React.lazy(() => import("../src/views/pages/contactus/index"));
const Aboutus = React.lazy(() => import("../src/views/pages/aboutus/index"));
const OneDayCatalog = React.lazy(() => import("../src/views/pages/OneDay/OneDayCatalog"));
const OneDayCheckout = React.lazy(() => import("../src/views/pages/OneDay/OneDayCheckout"));
const OrdersPage = React.lazy(() => import("../src/views/pages/Orders/OrdersPage"));
const OneDayOrderTrack = React.lazy(() => import("../src/views/pages/OneDay/OneDayOrderTrack"));
const RentalCatalog = React.lazy(() => import("../src/views/pages/Rental/RentalCatalog"));
const RentalBook = React.lazy(() => import("../src/views/pages/Rental/RentalBook"));
const MyRentals = React.lazy(() => import("../src/views/pages/Rental/MyRentals"));
const RentalTrack = React.lazy(() => import("../src/views/pages/Rental/RentalTrack"));

const routes = [
  { path: "/", name: "Dashboard", element: StoreView },
  { path: "/ProductView", name: "ProductView", element: ProductView },
  {
    path: "/Store/StoreDetails/:id",
    name: "StoreDetails",
    element: StoreDetails,
  },
  { path: "/VendorView", name: "vendorView", element: VendoreView },
  { path: "/MapView", name: "MapView", element: MapView },
  { path: "/ServiceStore", name: "ServiceStore", element: StoreView },
  { path: "/OndaysStore", name: "OndaysStore", element: StoreView },
  { path: "/RentalStores", name: "RentalStores", element: StoreView },
  { path: "/PrivacyPolicy", name: "PrivacyPolicy", element: PrivacyPolicy },
  { path: "/TermsAndCondition", name: "MapView", element: TermsAndCondition },
  { path: "/CancellationAndRefund", name: "MapView", element: CancellationAndRefund },
  { path: "/ShippingPolicy", name: "ShippingPolicy", element: ShippingPolicy },
  { path: "/Contactus", name: "MapView", element: Contactus },
  { path: "/Aboutus", name: "MapView", element: Aboutus },
  { path: "/OneDay/:id", name: "OneDayCatalog", element: OneDayCatalog },
  { path: "/OneDay/Checkout/:storeId/:productId", name: "OneDayCheckout", element: OneDayCheckout },
  { path: "/Orders", name: "Orders", element: OrdersPage },
  { path: "/Orders/:orderId/track", name: "OneDayOrderTrack", element: OneDayOrderTrack },
  { path: "/OneDay/Track/:storeId?", name: "OneDayTrack", element: OrdersPage },
  { path: "/Store/:id/Rental", name: "RentalCatalog", element: RentalCatalog },
  { path: "/Rental/Book/:storeId/:source/:itemId", name: "RentalBook", element: RentalBook },
  { path: "/Rentals", name: "MyRentals", element: MyRentals },
  { path: "/Rentals/:orderId", name: "RentalTrack", element: RentalTrack },
];

export default routes;
