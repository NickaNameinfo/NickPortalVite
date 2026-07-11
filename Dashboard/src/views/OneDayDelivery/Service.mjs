import { createApi } from "@reduxjs/toolkit/query/react";
import { createBaseQuery } from "../../utils/baseQuery.mjs";

const axiosBaseQuery = createBaseQuery();

function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value && value !== "all") search.set(key, value);
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export const OneDayApi = createApi({
  reducerPath: "OneDayApi",
  baseQuery: axiosBaseQuery,
  tagTypes: ["OneDaySettings", "OneDayProducts", "OneDayEmployees", "OneDayOrders", "OneDayPayments"],
  endpoints: (builder) => ({
    getOneDaySettings: builder.query({
      query: (storeId) => ({ url: `/one-day/settings/${storeId}`, method: "GET" }),
      providesTags: (result, error, storeId) => [
        { type: "OneDaySettings", id: storeId },
      ],
    }),
    updateOneDaySettings: builder.mutation({
      query: ({ storeId, ...body }) => ({
        url: `/one-day/settings/${storeId}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (result, error, { storeId }) => [
        { type: "OneDaySettings", id: storeId },
      ],
    }),
    createOneDaySettings: builder.mutation({
      query: (body) => ({
        url: `/one-day/settings`,
        method: "POST",
        body,
      }),
      invalidatesTags: (result, error, body) => [
        { type: "OneDaySettings", id: body?.storeId },
      ],
    }),
    getOneDayProducts: builder.query({
      query: (storeId) => ({ url: `/one-day/products/${storeId}`, method: "GET" }),
      providesTags: ["OneDayProducts"],
    }),
    getOneDayEmployees: builder.query({
      query: ({ storeId, trashed }) => ({
        url: `/one-day/employees/${storeId}${trashed ? "?trashed=1" : ""}`,
        method: "GET",
      }),
      providesTags: ["OneDayEmployees"],
    }),
    createOneDayEmployee: builder.mutation({
      query: (body) => ({ url: `/one-day/employees`, method: "POST", body }),
      invalidatesTags: ["OneDayEmployees"],
    }),
    updateOneDayEmployee: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/one-day/employees/${id}`, method: "PUT", body }),
      invalidatesTags: ["OneDayEmployees"],
    }),
    trashOneDayEmployee: builder.mutation({
      query: (id) => ({ url: `/one-day/employees/${id}`, method: "DELETE" }),
      invalidatesTags: ["OneDayEmployees"],
    }),
    toggleEmployeeDuty: builder.mutation({
      query: ({ id, isOnDuty }) => ({
        url: `/one-day/employees/${id}/duty`,
        method: "PATCH",
        body: { isOnDuty },
      }),
      invalidatesTags: ["OneDayEmployees"],
    }),
    getOneDayOverview: builder.query({
      query: (storeId) => ({ url: `/one-day/overview/${storeId}`, method: "GET" }),
    }),
    getOneDayOrders: builder.query({
      query: ({ storeId, status, period }) => ({
        url: `/one-day/orders/${storeId}${buildQuery({ status, period })}`,
        method: "GET",
      }),
      providesTags: ["OneDayOrders"],
    }),
    assignOneDayOrder: builder.mutation({
      query: ({ orderId, employeeId }) => ({
        url: `/one-day/orders/${orderId}/assign`,
        method: "PATCH",
        body: { employeeId },
      }),
      invalidatesTags: ["OneDayOrders"],
    }),
    updateOneDayOrderStatus: builder.mutation({
      query: ({ orderId, status, note }) => ({
        url: `/one-day/orders/${orderId}/status`,
        method: "PATCH",
        body: { status, note },
      }),
      invalidatesTags: ["OneDayOrders"],
    }),
    sendDeliveryOtp: builder.mutation({
      query: (orderId) => ({
        url: `/one-day/orders/${orderId}/send-otp`,
        method: "POST",
      }),
    }),
    completeOneDayOrder: builder.mutation({
      query: ({ orderId, ...body }) => ({
        url: `/one-day/orders/${orderId}/complete-store`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["OneDayOrders"],
    }),
    trackOneDayOrder: builder.query({
      query: (orderId) => ({ url: `/one-day/orders/${orderId}/track`, method: "GET" }),
    }),
    getLiveTracking: builder.query({
      query: (storeId) => ({ url: `/one-day/tracking/${storeId}/live`, method: "GET" }),
    }),
    getOneDayReports: builder.query({
      query: ({ storeId, period, from }) => ({
        url: `/one-day/reports/${storeId}?period=${period || "month"}${from ? `&from=${from}` : ""}`,
        method: "GET",
      }),
    }),
    getOneDayAdminReports: builder.query({
      query: ({ period, from }) => ({
        url: `/one-day/reports/admin/all?period=${period || "month"}${from ? `&from=${from}` : ""}`,
        method: "GET",
      }),
    }),
    quoteOneDayDelivery: builder.mutation({
      query: (body) => ({ url: `/one-day/orders/quote`, method: "POST", body }),
    }),
    getOneDayPaymentHistory: builder.query({
      query: ({ storeId, refundStatus, period }) => ({
        url: `/one-day/payments/${storeId}${buildQuery({ refundStatus, period })}`,
        method: "GET",
      }),
      providesTags: ["OneDayPayments"],
    }),
    updateOneDayRefundStatus: builder.mutation({
      query: ({ orderId, ...body }) => ({
        url: `/one-day/payments/${orderId}/refund`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["OneDayPayments", "OneDayOrders"],
    }),
  }),
});

export const {
  useGetOneDaySettingsQuery,
  useLazyGetOneDaySettingsQuery,
  useUpdateOneDaySettingsMutation,
  useCreateOneDaySettingsMutation,
  useGetOneDayProductsQuery,
  useGetOneDayEmployeesQuery,
  useCreateOneDayEmployeeMutation,
  useUpdateOneDayEmployeeMutation,
  useTrashOneDayEmployeeMutation,
  useToggleEmployeeDutyMutation,
  useGetOneDayOverviewQuery,
  useGetOneDayOrdersQuery,
  useAssignOneDayOrderMutation,
  useUpdateOneDayOrderStatusMutation,
  useSendDeliveryOtpMutation,
  useCompleteOneDayOrderMutation,
  useTrackOneDayOrderQuery,
  useGetLiveTrackingQuery,
  useGetOneDayReportsQuery,
  useGetOneDayAdminReportsQuery,
  useQuoteOneDayDeliveryMutation,
  useGetOneDayPaymentHistoryQuery,
  useUpdateOneDayRefundStatusMutation,
} = OneDayApi;
