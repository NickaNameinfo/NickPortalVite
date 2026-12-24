import { IconHome } from "./Components/Icons";
import { getCookie } from "../src/JsFiles/CommonFunction.mjs";
// Assuming getCookie is imported correctly
const tempRole = getCookie("role");
export const _nav = [
  ...(tempRole === "0"
    ? [
      {
        menuType: "single",
        name: "Vendors",
        key: "Vendors",
        link: "/Vendors/Products",
        icons: <IconHome />,
      },
    ]
    : []),
  ...(tempRole === "2" || tempRole === "1" || tempRole === "0"
    ? [
      {
        menuType: tempRole === "2" ? "single" : "multiple",
        name: tempRole === "2" ? "Profile" : "Vendor",
        key: "Vendor",
        link: tempRole === "2" ? "/Vendors/Add" : "/",
        icons: <IconHome />,
        menuItems: [
          ...(tempRole === "2"
            ? [
              {
                menuType: "single",
                name: "Add",
                key: "Add",
                link: "/Vendors/Add",
                icons: <IconHome />,
              },
            ]
            : []),
          {
            menuType: "single",
            name: "List",
            key: "List",
            link: "/Vendors/List",
            icons: <IconHome />,
          },
        ],
      },
    ]
    : []),
  ...(tempRole === "2" || tempRole === "3" || tempRole === "1" || tempRole === "0"
    ? [
      {
        menuType: tempRole === "3" ? "single" : "multiple",
        name: tempRole === "3" ? "Profile" : "Stores",
        key: "Stores",
        link: "/Stores/Add",
        icons: <IconHome />,
        menuItems: [
          ...(tempRole === "3"
            ? [
              {
                menuType: "single",
                name: "Add",
                key: "Add",
                link: "/Stores/Add",
                icons: <IconHome />,
              },
            ]
            : []),
          ...(tempRole === "0" || tempRole === "2"
            ? [
              {
                menuType: "single",
                name: "List",
                key: "List",
                link: "/Stores/List",
                icons: <IconHome />,
              },
              {
                menuType: "single",
                name: "Trash",
                key: "Trash",
                link: "/Stores/Trash",
                icons: <IconHome />,
              },
            ]
            : []),
        ],
      },
    ]
    : []),
  {
    menuType: "multiple",
    name: "Categories",
    key: "Categories",
    link: "/",
    icons: <IconHome />,
    menuItems: [
      {
        menuType: "single",
        name: "Add",
        key: "Add",
        link: "/CategoriesAdd",
        icons: <IconHome />,
      },
    ],
  },
  {
    menuType: "multiple",
    name: "Products",
    key: "Products",
    link: "/",
    icons: <IconHome />,
    menuItems: [
      // ...(tempRole !== "0"
      //   ? [
      //       {
      //         menuType: "single",
      //         name: "Add",
      //         key: "Add",
      //         link: "/AddProducts",
      //         icons: <IconHome />,
      //       },
      //     ]
      //   : []),
      ...(tempRole === "2"
        ? [
          {
            menuType: "single",
            name: "Stock",
            key: "Stock",
            link: "/AddStock",
            icons: <IconHome />,
          },
        ]
        : []),
      {
        menuType: "single",
        name: "List",
        key: "List",
        link: "/ProductsList",
        icons: <IconHome />,
      },
    ],
  },
  ...(tempRole === "0"
    ? [
      {
        menuType: "single",
        name: "Customer",
        key: "Customer",
        link: "/Customers",
        icons: <IconHome />,
      },
    ]
    : []),
  ...(tempRole !== "3"
    ? [
      {
        menuType: "single",
        name: "Subscriptions",
        key: "Subscriptions",
        link: "/Subscriptions",
        icons: <IconHome />,
      },
    ]
    : []),

  {
    menuType: "multiple",
    name: "Orders",
    key: "Orders",
    link: "/",
    icons: <IconHome />,
    menuItems: [
      // ...(tempRole !== "3"
      //   ? [
      //       {
      //         menuType: "single",
      //         name: "Stores",
      //         key: "Stores",
      //         link: "/",
      //         icons: <IconHome />,
      //       },
      //     ]
      //   : []),
      {
        menuType: "single",
        name: "Orders",
        key: "Orders",
        link: "/CustomersOrderList",
        icons: <IconHome />,
      },
      {
        menuType: "single",
        name: "Customized Orders",
        key: "Customizedorders",
        link: "/CustomizeOrderList",
        icons: <IconHome />,
      },
    ],
  },
  {
    menuType: "multiple",
    name: "Inventory",
    key: "Inventory",
    link: "/",
    icons: <IconHome />,
    menuItems: [
      {
        menuType: "single",
        name: "Client Add",
        key: "ClientAdd",
        link: "/Inventory/Clients/Add",
        icons: <IconHome />,
      },
      {
        menuType: "single",
        name: "Client List",
        key: "ClientList",
        link: "/Inventory/Clients/List",
        icons: <IconHome />,
      },
      // {
      //   menuType: "single",
      //   name: "Product Add",
      //   key: "ClientProductAdd",
      //   link: "/Inventory/ClientProducts/Add",
      //   icons: <IconHome />,
      // },
      // {
      //   menuType: "single",
      //   name: "Product List",
      //   key: "ClientProductList",
      //   link: "/Inventory/ClientProducts/List",
      //   icons: <IconHome />,
      // },
      {
        menuType: "single",
        name: "Add Purchase",
        key: "Inbound",
        link: "/Inventory/Inbound",
        icons: <IconHome />,
      },
      {
        menuType: "single",
        name: "Purchase List",
        key: "PurchaseList",
        link: "/Inventory/PurchaseList",
        icons: <IconHome />,
      },
      {
        menuType: "single",
        name: "Summary",
        key: "Summary",
        link: "/Inventory/Summary",
        icons: <IconHome />,
      },
      {
        menuType: "single",
        name: "Outbound",
        key: "InventoryOutbound",
        link: "/Inventory/Outbound",
        icons: <IconHome />,
      },
    ],
  },
  // {
  //   menuType: "multiple",
  //   name: "Requests",
  //   key: "Requests",
  //   link: "/",
  //   icons: <IconHome />,
  //   menuItems: [
  //     ...(tempRole !== "3"
  //       ? [
  //           {
  //             menuType: "single",
  //             name: "Stores",
  //             key: "Stores",
  //             link: "/",
  //             icons: <IconHome />,
  //           },
  //         ]
  //       : []),
  //     ...(tempRole === "0"
  //       ? [
  //           {
  //             menuType: "single",
  //             name: "Vendors",
  //             key: "Vendors",
  //             link: "/",
  //             icons: <IconHome />,
  //           },
  //         ]
  //       : []),
  //     {
  //       menuType: "single",
  //       name: "Customers",
  //       key: "Customers",
  //       link: "/",
  //       icons: <IconHome />,
  //     },
  //   ],
  // },
  // {
  //   menuType: "multiple",
  //   name: "Transaction",
  //   key: "Transaction",
  //   link: "/",
  //   icons: <IconHome />,
  //   menuItems: [
  //     ...(tempRole !== "3"
  //       ? [
  //           {
  //             menuType: "single",
  //             name: "Stores",
  //             key: "Stores",
  //             link: "/",
  //             icons: <IconHome />,
  //           },
  //         ]
  //       : []),
  //     ...(tempRole === "0"
  //       ? [
  //           {
  //             menuType: "single",
  //             name: "Vendors",
  //             key: "Vendors",
  //             link: "/",
  //             icons: <IconHome />,
  //           },
  //         ]
  //       : []),
  //     {
  //       menuType: "single",
  //       name: "Customers",
  //       key: "Customers",
  //       link: "/",
  //       icons: <IconHome />,
  //     },
  //   ],
  // },
  {
    menuType: "single",
    name: "LogOut",
    key: "LogOut",
    icons: <IconHome />,
  },
  // ...(tempRole === "3"
  //   ? [
  //       {
  //         menuType: "single",
  //         name: "YourOrders",
  //         key: "YourOrders",
  //         link: "/YourOrders",
  //         icons: <IconHome />,
  //       },
  //     ]
  //   : []),
  ...(tempRole === "0"
    ? [
      {
        menuType: "multiple",
        name: "One-Day Delivery",
        key: "OneDayDelivery",
        link: "/OneDay/AdminReports/orders",
        icons: <IconHome />,
        menuItems: [
          { menuType: "single", name: "Order Reports", key: "OneDayAdminOrderReports", link: "/OneDay/AdminReports/orders", icons: <IconHome /> },
          { menuType: "single", name: "Revenue Reports", key: "OneDayAdminRevenueReports", link: "/OneDay/AdminReports/revenue", icons: <IconHome /> },
        ],
      },
      {
        menuType: "multiple",
        name: "Rental Store",
        key: "RentalStore",
        link: "/Rental/AdminReports/bookings",
        icons: <IconHome />,
        menuItems: [
          { menuType: "single", name: "Booking Reports", key: "RentalAdminBookingReports", link: "/Rental/AdminReports/bookings", icons: <IconHome /> },
          { menuType: "single", name: "Revenue Reports", key: "RentalAdminRevenueReports", link: "/Rental/AdminReports/revenue", icons: <IconHome /> },
        ],
      },
    ]
    : []),
  ...(tempRole === "3"
    ? [
      {
        menuType: "multiple",
        name: "One-Day Delivery",
        key: "OneDayDelivery",
        link: "/OneDay",
        icons: <IconHome />,
        menuItems: [
          { menuType: "single", name: "Overview", key: "OneDayOverview", link: "/OneDay", icons: <IconHome /> },
          { menuType: "single", name: "Settings", key: "OneDaySettings", link: "/OneDay/Settings", icons: <IconHome /> },
          { menuType: "single", name: "Products", key: "OneDayProducts", link: "/OneDay/Products", icons: <IconHome /> },
          { menuType: "single", name: "Employees", key: "OneDayEmployees", link: "/OneDay/Employees", icons: <IconHome /> },
          { menuType: "single", name: "Orders", key: "OneDayOrders", link: "/OneDay/Orders", icons: <IconHome /> },
          { menuType: "single", name: "Payment History", key: "OneDayPayments", link: "/OneDay/Payments", icons: <IconHome /> },
          { menuType: "single", name: "Live Tracking", key: "OneDayLive", link: "/OneDay/LiveTracking", icons: <IconHome /> },
          { menuType: "single", name: "Reports", key: "OneDayReports", link: "/OneDay/Reports", icons: <IconHome /> },
        ],
      },
    ]
    : []),
  ...(tempRole === "3"
    ? [
      {
        menuType: "multiple",
        name: "Rental Store",
        key: "RentalStore",
        link: "/Rental",
        icons: <IconHome />,
        menuItems: [
          { menuType: "single", name: "Overview", key: "RentalOverview", link: "/Rental", icons: <IconHome /> },
          { menuType: "single", name: "Settings", key: "RentalSettings", link: "/Rental/Settings", icons: <IconHome /> },
          { menuType: "single", name: "Products", key: "RentalProducts", link: "/Rental/Products", icons: <IconHome /> },
          { menuType: "single", name: "Bookings", key: "RentalBookings", link: "/Rental/Bookings", icons: <IconHome /> },
          { menuType: "single", name: "Payments", key: "RentalPayments", link: "/Rental/Payments", icons: <IconHome /> },
          { menuType: "single", name: "Reports", key: "RentalReports", link: "/Rental/Reports", icons: <IconHome /> },
        ],
      },
    ]
    : []),
  {
    menuType: "multiple",
    name: "Billing",
    key: "Billing",
    link: "/Billing/Overview",
    icons: <IconHome />,
    menuItems: [
      {
        menuType: "single",
        name: "Overview",
        key: "BillingOverview",
        link: "/Billing/Overview",
        icons: <IconHome />,
      },
      {
        menuType: "single",
        name: "List",
        key: "BillingList",
        link: "/Billing/List",
        icons: <IconHome />,
      },
      {
        menuType: "single",
        name: "Add",
        key: "BillingAdd",
        link: "/Billing/Add",
        icons: <IconHome />,
      },
      {
        menuType: "single",
        name: "Expense sheet",
        key: "BillingExpenses",
        link: "/Billing/Expenses",
        icons: <IconHome />,
      },
    ],
  },
  {
    menuType: "single",
    name: "Settings",
    key: "Settings",
    link: "/Settings",
    icons: <IconHome />,
  },
  {
    menuType: "single",
    name: "Reports",
    key: "Reports",
    link: "/Reports",
    icons: <IconHome />,
  },
  {
    menuType: "single",
    name: "Store Reports",
    key: "StoreReports",
    link: "/Dashboard/StoreReports",
    icons: <IconHome />,
  },
  {
    menuType: "single",
    name: "Invoice Formats",
    key: "InvoiceFormats",
    link: "/InvoiceFormats",
    icons: <IconHome />,
  }
];
