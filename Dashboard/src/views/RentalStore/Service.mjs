import { createApi } from "@reduxjs/toolkit/query/react";
import { createBaseQuery } from "../../utils/baseQuery.mjs";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";

const axiosBaseQuery = createBaseQuery();

function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value && value !== "all") search.set(key, value);
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

function invalidateBooking(orderId, extra = []) {
  return [{ type: "RentalBooking", id: orderId }, "RentalBookings", ...extra];
}

export const RentalApi = createApi({
  reducerPath: "RentalApi",
  baseQuery: axiosBaseQuery,
  tagTypes: ["RentalSettings", "RentalProducts", "RentalBookings", "RentalBooking", "RentalPayments"],
  endpoints: (builder) => ({
    getRentalSettings: builder.query({
      query: (storeId) => ({ url: `/rental/settings/${storeId}`, method: "GET" }),
      providesTags: (result, error, storeId) => [{ type: "RentalSettings", id: storeId }],
    }),
    updateRentalSettings: builder.mutation({
      query: ({ storeId, ...body }) => ({
        url: `/rental/settings/${storeId}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (result, error, { storeId }) => [{ type: "RentalSettings", id: storeId }],
    }),
    getRentalProducts: builder.query({
      query: (storeId) => ({ url: `/rental/products/${storeId}`, method: "GET" }),
      providesTags: ["RentalProducts"],
    }),
    linkRentalProduct: builder.mutation({
      query: (body) => ({ url: `/rental/products/link`, method: "POST", body }),
      invalidatesTags: ["RentalProducts"],
    }),
    unlinkRentalProduct: builder.mutation({
      query: (body) => ({ url: `/rental/products/unlink`, method: "POST", body }),
      invalidatesTags: ["RentalProducts"],
    }),
    createRentalCatalogItem: builder.mutation({
      query: (body) => ({ url: `/rental/catalog-items`, method: "POST", body }),
      invalidatesTags: ["RentalProducts"],
    }),
    updateRentalCatalogItem: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/rental/catalog-items/${id}`, method: "PUT", body }),
      invalidatesTags: ["RentalProducts"],
    }),
    deleteRentalCatalogItem: builder.mutation({
      query: (id) => ({ url: `/rental/catalog-items/${id}`, method: "DELETE" }),
      invalidatesTags: ["RentalProducts"],
    }),
    getRentalOverview: builder.query({
      query: ({ storeId, period }) => ({
        url: `/rental/overview/${storeId}${buildQuery({ period: period === "all" ? undefined : period })}`,
        method: "GET",
      }),
    }),
    getRentalBookings: builder.query({
      query: ({ storeId, status, period }) => ({
        url: `/rental/bookings/${storeId}${buildQuery({ status, period })}`,
        method: "GET",
      }),
      providesTags: ["RentalBookings"],
    }),
    getRentalBooking: builder.query({
      query: (orderId) => {
        const storeId = getCookie("storeId");
        return {
          url: `/rental/booking/${orderId}`,
          method: "GET",
          params: storeId ? { storeId } : undefined,
        };
      },
      providesTags: (result, error, orderId) => [
        { type: "RentalBooking", id: orderId },
        "RentalBookings",
      ],
    }),
    approveRentalBooking: builder.mutation({
      query: (orderId) => ({ url: `/rental/bookings/${orderId}/approve`, method: "PATCH" }),
      invalidatesTags: (result, error, orderId) => invalidateBooking(orderId, ["RentalPayments"]),
    }),
    rejectRentalBooking: builder.mutation({
      query: ({ orderId, reason }) => ({
        url: `/rental/bookings/${orderId}/reject`,
        method: "PATCH",
        body: { reason },
      }),
      invalidatesTags: (result, error, { orderId }) => invalidateBooking(orderId),
    }),
    markRentalActive: builder.mutation({
      query: ({ orderId, ...body }) => ({
        url: `/rental/bookings/${orderId}/active`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { orderId }) => invalidateBooking(orderId),
    }),
    requestRentalReturn: builder.mutation({
      query: ({ orderId, ...body }) => ({
        url: `/rental/bookings/${orderId}/return-request`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { orderId }) => invalidateBooking(orderId),
    }),
    markRentalReturnPickup: builder.mutation({
      query: ({ orderId, ...body }) => ({
        url: `/rental/bookings/${orderId}/return-pickup`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { orderId }) => invalidateBooking(orderId),
    }),
    markRentalReturned: builder.mutation({
      query: ({ orderId, ...body }) => ({
        url: `/rental/bookings/${orderId}/returned`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { orderId }) => invalidateBooking(orderId),
    }),
    recordRentalBalancePayment: builder.mutation({
      query: ({ orderId, ...body }) => ({
        url: `/rental/bookings/${orderId}/balance-payment`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { orderId }) => invalidateBooking(orderId, ["RentalPayments"]),
    }),
    recordRentalDamagePayment: builder.mutation({
      query: ({ orderId, ...body }) => ({
        url: `/rental/bookings/${orderId}/damage-payment`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { orderId }) => invalidateBooking(orderId, ["RentalPayments"]),
    }),
    markRentalCompleted: builder.mutation({
      query: ({ orderId, ...body }) => ({
        url: `/rental/bookings/${orderId}/complete`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { orderId }) => invalidateBooking(orderId, ["RentalPayments"]),
    }),
    getRentalPayments: builder.query({
      query: ({ storeId, period }) => ({
        url: `/rental/payments/${storeId}${buildQuery({ period })}`,
        method: "GET",
      }),
      providesTags: ["RentalPayments"],
    }),
    getRentalReports: builder.query({
      query: ({ storeId, period, from }) => ({
        url: `/rental/reports/${storeId}?period=${period || "month"}${from ? `&from=${from}` : ""}`,
        method: "GET",
      }),
    }),
    getRentalAdminReports: builder.query({
      query: ({ period, from }) => ({
        url: `/rental/reports/admin/all?period=${period || "month"}${from ? `&from=${from}` : ""}`,
        method: "GET",
      }),
    }),
  }),
});

export const {
  useGetRentalSettingsQuery,
  useUpdateRentalSettingsMutation,
  useGetRentalProductsQuery,
  useLinkRentalProductMutation,
  useUnlinkRentalProductMutation,
  useCreateRentalCatalogItemMutation,
  useUpdateRentalCatalogItemMutation,
  useDeleteRentalCatalogItemMutation,
  useGetRentalOverviewQuery,
  useGetRentalBookingsQuery,
  useGetRentalBookingQuery,
  useApproveRentalBookingMutation,
  useRejectRentalBookingMutation,
  useMarkRentalActiveMutation,
  useRequestRentalReturnMutation,
  useMarkRentalReturnPickupMutation,
  useMarkRentalReturnedMutation,
  useRecordRentalBalancePaymentMutation,
  useRecordRentalDamagePaymentMutation,
  useMarkRentalCompletedMutation,
  useGetRentalPaymentsQuery,
  useGetRentalReportsQuery,
  useGetRentalAdminReportsQuery,
} = RentalApi;

// Explicit export so Vite/Rollup can resolve the lazy hook at build time.
export const useLazyGetRentalSettingsQuery =
  RentalApi.useLazyGetRentalSettingsQuery;
