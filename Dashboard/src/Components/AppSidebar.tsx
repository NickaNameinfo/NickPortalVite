import * as React from "react";
import {
  Button,
  Image,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  cn,
} from "@nextui-org/react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Arrowleft, Arrowright } from "./Icons";
import { getDashboardNavIcon, IconLogout } from "./DashboardSidebarNavIcons";
import { useFilteredDashboardNav } from "../hooks/useFilteredDashboardNav";
import { logout } from "../utils/authUtils.mjs";
import { BuyCard } from "./Cards/BuyCard";
import { useAppSelector } from "../Common/hooks";
import "./style.scss";

const SIDEBAR_ICON_INNER = "w-[18px] h-[18px]";

type NavVisual = "default" | "primary" | "selected" | "danger";

function squircleClass(visual: NavVisual) {
  switch (visual) {
    case "primary":
      return "bg-[#4c86f9] text-white shadow-md";
    case "selected":
      return "bg-[#49a84c] text-white shadow-md";
    case "danger":
      return "bg-rose-100 text-rose-600 shadow-sm border border-rose-200";
    default:
      return "bg-white text-[#4c86f9] shadow-sm border border-default-200/60";
  }
}

function getDisplayName(item: any) {
  if (item?.key === "Stores") return "Stores";
  return item?.name || item?.key || "Menu";
}

function isPathActive(pathname: string, link?: string) {
  if (!link || link === "/") return false;
  return pathname === link || pathname.startsWith(`${link}/`);
}

function isNavItemActive(pathname: string, item: any) {
  if (item?.key === "LogOut") return false;
  if (isPathActive(pathname, item?.link)) return true;
  if (item?.menuItems?.length) {
    return item.menuItems.some((sub: any) => isPathActive(pathname, sub?.link));
  }
  return false;
}

function hasSubMenus(item: any) {
  return (
    item?.menuType === "multiple" &&
    Array.isArray(item?.menuItems) &&
    item.menuItems.length > 0
  ) ||
    (item?.key === "Stores" && Array.isArray(item?.menuItems) && item.menuItems.length > 0);
}

function SidebarIconButton({
  label,
  visual = "default",
  isActive = false,
  onClick,
  Icon,
  badge,
}: {
  label: string;
  visual?: NavVisual;
  isActive?: boolean;
  onClick?: () => void;
  Icon: React.ComponentType<{ className?: string }>;
  badge?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-center w-full py-2 px-1 rounded-2xl transition-all",
        isActive && "bg-white/70 shadow-sm ring-1 ring-[#49a84c]/30",
        !isActive && "hover:bg-white/40"
      )}
    >
      <span
        className={cn(
          "w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 transition-colors",
          squircleClass(visual)
        )}
      >
        <Icon className={SIDEBAR_ICON_INNER} />
      </span>
      <span
        className={cn(
          "text-[9px] font-semibold text-center mt-1.5 leading-tight line-clamp-2 w-full px-0.5 text-gray-800"
        )}
      >
        {label}
      </span>
      {badge}
    </button>
  );
}

