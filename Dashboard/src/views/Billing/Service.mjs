import { createApi } from "@reduxjs/toolkit/query/react";
import { createBaseQuery } from "../../utils/baseQuery.mjs";

const axiosBaseQuery = createBaseQuery();
export const BillingApi = createApi({
  reducerPath: "Billing",
  baseQuery: axiosBaseQuery,
  tagTypes: ["Bills", "Expenses"],
  endpoints: (builder) => ({
    addBill: builder.mutation({
      query: (body) => ({
        url: `/billing/add`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Bills"],
    }),
    updateBill: builder.mutation({
      query: (body) => ({
        url: `/billing/update`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Bills"],
    }),
    getBills: builder.query({
      query: (id) => ({
        url: `/billing/getByStoreId/${id}`,
        method: "GET",
      }),
      providesTags: ["Bills"],
    }),
    getBillById: builder.query({
      query: (id) => ({
        url: `/billing/getById/${id}`,
        method: "GET",
      }),
    }),
    getStoreExpenses: builder.query({
      query: (storeId) => ({
        url: `/billing/expenses/store/${storeId}`,
        method: "GET",
      }),
      providesTags: ["Expenses"],
    }),
    addStoreExpense: builder.mutation({
      query: (body) => ({
        url: `/billing/expenses`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Expenses"],
    }),
    updateStoreExpense: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/billing/expenses/${id}`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Expenses"],
    }),
    deleteStoreExpense: builder.mutation({
      query: (id) => ({
        url: `/billing/expenses/${id}/delete`,
        method: "POST",
      }),
      invalidatesTags: ["Expenses"],
    }),
  }),
});

export const {
  useAddBillMutation,
  useUpdateBillMutation,
  useGetBillsQuery,
  useGetBillByIdQuery,
  useGetStoreExpensesQuery,
  useAddStoreExpenseMutation,
  useUpdateStoreExpenseMutation,
  useDeleteStoreExpenseMutation,
} = BillingApi;
export const { endpoints } = BillingApi;

