import { createSlice } from "@reduxjs/toolkit";
import { readShoppingDeliveryMode, writeShoppingDeliveryMode } from "../../utils/shoppingMode.mjs";

export type ShoppingDeliveryMode = "standard" | "oneday";

export interface GlobalConfigState {
  isOpenRegister?: boolean;
  /** Keeps Register mounted after CRM submit so the thank-you modal can show */
  isOpenRegisterSuccessModal?: boolean;
  isOpenLogin?: boolean;
  isOpenForget?: boolean;
  currentloginDetails?: any;
  onRefreshCart?: boolean;
  globalSearch?: string;
  globalCategorySearch?: any;
  gloablSearchByPayment?: any;
  onSearchOpenStore?: boolean;
  storeList?: any;
  isProductDetailsModalOpen?: any;
  isOpenCartModal: {
    isOpen: false,
    item: null,
    qty: 0,
    type: "Product",
  }; 
  isOpenOrderModal: any;
  isSideBarExpand:boolean;
  shoppingDeliveryMode: ShoppingDeliveryMode;
}

const initialState: GlobalConfigState = {
  isOpenRegister: false,
  isOpenRegisterSuccessModal: false,
  isOpenLogin: false,
  isOpenForget: false,
  currentloginDetails: null,
  onRefreshCart: false,
  globalCategorySearch: null,
  gloablSearchByPayment: null,
  onSearchOpenStore: false,
  storeList: null,
  isProductDetailsModalOpen: {
    isOpen: false,
    item: null,
  },
  isOpenCartModal: {
    isOpen: false,
    item: null,
    qty: 0,
    type: "Product",
  },
  isOpenOrderModal: false,
  isSideBarExpand : false,
  shoppingDeliveryMode: readShoppingDeliveryMode(),
};

const globalConfigSlice = createSlice({
  name: "global-config",
  initialState,
  reducers: {
    onOpenResigter: (state, action) => {
      state.isOpenRegister = action.payload;
    },
    onOpenRegisterSuccessModal: (state, action) => {
      state.isOpenRegisterSuccessModal = action.payload;
    },
    onOpenLogin: (state, action) => {
      state.isOpenLogin = action.payload;
    },
    onOpenForget: (state, action) => {
      state.isOpenForget = action.payload;
    },
    updateLoginDetails: (state, action) => {
      state.currentloginDetails = action.payload;
    },
    onRefreshCart: (state, action) => {
      state.onRefreshCart = action.payload;
    },
    onSearchGlobal: (state, action) => {
      state.globalSearch = action.payload;
    },
    onGlobalCategorySearch: (state, action) => {
      state.globalCategorySearch = action.payload;
    },
    onGlobalPaymentSearch: (state, action) => {
      state.gloablSearchByPayment = action.payload;
    },
    onUpdateOpenStore: (state, action) => {
      state.onSearchOpenStore = action.payload;
    },
    onUpdateStoreList: (state, action) => {
      state.storeList = action?.payload;
    },
    onUpdateProductDetailsModal: (state, action) => {
      state.isProductDetailsModalOpen = action?.payload;
    },
    onUpdateCartModal: (state, action) => {
      state.isOpenCartModal = action?.payload;
    },
    onUpdateOrderModal: (state, action) => {
      state.isOpenOrderModal = action?.payload;
    },
    onUpdateSidebarExpand: (state, action) => {
      state.isSideBarExpand = action?.payload;
    },
    setShoppingDeliveryMode: (state, action) => {
      const mode: ShoppingDeliveryMode =
        action.payload === "oneday" ? "oneday" : "standard";
      state.shoppingDeliveryMode = mode;
      writeShoppingDeliveryMode(mode);
    },
    onResetModals: (state) => {
      state.isProductDetailsModalOpen = {
        isOpen: false,
        item: null,
      };
      state.isOpenCartModal = {
        isOpen: false,
        item: null,
        qty: 0,
        type: "Product",
      };
      state.isOpenOrderModal = false;
    },
  },
});

export const {
  onOpenResigter,
  onOpenRegisterSuccessModal,
  onOpenLogin,
  onOpenForget,
  updateLoginDetails,
  onRefreshCart,
  onSearchGlobal,
  onGlobalCategorySearch,
  onGlobalPaymentSearch,
  onUpdateOpenStore,
  onUpdateStoreList,
  onUpdateProductDetailsModal,
  onUpdateCartModal,
  onUpdateOrderModal,
  onResetModals,
  onUpdateSidebarExpand,
  setShoppingDeliveryMode,
} = globalConfigSlice.actions;
export default globalConfigSlice.reducer;
 