function DashboardSubmenuPopover({
  item,
  pathname,
  onNavigate,
}: {
  item: any;
  pathname: string;
  onNavigate: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const Icon = getDashboardNavIcon(item.key);
  const label = getDisplayName(item);
  const active = isNavItemActive(pathname, item);

  return (
    <Popover
      isOpen={open}
      onOpenChange={setOpen}
      placement="right-start"
      showArrow
      offset={12}
    >
      <PopoverTrigger className="w-full">
        <button
          type="button"
          className={cn(
            "flex flex-col items-center w-full py-2 px-1 rounded-2xl transition-all",
            (open || active) && "bg-white/70 shadow-sm ring-1 ring-[#4c86f9]/35"
          )}
        >
          <span
            className={cn(
              "w-10 h-10 rounded-2xl flex items-center justify-center shadow-md",
              squircleClass(active ? "selected" : "primary")
            )}
          >
            <Icon className={SIDEBAR_ICON_INNER} />
          </span>
          <span className="text-[9px] font-semibold text-center mt-1.5 leading-tight text-gray-900 line-clamp-2">
            {label}
          </span>
          <span className="text-[8px] bg-[#4c86f9]/15 text-[#4c86f9] rounded-full px-1.5 mt-0.5 font-bold">
            {item.menuItems.length}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="p-2 w-[240px]">
        <p className="text-sm font-semibold mb-2 px-1 text-foreground">{label}</p>
        <ul className="m-0 p-0 list-none space-y-1 max-h-[320px] overflow-y-auto custom-scrollbar">
          {item.menuItems.map((subMenu: any) => {
            const subActive = isPathActive(pathname, subMenu?.link);
            return (
              <li key={subMenu?.key || subMenu?.link}>
                <Link
                  to={subMenu?.link || "#"}
                  onClick={() => {
                    setOpen(false);
                    onNavigate();
                  }}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition-colors",
                    subActive
                      ? "bg-[#49a84c]/12 text-[#2d7a30] font-semibold"
                      : "text-gray-700 hover:bg-default-100"
                  )}
                >
                  <span
                    className={cn(
                      "w-1.5 h-1.5 rounded-full shrink-0",
                      subActive ? "bg-[#49a84c]" : "bg-gray-300"
                    )}
                  />
                  {subMenu?.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export const AppSidebar = () => {
  const [mobileExpanded, setMobileExpanded] = React.useState(false);
  const isOpenCartModal = useAppSelector((state) => state.globalConfig.isOpenCartModal);
  const currentloginDetails = useAppSelector((state) => state.globalConfig.currentloginDetails);
  const filteredNav = useFilteredDashboardNav(currentloginDetails);
  const navigate = useNavigate();
  const location = useLocation();

  const mainNav = filteredNav.filter((item: any) => item?.key !== "LogOut");
  const logoutItem = filteredNav.find((item: any) => item?.key === "LogOut");

  const handleLogOut = () => logout(navigate);

  const closeMobile = () => setMobileExpanded(false);

  return (
    <>
      <div className="md:hidden fixed top-4 left-2 z-30">
        <Button
          isIconOnly
          size="sm"
          color="primary"
          variant="flat"
          className="bg-white/90 shadow-md"
          aria-label="Toggle menu"
          onPress={() => setMobileExpanded((prev) => !prev)}
        >
          {mobileExpanded ? <Arrowleft width={16} height={16} /> : <Arrowright width={16} height={16} />}
        </Button>
      </div>

      {mobileExpanded && (
        <button
          type="button"
          aria-label="Close menu"
          className="md:hidden fixed inset-0 z-20 bg-black/20"
          onClick={() => setMobileExpanded(false)}
        />
      )}

      <div
        className={cn(
          "navBarStyle transition-all duration-300 fixed md:relative top-0 h-full shadow-md z-20 overflow-y-auto",
          mobileExpanded ? "left-0" : "-left-full md:left-0",
          "min-w-[88px] max-w-[88px]"
        )}
      >
        <Link
          to="/Dashboard"
          onClick={closeMobile}
          className="flex flex-col items-center justify-center px-1 border-b border-white/50 logoCls py-2 gap-1"
        >
          <Image
            alt="NickName InfoTech"
            className="rounded-lg object-contain max-h-[28px] w-[52px]"
            src="https://nicknameinfotech.com/img/new-logo.png"
          />
          <button
            type="button"
            className="p-0.5 opacity-70 hover:opacity-100 md:hidden"
            onClick={(e) => {
              e.preventDefault();
              setMobileExpanded((prev) => !prev);
            }}
          >
            {mobileExpanded ? <Arrowleft /> : <Arrowright />}
          </button>
        </Link>

        <aside id="default-sidebar" className="h-[87vh] flex flex-col px-1 pb-1" aria-label="Sidebar">
          <div className="flex-1 min-h-0 pt-1 overflow-y-auto custom-scrollbar">
            <div className="flex flex-col items-center gap-0.5 w-full">
              {mainNav.map((item: any) => {
                if (hasSubMenus(item)) {
                  return (
                    <DashboardSubmenuPopover
                      key={item.key}
                      item={item}
                      pathname={location.pathname}
                      onNavigate={closeMobile}
                    />
                  );
                }

                const Icon = getDashboardNavIcon(item.key);
                const label = getDisplayName(item);
                const active = isNavItemActive(location.pathname, item);
                const visual: NavVisual = active ? "selected" : "default";

                return (
                  <Tooltip key={item.key} content={label} showArrow placement="right">
                    <Link to={item.link || "#"} onClick={closeMobile} className="w-full">
                      <SidebarIconButton label={label} visual={visual} isActive={active} Icon={Icon} />
                    </Link>
                  </Tooltip>
                );
              })}
            </div>
          </div>

          {logoutItem && (
            <div className="shrink-0 w-full pt-1 border-t border-white/40">
              <Tooltip content="Log out" showArrow placement="right">
                <div className="w-full">
                  <SidebarIconButton
                    label="Log out"
                    visual="danger"
                    Icon={IconLogout}
                    onClick={handleLogOut}
                  />
                </div>
              </Tooltip>
            </div>
          )}
        </aside>
      </div>

      {isOpenCartModal && <BuyCard />}
    </>
  );
};
