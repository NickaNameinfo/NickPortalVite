import * as React from "react";
import {
  Card,
  CardBody,
  Image,
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
  Listbox,
  ListboxItem,
  Tooltip,
  Button,
} from "@nextui-org/react";
import { Arrowleft, Arrowright, IconProfile } from "./Icons";
import { NavCategoriesIcon } from "./SidebarNavIcons";
import { sidebarSoonItems, sidebarFilterItems } from "../_nav";
import type { SidebarNavItem } from "../_nav";
import { Link, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "./Common/hooks";
import Login from "../views/pages/login/Login";
import { getCookie } from "../JsFiles/CommonFunction.mjs";
import { clearAuthSession } from "../utils/authHelper.mjs";
import {
  onGlobalCategorySearch,
  onGlobalPaymentSearch,
  onSearchGlobal,
  onUpdateCartModal,
  onUpdateOpenStore,
  updateLoginDetails,
  onUpdateSidebarExpand,
} from "../Components/Common/globalSlice";
import { useGetCategoryQuery } from "../views/pages/Category/Service.mjs";
import {
  useGetCartByOrderIdQuery,
  useGetCustomerRentalsQuery,
  useGetOrderByOrderIdQuery,
} from "../views/pages/Store/Service.mjs";
import { BuyCard } from "./Card/BuyCard";
import { NavCartIcon, NavLogoutIcon, NavOrdersIcon, NavRentalsIcon } from "./SidebarNavIcons";
import "./style.scss";

const SIDEBAR_ICON_INNER = "w-[18px] h-[18px]";

type NavVisual = "default" | "soon" | "primary" | "selected";

function squircleClass(visual: NavVisual) {
  switch (visual) {
    case "primary":
      return "bg-[#4c86f9] text-white shadow-md";
    case "selected":
      return "bg-[#49a84c] text-white shadow-md";
    case "soon":
      return "bg-default-200/90 text-[#4c86f9]/70";
    default:
      return "bg-white text-[#4c86f9] shadow-sm border border-default-200/60";
  }
}

function SidebarIconNavItem({
  item,
  visual = "default",
  isActive = false,
  onClick,
  badge,
}: {
  item: SidebarNavItem;
  visual?: NavVisual;
  isActive?: boolean;
  onClick?: () => void;
  badge?: React.ReactNode;
}) {
  const Icon = item.Icon;
  const label = item.name;
  const disabled = visual === "soon" || Boolean(item.isSoon);
  const tooltip = item.isSoon
    ? `${item.name} — coming soon`
    : item.info || item.name;

  const content = (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex flex-col items-center w-full py-2 px-1 rounded-2xl transition-all",
        isActive && "bg-white/70 shadow-sm ring-1 ring-[#49a84c]/30",
        !isActive && "hover:bg-white/40",
        disabled && "cursor-not-allowed opacity-70"
      )}
    >
      <span
        className={cn(
          "w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 transition-colors",
          squircleClass(visual)
        )}
      >
        {Icon && <Icon className={SIDEBAR_ICON_INNER} />}
      </span>
      <span
        className={cn(
          "text-[9px] font-semibold text-center mt-1.5 leading-tight line-clamp-2 w-full px-0.5",
          visual === "selected" || visual === "primary"
            ? "text-gray-900"
            : "text-gray-800"
        )}
      >
        {label}
      </span>
      {item?.isSoon && (
        <span className="text-[8px] text-green-700 font-bold mt-0.5">soon</span>
      )}
      {badge}
    </button>
  );

  if (!tooltip) return content;

  return (
    <Tooltip content={tooltip} showArrow placement="right">
      {content}
    </Tooltip>
  );
}

