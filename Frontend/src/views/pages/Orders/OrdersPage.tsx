import React from "react";
import { Button, Spinner } from "@nextui-org/react";
import { Link, useLocation } from "react-router-dom";
import {
  useGetCustomerRentalsQuery,
  useGetOrderByOrderIdQuery,
} from "../Store/Service.mjs";
import { getCookie } from "../../../JsFiles/CommonFunction.mjs";
import { OrdersTable } from "../../../Components/Card/OrdersTable";
import { ProductDetail } from "../../../Components/DetailsModales/ProductDetail";
import { useAppSelector } from "../../../Components/Common/hooks";

const OrdersPage = () => {
  const location = useLocation();
  const userId = getCookie("id") || localStorage.getItem("id");
  const isProductDetailsModalOpen = useAppSelector(
    (state) => state.globalConfig.isProductDetailsModalOpen
  );
  const {
    data: orderList,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useGetOrderByOrderIdQuery(Number(userId), {
    skip: !userId,
    refetchOnMountOrArgChange: true,
    pollingInterval: 10000,
  });

  const {
    data: rentalList,
    isLoading: rentalsLoading,
    isError: rentalsError,
    refetch: refetchRentals,
    isFetching: rentalsFetching,
  } = useGetCustomerRentalsQuery(Number(userId), {
    skip: !userId,
    refetchOnMountOrArgChange: true,
    pollingInterval: 15000,
  });

  React.useEffect(() => {
    if (location.hash === "#rentals") {
      const el = document.getElementById("rentals");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [location.hash, rentalList]);

  const refreshAll = () => {
    refetch();
    refetchRentals();
  };

  const busy = isFetching || rentalsFetching;

  if (!userId) {
    return (
      <div className="p-8 text-center text-slate-600 bg-slate-50 min-h-[50vh]">
        Please log in to view your orders.
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-120px)] bg-gradient-to-b from-slate-50 to-white">
      <div className="p-4 sm:p-6 mx-auto w-full rounded-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 m-0">Your profile & orders</h1>
            <p className="text-sm text-slate-500 mt-1 m-0">
              Rental bookings, one-day delivery, and standard orders in one place.
            </p>
          </div>
          <Button
            size="sm"
            variant="flat"
            color="primary"
            onPress={refreshAll}
            isDisabled={busy}
          >
            {busy ? <Spinner size="sm" color="current" /> : "Refresh"}
          </Button>
        </div>

        {(isError || rentalsError) && (
          <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3 mb-4">
            Could not load some history. Try refresh.
          </div>
        )}

        <OrdersTable
          orders={orderList?.data || []}
          rentals={rentalList?.data || []}
          isLoading={isLoading}
          isLoadingRentals={rentalsLoading}
          onOrdersChanged={refetch}
        />

        {!isLoading &&
          !rentalsLoading &&
          (orderList?.data?.length ?? 0) === 0 &&
          (rentalList?.data?.length ?? 0) === 0 && (
            <div className="text-center mt-6">
              <Link to="/RentalStores" className="text-secondary text-sm underline mr-4">
                Rental stores
              </Link>
              <Link to="/OndaysStore" className="text-primary text-sm underline">
                Browse stores
              </Link>
            </div>
          )}
      </div>

      {isProductDetailsModalOpen?.isOpen && (
        <ProductDetail
          isOpen={isProductDetailsModalOpen.isOpen}
          item={isProductDetailsModalOpen.item}
        />
      )}
    </div>
  );
};

export default OrdersPage;
