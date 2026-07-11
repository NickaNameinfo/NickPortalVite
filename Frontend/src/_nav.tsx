import React from "react";
import {
  NavCategoriesIcon,
  NavCodIcon,
  NavForMeIcon,
  NavForYouIcon,
  NavHospitalIcon,
  NavHotelIcon,
  NavNearbyIcon,
  NavOnlinePayIcon,
  NavOpenShopIcon,
  NavPreBookingIcon,
} from "./Components/SidebarNavIcons";

export type SidebarNavItem = {
  menuType: "single";
  name: string;
  key: string | number;
  link: string;
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  isSoon?: boolean;
  info?: string;
};

export const sidebarSoonItems: SidebarNavItem[] = [
  {
    menuType: "single",
    name: "For Me",
    key: "For Me",
    link: "/",
    Icon: NavForMeIcon,
    isSoon: true,
    info: "Based on your activity",
  },
  {
    menuType: "single",
    name: "Other For You",
    key: "Other For You",
    link: "/",
    Icon: NavForYouIcon,
    isSoon: true,
    info: "Not visited products",
  },
  {
    menuType: "single",
    name: "Within 5Km",
    key: "Within 5Km",
    link: "/",
    Icon: NavNearbyIcon,
    isSoon: true,
    info: "Products within 5Km",
  },
];

export const sidebarFilterItems: SidebarNavItem[] = [
  {
    menuType: "single",
    name: "Pre Booking",
    key: 1,
    link: "/",
    Icon: NavPreBookingIcon,
    info: "Only pre book products and stores",
  },
  {
    menuType: "single",
    name: "Online Payment",
    key: 2,
    link: "/",
    Icon: NavOnlinePayIcon,
    info: "Only online payment products and stores",
  },
  {
    menuType: "single",
    name: "Cash on Delivery",
    key: 3,
    link: "/",
    Icon: NavCodIcon,
    info: "Only cash on delivery products and stores",
  },
  {
    menuType: "single",
    name: "Open Shop",
    key: "Open Shop",
    link: "/",
    Icon: NavOpenShopIcon,
    info: "Only open shop products and stores",
  },
  {
    menuType: "single",
    name: "Hospitals",
    key: "Hospitals",
    link: "/",
    Icon: NavHospitalIcon,
    info: "Only hospital products and stores",
  },
  {
    menuType: "single",
    name: "Hotels",
    key: "Hotels",
    link: "/",
    Icon: NavHotelIcon,
    info: "Only hotel products and stores",
  },
];

/** @deprecated use sidebarSoonItems + sidebarFilterItems */
export const _nav = [...sidebarSoonItems, ...sidebarFilterItems];
