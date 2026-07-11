import * as React from "react";
import { IconHome } from "../Components/Icons";
import { _nav } from "../_nav";
import { getCookie } from "../JsFiles/CommonFunction.mjs";

function permissionAllowed(
  menuPermissions: Record<string, unknown>,
  menuKey: string
): boolean {
  const permission = menuPermissions[menuKey];
  return permission === true || permission === "true" || permission === 1;
}

export function useFilteredDashboardNav(currentloginDetails: any) {
  return React.useMemo(() => {
    const currentRole = getCookie("role");
    const menuPermissions =
      currentloginDetails?.data?.menuPermissions || currentloginDetails?.data || {};

    let navWithStores = [..._nav];
    const hasStoresInNav = navWithStores.some((item) => item.key === "Stores");
    const storesPermission = menuPermissions["Stores"];
    const hasStoresPermission = permissionAllowed(menuPermissions, "Stores");

    if (hasStoresPermission && (currentRole === "2" || currentRole === "3")) {
      if (!hasStoresInNav) {
        navWithStores.splice(2, 0, {
          menuType: currentRole === "3" ? "single" : "multiple",
          name: currentRole === "3" ? "Profile" : "Stores",
          key: "Stores",
          link: "/Stores/Add",
          icons: <IconHome />,
          menuItems:
            currentRole === "3"
              ? [
                  {
                    menuType: "single",
                    name: "Add",
                    key: "Add",
                    link: "/Stores/Add",
                    icons: <IconHome />,
                  },
                ]
              : [
                  {
                    menuType: "single",
                    name: "Add",
                    key: "Add",
                    link: "/Stores/Add",
                    icons: <IconHome />,
                  },
                  {
                    menuType: "single",
                    name: "List",
                    key: "List",
                    link: "/Stores/List",
                    icons: <IconHome />,
                  },
                ],
        } as any);
      } else {
        const storesMenuIndex = navWithStores.findIndex((item: any) => item.key === "Stores");
        if (storesMenuIndex >= 0) {
          const storesMenu = navWithStores[storesMenuIndex] as any;
          if (storesMenu.menuItems && Array.isArray(storesMenu.menuItems)) {
            const hasList = storesMenu.menuItems.some((item: any) => item.key === "List");
            if (!hasList && (currentRole === "2" || currentRole === "0")) {
              storesMenu.menuItems.push({
                menuType: "single",
                name: "List",
                key: "List",
                link: "/Stores/List",
                icons: <IconHome />,
              });
            }
          } else if (!storesMenu.menuItems && currentRole === "2") {
            storesMenu.menuItems = [
              {
                menuType: "single",
                name: "Add",
                key: "Add",
                link: "/Stores/Add",
                icons: <IconHome />,
              },
              {
                menuType: "single",
                name: "List",
                key: "List",
                link: "/Stores/List",
                icons: <IconHome />,
              },
            ];
            if (storesMenu.menuType === "single") {
              storesMenu.menuType = "multiple";
            }
          }
        }
      }
    }

    const filtered = navWithStores
      .map((item: any) => {
        if (item.key === "LogOut") return item;

        if (currentRole === "2" || currentRole === "3") {
          const hasPermissionsLoaded =
            menuPermissions && Object.keys(menuPermissions).length > 0;
          if (!hasPermissionsLoaded) {
            return item.key === "LogOut" ? item : null;
          }

          const menuKey = item.key;

          if (menuKey === "Stores") {
            const storesPerm =
              menuPermissions["Stores"] ??
              currentloginDetails?.data?.menuPermissions?.["Stores"] ??
              currentloginDetails?.data?.["Stores"];
            const hasStoresPerm =
              storesPerm === true || storesPerm === "true" || storesPerm === 1;
            return hasStoresPerm ? item : null;
          }

          const isParentAllowed = permissionAllowed(menuPermissions, menuKey);
          if (menuKey === "Billing" && isParentAllowed) return item;
          if (!isParentAllowed) return null;
          return item;
        }

        if (item.key === "Billing" && currentRole === "0") {
          const hasValidSubscription = currentloginDetails?.data?.subscriptions?.some(
            (sub: any) =>
              sub.subscriptionPlan === "PL1_005" &&
              sub.subscriptionType === "Plan1" &&
              sub.status === "1"
          );
          if (!hasValidSubscription) return null;
        }

        return item;
      })
      .filter((item: any) => item !== null);

    const storesPermissionFinal =
      menuPermissions["Stores"] ??
      currentloginDetails?.data?.menuPermissions?.["Stores"] ??
      currentloginDetails?.data?.["Stores"];
    const hasStoresPermissionFinal =
      storesPermissionFinal === true ||
      storesPermissionFinal === "true" ||
      storesPermissionFinal === 1;
    const hasStoresInFiltered = filtered.some((item: any) => item?.key === "Stores");

    if (
      hasStoresPermissionFinal &&
      (currentRole === "2" || currentRole === "3") &&
      !hasStoresInFiltered
    ) {
      const storesMenu = {
        menuType: currentRole === "3" ? "single" : "multiple",
        name: currentRole === "3" ? "Profile" : "Stores",
        key: "Stores",
        link: "/Stores/Add",
        icons: <IconHome />,
        menuItems:
          currentRole === "3"
            ? [
                {
                  menuType: "single",
                  name: "Add",
                  key: "Add",
                  link: "/Stores/Add",
                  icons: <IconHome />,
                },
              ]
            : [],
      };
      const vendorIndex = filtered.findIndex((item: any) => item?.key === "Vendor");
      if (vendorIndex >= 0) {
        filtered.splice(vendorIndex + 1, 0, storesMenu as any);
      } else {
        filtered.splice(2, 0, storesMenu as any);
      }
    }

    return filtered;
  }, [currentloginDetails]);
}