export const AppSidebar = () => {
  const globalCategorySearch = useAppSelector(
    (state) => state.globalConfig.globalCategorySearch
  );
  const selectedCategoryIds = React.useMemo(() => {
    if (!globalCategorySearch) return [];
    return String(globalCategorySearch)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }, [globalCategorySearch]);
  const currentloginDetails = useAppSelector(
    (state) => state.globalConfig.currentloginDetails
  );
  const isOpenCartModal = useAppSelector(
    (state) => state.globalConfig.isOpenCartModal
  );
  const isProductDetailsModalOpen = useAppSelector(
    (state) => state.globalConfig.isProductDetailsModalOpen
  );
  const isSideBarExpand = useAppSelector(
    (state) => state.globalConfig.isSideBarExpand
  );
  const { data } = useGetCategoryQuery();
  const [onSeletedItem, setOnSelectedItem] = React.useState(null);
  const [isPopOverOpen, setIsPopOverOpen] = React.useState(false);
  const [categoriesOpen, setCategoriesOpen] = React.useState(false);
  const id = getCookie("id") || localStorage.getItem("id");
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const { data: cart } = useGetCartByOrderIdQuery(Number(id), {
    skip: !id,
    refetchOnMountOrArgChange: true,
  });

  const { data: orderList } = useGetOrderByOrderIdQuery(Number(id), {
    skip: !id,
    refetchOnMountOrArgChange: true,
  });

  const { data: rentalList } = useGetCustomerRentalsQuery(Number(id), {
    skip: !id,
    refetchOnMountOrArgChange: true,
  });

  const hasCategorySelection = selectedCategoryIds.length > 0;
  const userInitial =
    currentloginDetails?.data?.firstName?.charAt(0)?.toUpperCase() || "U";

  const toggleCategory = (categoryId: string | number) => {
    const idStr = String(categoryId);
    const next = selectedCategoryIds.includes(idStr)
      ? selectedCategoryIds.filter((cid) => cid !== idStr)
      : [...selectedCategoryIds, idStr];
    onSearchByCategory(next.length ? next.join(",") : null);
  };

  React.useEffect(() => {
    if (isProductDetailsModalOpen?.isOpen || isOpenCartModal) {
      setIsPopOverOpen(false);
      setCategoriesOpen(false);
    }
  }, [isProductDetailsModalOpen, isOpenCartModal]);

  const handleLogOut = () => {
    clearAuthSession();
    dispatch(updateLoginDetails(null));
    window.location.href = "/";
  };

  const onSearchByCategory = (categoryIds: string | null) => {
    dispatch(onSearchGlobal(null));
    dispatch(onGlobalCategorySearch(categoryIds));
    dispatch(onGlobalPaymentSearch(null));
  };

  const handleFilters = (result: SidebarNavItem) => {
    const isPaymentFilter = typeof result?.key === "number";
    if (onSeletedItem === result.key) {
      dispatch(onGlobalPaymentSearch(null));
      dispatch(onUpdateOpenStore(false));
      setOnSelectedItem(null);
      dispatch(onSearchGlobal(null));
      dispatch(onGlobalCategorySearch(null));
    } else {
      dispatch(onGlobalPaymentSearch(result?.key));
      setOnSelectedItem(result.key);
      if (isPaymentFilter) {
        dispatch(onSearchGlobal(null));
        dispatch(onGlobalCategorySearch(null));
        dispatch(onUpdateOpenStore(false));
      }
    }
    if (result?.key === "Hospitals") {
      onSearchByCategory("20");
      dispatch(onUpdateOpenStore(false));
    } else if (result?.key === "Hotels") {
      onSearchByCategory("21");
      dispatch(onUpdateOpenStore(false));
    } else if (result?.key === "Open Shop") {
      dispatch(onSearchGlobal(null));
      dispatch(onGlobalCategorySearch(null));
      dispatch(onGlobalPaymentSearch(null));
      dispatch(onUpdateOpenStore(true));
    }
  };

  return (
    <>
      <div
        className={cn(
          "navBarStyle transition-all duration-300 fixed top-0 h-full shadow-md z-20 overflow-y-auto",
          isSideBarExpand
            ? "left-0 md:-left-full"
            : "-left-full md:left-0 md:relative min-w-[88px] max-w-[88px]",
          "max-w-[88px]"
        )}
      >
        <Link
          to="/"
          className="flex flex-col items-center justify-center px-1 border-b border-white/50 logoCls py-2 gap-1"
        >
          <Image
            alt="NickName InfoTech"
            className="rounded-lg object-contain max-h-[28px] w-[52px]"
            src="https://nicknameinfotech.com/img/new-logo.png"
          />
          <button
            type="button"
            className="p-0.5 opacity-70 hover:opacity-100"
            onClick={(e) => {
              e.preventDefault();
              dispatch(onUpdateSidebarExpand(!isSideBarExpand));
            }}
          >
            {isSideBarExpand ? <Arrowleft /> : <Arrowright />}
          </button>
        </Link>

        <aside
          id="default-sidebar"
          className="h-[87vh] flex flex-col px-1 pb-1"
          aria-label="Sidebar"
        >
          <div className="flex-1 min-h-0 pt-1 overflow-y-auto custom-scrollbar">
            <div className="flex flex-col items-center gap-0.5 w-full">
              {sidebarSoonItems.map((item) => (
                <SidebarIconNavItem key={item.key} item={item} visual="soon" />
              ))}

              <Popover
                isOpen={categoriesOpen}
                onOpenChange={setCategoriesOpen}
                placement="right-start"
                showArrow
                offset={12}
              >
                <PopoverTrigger className="w-full">
                  <button
                    type="button"
                    className={cn(
                      "flex flex-col items-center w-full py-2 px-1 rounded-2xl transition-all",
                      (categoriesOpen || hasCategorySelection) &&
                        "bg-white/70 shadow-sm ring-1 ring-[#4c86f9]/35"
                    )}
                  >
                    <span
                      className={cn(
                        "w-10 h-10 rounded-2xl flex items-center justify-center shadow-md",
                        "bg-[#4c86f9] text-white"
                      )}
                    >
                      <NavCategoriesIcon className={SIDEBAR_ICON_INNER} />
                    </span>
                    <span className="text-[9px] font-semibold text-center mt-1.5 leading-tight text-gray-900">
                      Categories
                    </span>
                    {hasCategorySelection && (
                      <span className="text-[8px] bg-[#49a84c] text-white rounded-full px-1.5 mt-0.5 font-bold">
                        {selectedCategoryIds.length}
                      </span>
                    )}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="p-3 w-[290px]">
                  <p className="text-sm font-semibold mb-3 text-foreground">
                    Categories
                  </p>
                  <div className="grid grid-cols-3 gap-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                    {data?.data?.map((cat) => {
                      const isSelected = selectedCategoryIds.includes(
                        String(cat?.id)
                      );
                      return (
                        <button
                          key={cat?.id}
                          type="button"
                          onClick={() => toggleCategory(cat?.id)}
                          className={cn(
                            "flex flex-col items-center p-2 rounded-xl border-2 transition-all",
                            isSelected
                              ? "border-[#49a84c] bg-[#49a84c]/10 shadow-sm"
                              : "border-default-200 hover:border-[#4c86f9]/40 bg-white"
                          )}
                        >
                          <span
                            className={cn(
                              "w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold",
                              isSelected
                                ? "bg-[#49a84c] text-white"
                                : "bg-[#4c86f9]/15 text-[#4c86f9]"
                            )}
                          >
                            {cat?.name?.charAt(0)?.toUpperCase() || "?"}
                          </span>
                          <span className="text-[9px] text-center mt-1 line-clamp-2 leading-tight text-gray-800">
                            {cat?.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {hasCategorySelection && (
                    <Button
                      size="sm"
                      variant="light"
                      className="mt-2 w-full text-danger"
                      onPress={() => onSearchByCategory(null)}
                    >
                      Clear all categories
                    </Button>
                  )}
                </PopoverContent>
              </Popover>

              {sidebarFilterItems.map((item) => {
                const selected = item.key === onSeletedItem;
                return (
                  <SidebarIconNavItem
                    key={item.key}
                    item={item}
                    visual={selected ? "selected" : "default"}
                    isActive={selected}
                    onClick={() => handleFilters(item)}
                  />
                );
              })}
            </div>
          </div>

          <div className="shrink-0 w-full pt-1 border-t border-white/40">
            {!currentloginDetails?.data?.email ? (
              <Login />
            ) : (
              <Popover
                showArrow
                placement="right"
                isOpen={isPopOverOpen}
                onOpenChange={(open) => {
                  if (!isProductDetailsModalOpen?.isOpen) {
                    setIsPopOverOpen(open);
                  }
                }}
              >
                <PopoverTrigger className="w-full">
                  <button
                    type="button"
                    className="flex flex-col items-center w-full py-2 px-1 rounded-2xl hover:bg-white/40 transition-all"
                  >
                    <span className="w-10 h-10 rounded-2xl bg-gray-700 text-white text-sm font-bold flex items-center justify-center shadow-sm">
                      {userInitial}
                    </span>
                    <span className="text-[9px] font-semibold text-center mt-1.5 leading-tight text-gray-800 line-clamp-1 w-full">
                      {currentloginDetails?.data?.firstName}
                    </span>
                  </button>
                </PopoverTrigger>
                <PopoverContent className="p-0">
                  <Card shadow="none" className="min-w-[200px] border-none p-0">
                    <CardBody className="p-0 w-full">
                      <Listbox
                        aria-label="User Menu"
                        onAction={(key) => {
                          if (key === "logOut") handleLogOut();
                        }}
                        itemClasses={{
                          base: "first:rounded-t-medium last:rounded-b-medium rounded-none gap-2 h-9 min-h-9 text-sm data-[hover=true]:bg-default-100/80",
                        }}
                      >
                        <ListboxItem
                          key="orders"
                          endContent={orderList?.data?.length}
                          startContent={
                            <NavOrdersIcon className="w-4 h-4 text-[#4c86f9]" />
                          }
                          onClick={() => {
                            setIsPopOverOpen(false);
                            navigate("/Orders");
                          }}
                        >
                          Orders
                        </ListboxItem>
                        <ListboxItem
                          key="rentals"
                          endContent={rentalList?.data?.length}
                          startContent={
                            <NavRentalsIcon className="w-4 h-4 text-[#6942CB]" />
                          }
                          onClick={() => {
                            setIsPopOverOpen(false);
                            navigate("/Rentals");
                          }}
                        >
                          My rentals
                        </ListboxItem>
                        <ListboxItem
                          key="cart"
                          endContent={cart?.data?.length}
                          startContent={
                            <NavCartIcon className="w-4 h-4 text-[#4c86f9]" />
                          }
                          onClick={() => {
                            setIsPopOverOpen(false);
                            dispatch(
                              onUpdateCartModal({
                                isOpen: true,
                                item: null,
                                qty: 0,
                                type: "Product",
                              })
                            );
                          }}
                        >
                          Cart
                        </ListboxItem>
                        <ListboxItem
                          key="profile"
                          startContent={<IconProfile className="w-4 h-4" />}
                          onClick={() => {
                            setIsPopOverOpen(false);
                            navigate("/Orders");
                          }}
                        >
                          Profile & history
                        </ListboxItem>
                        <ListboxItem
                          key="logOut"
                          startContent={
                            <NavLogoutIcon className="w-4 h-4 text-danger" />
                          }
                          className="text-danger"
                        >
                          Log Out
                        </ListboxItem>
                      </Listbox>
                    </CardBody>
                  </Card>
                </PopoverContent>
              </Popover>
            )}
          </div>
        </aside>
      </div>
      {isOpenCartModal && <BuyCard />}
    </>
  );
};
