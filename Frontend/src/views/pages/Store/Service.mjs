import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { infoData } from "../../../configData";
import { prepareHeaders, isAuthenticated } from "../../../utils/authHelper.mjs";

const axiosBaseQuery = fetchBaseQuery({
  baseUrl: infoData.baseApi,
  credentials: "include",
  prepareHeaders: (headers, api) => prepareHeaders(headers, api),
});

export const StoreApi = createApi({
  reducerPath: "StoreApi",
  baseQuery: axiosBaseQuery,
  tagTypes: ["CustomerRentals", "RentalBooking"],
  endpoints: (builder) => ({
    getStoresProductByID: builder.query({
      query: ({ id, page = 1, limit = 20 } = {}) => ({
        url: `/store/product/getAllProductById/${id}`,
        method: "GET",
        params: { page, limit },
      }),
    }),
    getStores: builder.query({
      query: ({ page = 1, limit = 20 } = {}) => ({
        url: `/store/list`,
        params: {
          currentLocation: localStorage.getItem('latitude') + ',' + localStorage.getItem('longitude'),
          page,
          limit,
        },
        method: "GET",
      }),
    }),
    addStore: builder.mutation({
      query: (body) => ({
        url: `/store/create`,
        method: "POST",
        body,
      }),
    }),
    getStoresById: builder.query({
      query: (id) => ({
        url: `/store/list/${id}`,
        params: {
          currentLocation: localStorage.getItem('latitude') + ',' + localStorage.getItem('longitude')
        },
        method: "GET",
      }),
    }),
    getStoresByIds: builder.mutation({
      query: (body) => ({
        url: `/store/public/by-ids`,
        method: "POST",
        body,
      }),
    }),
    getCartByProductId: builder.query({
      query: (body) => ({
        url: `/cart/list/${body?.id}/${body?.productId}`,
        method: "GET",
      }),
    }),
    getCartByOrderId: builder.query({
      query: (id) => ({
        url: `/cart/list/${id}`,
        method: "GET",
      }),
    }),
    getOrderByOrderId: builder.query({
      query: (id) => ({
        url: `/order/list/${id}`,
        method: "GET",
      }),
    }),
    addCart: builder.mutation({
      query: (body) => ({
        url: `/cart/create`,
        method: "POST",
        body,
      }),
    }),
    addOrder: builder.mutation({
      query: (body) => ({
        url: `/order/create`,
        method: "POST",
        body,
      }),
    }),
    addOrderlist: builder.mutation({
      query: (body) => ({
        url: `/payment/orderlist`,
        method: "POST",
        body,
      }),
    }),
    addPyament: builder.mutation({
      query: (body) => ({
        url: `/payment/orders`,
        method: "POST",
        body,
      }),
    }),
    updateCart: builder.mutation({
      query: (body) => ({
        url: `/cart/update/${body?.orderId}/${body?.productId}`,
        method: "POST",
        body,
      }),
    }),
    deleteCartItem: builder.mutation({
      query: (body) => ({
        url: `/cart/delete/${body?.orderId}/${body?.productId}`,
        method: "DELETE",
        body,
      }),
    }),
    getStoresByCategory: builder.query({
      query: ({ id, page = 1, limit = 20 } = {}) => ({
        url: `/store/filterByCategory`,
        params: {
          categoryIds: id,
          currentLocation: localStorage.getItem('latitude') + ',' + localStorage.getItem('longitude'),
          page,
          limit,
        },
        method: "GET",
      }),
    }),
    getStoresByFilters: builder.query({
      query: ({ query, page = 1, limit = 20 } = {}) => ({
        url: `/store/getAllStoresByFilters`,
        params: {
          search: query,
          currentLocation: localStorage.getItem('latitude') + ',' + localStorage.getItem('longitude'),
          page,
          limit,
        },
        method: "GET",
      }),
    }),
    getStoresByPaymentType: builder.query({
      query: ({ query, page = 1, limit = 20 } = {}) => ({
        url: `/store/getAllStoresByFilters`,
        params: {
          paymentModes: query,
          currentLocation: localStorage.getItem('latitude') + ',' + localStorage.getItem('longitude'),
          page,
          limit,
        },
        method: "GET",
      }),
    }),
    getStoresByOpenStore: builder.query({
      query: (query) => ({
        url: `/store/getOpenStores`,
        params: {
          currentLocation: localStorage.getItem('latitude') + ',' + localStorage.getItem('longitude')
        },
        method: "GET",
      }),
    }),
    updateProduct: builder.mutation({
      query: (body) => ({
        url: `/product/update`,
        method: "POST",
        body,
      }),
    }),
    addAddress: builder.mutation({
      query: (body) => ({
        url: `/address/create`,
        method: "POST",
        body,
      }),
    }),
    updateAddress: builder.mutation({
      query: (body) => ({
        url: `/address/update/${body?.id}`,
        method: "POST",
        body,
      }),
    }),
    deleteAddress: builder.mutation({
      query: (body) => ({
        url: `/address/delete/${body?.id}`,
        method: "DELETE",
      }),
    }),
    getAddressesByCustId: builder.query({
      query: (custId) => ({
        url: `/address/list/${custId}`,
        method: "GET",
      }),
    }),
    // Product Feedback endpoints
    addProductFeedback: builder.mutation({
      query: (body) => ({
        url: `/productFeedback/create`,
        method: "POST",
        body,
      }),
    }),
    getProductFeedbackById: builder.query({
      query: (id) => ({
        url: `/productFeedback/list/${id}`,
        method: "GET",
      }),
    }),
    updateProductFeedback: builder.mutation({
      query: (body) => ({
        url: `/productFeedback/update`,
        method: "POST",
        body,
      }),
    }),
    deleteProductFeedback: builder.mutation({
      query: (id) => ({
        url: `/productFeedback/delete/${id}`,
        method: "DELETE",
      }),
    }),
    /**
     * Shiprocket proxy (credentials live on backend)
     */
    shiprocketServiceability: builder.query({
      query: (params) => ({
        // fetchBaseQuery may ignore `params` in some setups; build querystring explicitly
        url: `/shiprocket/courier/serviceability?${new URLSearchParams(
          Object.entries(params || {}).reduce((acc, [k, v]) => {
            if (v !== undefined && v !== null && String(v) !== "") acc[k] = String(v);
            return acc;
          }, {})
        ).toString()}`,
        method: "GET",
      }),
    }),
    shiprocketCreateOrderAdhoc: builder.mutation({
      query: (body) => ({
        url: `/shiprocket/orders/create/adhoc`,
        method: "POST",
        body,
      }),
    }),
    shiprocketAssignAwb: builder.mutation({
      query: (body) => ({
        url: `/shiprocket/courier/assign/awb`,
        method: "POST",
        body,
      }),
    }),
    shiprocketGeneratePickup: builder.mutation({
      query: (body) => ({
        url: `/shiprocket/courier/generate/pickup`,
        method: "POST",
        body,
      }),
    }),
    shiprocketGenerateManifest: builder.mutation({
      query: (body) => ({
        url: `/shiprocket/manifests/generate`,
        method: "POST",
        body,
      }),
    }),
    shiprocketPrintManifest: builder.mutation({
      query: (body) => ({
        url: `/shiprocket/manifests/print`,
        method: "POST",
        body,
      }),
    }),
    shiprocketGenerateLabel: builder.mutation({
      query: (body) => ({
        url: `/shiprocket/courier/generate/label`,
        method: "POST",
        body,
      }),
    }),
    shiprocketPrintInvoice: builder.mutation({
      query: (body) => ({
        url: `/shiprocket/orders/print/invoice`,
        method: "POST",
        body,
      }),
    }),
    shiprocketTrackAwb: builder.query({
      query: (awb) => ({
        url: `/shiprocket/courier/track/awb/${awb}`,
        method: "GET",
      }),
    }),
    getOneDayProducts: builder.query({
      query: (storeId) => ({
        url: `/one-day/products/public/${storeId}`,
        method: "GET",
      }),
    }),
    getOneDaySettings: builder.query({
      query: (storeId) => ({
        url: `/one-day/settings/${storeId}`,
        method: "GET",
      }),
    }),
    quoteOneDayDelivery: builder.mutation({
      query: (body) => ({
        url: `/one-day/orders/quote`,
        method: "POST",
        body,
      }),
    }),
    trackOneDayOrder: builder.query({
      query: (orderId) => ({
        url: `/one-day/orders/${orderId}/track`,
        method: "GET",
      }),
    }),
    cancelOneDayOrder: builder.mutation({
      query: ({ orderId, reason }) => ({
        url: `/one-day/orders/${orderId}/cancel`,
        method: "PATCH",
        body: reason ? { reason } : {},
      }),
    }),
    requestOneDayRefund: builder.mutation({
      query: ({ orderId, reason }) => ({
        url: `/one-day/orders/${orderId}/request-refund`,
        method: "POST",
        body: reason ? { reason } : {},
      }),
    }),
    cancelCustomerOrder: builder.mutation({
      query: ({ orderId, reason, requestRefund }) => ({
        url: `/order/${orderId}/cancel`,
        method: "PATCH",
        body: {
          ...(reason ? { reason } : {}),
          ...(requestRefund === false ? { requestRefund: false } : {}),
        },
      }),
    }),
    requestOrderRefund: builder.mutation({
      query: ({ orderId, reason }) => ({
        url: `/order/${orderId}/request-refund`,
        method: "POST",
        body: reason ? { reason } : {},
      }),
    }),
    getRentalCatalog: builder.query({
      query: (storeId) => ({
        url: `/rental/catalog/public/${storeId}`,
        method: "GET",
      }),
    }),
    getRentalSettings: builder.query({
      query: (storeId) => ({
        url: `/rental/settings/${storeId}`,
        method: "GET",
      }),
    }),
    quoteRentalBooking: builder.mutation({
      query: (body) => ({
        url: `/rental/bookings/quote`,
        method: "POST",
        body,
      }),
    }),
    createRentalBooking: builder.mutation({
      query: (body) => ({
        url: `/rental/bookings`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, body) => [
        { type: "CustomerRentals", id: body?.custId },
        "CustomerRentals",
        "RentalBooking",
      ],
    }),
    getCustomerRentals: builder.query({
      query: (custId) => ({
        url: `/rental/bookings/customer`,
        method: "GET",
        params: custId ? { custId } : undefined,
      }),
      providesTags: (_result, _error, custId) => [
        { type: "CustomerRentals", id: custId },
        "CustomerRentals",
      ],
    }),
    getRentalBooking: builder.query({
      query: (arg) => {
        const orderId = typeof arg === "object" ? arg.orderId : arg;
        const custId = typeof arg === "object" ? arg.custId : undefined;
        return {
          url: `/rental/booking/${orderId}`,
          method: "GET",
          params: custId ? { custId } : undefined,
        };
      },
      providesTags: (_result, _error, arg) => {
        const orderId = typeof arg === "object" ? arg.orderId : arg;
        return [{ type: "RentalBooking", id: orderId }];
      },
    }),
    cancelRentalBooking: builder.mutation({
      query: ({ orderId, reason, custId }) => ({
        url: `/rental/bookings/${orderId}/cancel`,
        method: "PATCH",
        body: {
          ...(reason ? { reason } : {}),
          ...(custId ? { custId } : {}),
        },
      }),
      invalidatesTags: (_result, _error, { orderId, custId }) => [
        { type: "RentalBooking", id: orderId },
        { type: "CustomerRentals", id: custId },
        "CustomerRentals",
      ],
    }),
    requestRentalReturn: builder.mutation({
      query: ({ orderId, note, custId }) => ({
        url: `/rental/bookings/${orderId}/return-request`,
        method: "PATCH",
        body: {
          ...(note ? { note } : {}),
          ...(custId ? { custId } : {}),
        },
      }),
      invalidatesTags: (_result, _error, { orderId, custId }) => [
        { type: "RentalBooking", id: orderId },
        { type: "CustomerRentals", id: custId },
        "CustomerRentals",
      ],
    }),
    confirmRentalHandover: builder.mutation({
      query: ({ orderId, custId }) => ({
        url: `/rental/bookings/${orderId}/confirm-handover`,
        method: "PATCH",
        body: custId ? { custId } : {},
      }),
      invalidatesTags: (_result, _error, { orderId, custId }) => [
        { type: "RentalBooking", id: orderId },
        { type: "CustomerRentals", id: custId },
        "CustomerRentals",
      ],
    }),
    quoteRentalExtension: builder.mutation({
      query: ({ orderId, newEndAt }) => ({
        url: `/rental/bookings/${orderId}/extend/quote`,
        method: "POST",
        body: { newEndAt },
      }),
    }),
    extendRentalBooking: builder.mutation({
      query: ({ orderId, ...body }) => ({
        url: `/rental/bookings/${orderId}/extend`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_result, _error, { orderId, custId }) => [
        { type: "RentalBooking", id: orderId },
        { type: "CustomerRentals", id: custId },
        "CustomerRentals",
      ],
    }),
  }),
});

export const {
  useGetStoresProductByIDQuery,
  useGetStoresQuery,
  useAddCartMutation,
  useDeleteCartItemMutation,
  useGetCartByOrderIdQuery,
  useGetCartByProductIdQuery,
  useUpdateCartMutation,
  useGetStoresByIdQuery,
  useGetStoresByIdsMutation,
  useGetStoresByCategoryQuery,
  useGetStoresByFiltersQuery,
  useGetStoresByPaymentTypeQuery,
  useGetStoresByOpenStoreQuery,
  useAddOrderMutation,
  useAddStoreMutation,
  useGetOrderByOrderIdQuery,
  useUpdateAddressMutation,
  useGetAddressesByCustIdQuery,
  useAddAddressMutation,
  useAddOrderlistMutation,
  useAddPyamentMutation,
  useUpdateProductMutation,
  useAddProductFeedbackMutation,
  useGetProductFeedbackByIdQuery,
  useUpdateProductFeedbackMutation,
  useDeleteProductFeedbackMutation,
  useShiprocketServiceabilityQuery,
  useShiprocketCreateOrderAdhocMutation,
  useShiprocketAssignAwbMutation,
  useShiprocketGeneratePickupMutation,
  useShiprocketGenerateManifestMutation,
  useShiprocketPrintManifestMutation,
  useShiprocketGenerateLabelMutation,
  useShiprocketPrintInvoiceMutation,
  useShiprocketTrackAwbQuery,
  useLazyShiprocketTrackAwbQuery,
} = StoreApi;
export const { endpoints } = StoreApi;

export const {
  useLazyGetStoresQuery,
  useLazyGetStoresByCategoryQuery,
  useLazyGetStoresByFiltersQuery,
  useLazyGetStoresByPaymentTypeQuery,
  useLazyGetStoresProductByIDQuery,
  useLazyShiprocketServiceabilityQuery,
  useGetOneDayProductsQuery,
  useLazyGetOneDayProductsQuery,
  useGetOneDaySettingsQuery,
  useLazyGetOneDaySettingsQuery,
  useQuoteOneDayDeliveryMutation,
  useTrackOneDayOrderQuery,
  useLazyTrackOneDayOrderQuery,
  useCancelOneDayOrderMutation,
  useRequestOneDayRefundMutation,
  useCancelCustomerOrderMutation,
  useRequestOrderRefundMutation,
  useGetRentalCatalogQuery,
  useGetRentalSettingsQuery,
  useLazyGetRentalSettingsQuery,
  useQuoteRentalBookingMutation,
  useCreateRentalBookingMutation,
  useGetCustomerRentalsQuery,
  useGetRentalBookingQuery,
  useCancelRentalBookingMutation,
  useConfirmRentalHandoverMutation,
  useRequestRentalReturnMutation,
  useQuoteRentalExtensionMutation,
  useExtendRentalBookingMutation,
} = StoreApi;
