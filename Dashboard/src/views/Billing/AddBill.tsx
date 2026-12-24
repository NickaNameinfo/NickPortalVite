import { useNavigate } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import {
  Autocomplete,
  AutocompleteItem,
  Button,
  Card,
  CardBody,
  Chip,
  Divider,
  Image,
  Input,
  Checkbox,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@nextui-org/react";
import React from "react";
import { useAddBillMutation } from "./Service.mjs";
import { useGetStoresProductByIDQuery } from "../Store/Service.mjs";
import { useUpdateProductMutation } from "../Products/Service.mjs";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import {
  findMatchingVariantKey,
  formatVariantLabel,
  getUniqueVariantColors,
  getVariantColor,
  getVariantKeysForColor,
  getVariantSize,
  mapHasColors,
} from "../../utils/sizeVariantHelpers";
import {
  useGetAllInvoiceFormatsQuery,
  useGetStoreInvoiceFormatQuery,
  useGetVendorInvoiceFormatQuery,
} from "../InvoiceFormats/Service.mjs";
import InputNextUI from "../../Components/Common/Input/input";
import TeaxtareaNextUI from "../../Components/Common/Input/Textarea";
import { infoData } from "../../configData";
import { getAuthHeaders } from "../../utils/authHelper.mjs";
import { websocketClient } from "../../utils/websocketClient";
import BarcodeScanner from "../../Components/BarcodeScanner/BarcodeScanner";
import ErrorBoundary from "../../Components/BarcodeScanner/ErrorBoundary";
import { useHidBarcodeScanner } from "../../hooks/useHidBarcodeScanner";

interface SelectedProduct {
  id: number;
  name: string;
  photo?: string;
  price: number;
  quantity: number;
  /** Line-item discount percent (0–100) */
  discount: number;
  total: number;
  size?: string;
  weight?: string;
  productId?: number; // Store product ID to access product details
  productSku?: string;
  sizeUnitSizeMap?: Record<string, { color?: string; size?: string; unitSize: string; qty: string; price: string; discount: string; discountPer: string; total: string; grandTotal: string }>; // Store size pricing map
}

const lineTotal = (price: number, quantity: number, discountPercent = 0) => {
  const pct = Math.min(100, Math.max(0, discountPercent));
  const gross = price * quantity;
  return Math.max(0, gross - (gross * pct) / 100);
};

function catalogDiscountPercent(
  product: any,
  sizeData?: { discount?: string | number } | null
): number {
  const raw = sizeData?.discount ?? product?.discount ?? product?.discountPercent ?? 0;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(100, n);
}

function resolveProductSku(product: any): string {
  const sku = String(product?.productSku ?? "").trim();
  if (sku) return sku;
  const id = product?.id;
  return id != null ? `SKU-${id}` : "";
}

function resolveProductSearchText(storeProduct: any): string {
  const product = storeProduct?.product;
  if (!product) return "";
  const name = String(product.name ?? "").trim();
  const sku = resolveProductSku(product);
  return [name, sku, product.id].filter(Boolean).join(" ");
}

const AddBill = () => {
  const storeId = getCookie("storeId");
  const vendorId = getCookie("vendorId");
  const userId = storeId || vendorId || getCookie("id");
  const {
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      customerName: "",
      customerEmail: "",
      customerPhone: "",
      invoiceType: "Invoice",
      notes: "",
      invoiceFormatId: null,
      discount: 0,
      tax: 0,
      payCash: true,
      payOnline: false,
      cashAmount: "",
      onlineAmount: "",
    },
  });

  const navigate = useNavigate();
  const [addBill, { isLoading: isSubmitting }] = useAddBillMutation();
  const [updateProduct] = useUpdateProductMutation();
  const [selectedProducts, setSelectedProducts] = React.useState<
    SelectedProduct[]
  >([]);
  const [selectedProductId, setSelectedProductId] = React.useState<
    number | null
  >(null);

  // WebSocket state for barcode scanning
  const [isWebSocketConnected, setIsWebSocketConnected] = React.useState(false);
  const [lastScannedBarcode, setLastScannedBarcode] = React.useState<string | null>(null);

  const {
    data: productsData,
    refetch: refetchProducts,
  } = useGetStoresProductByIDQuery(Number(storeId), { skip: !storeId, refetchOnMountOrArgChange: true });

  const products = productsData?.data || [];

  // Fetch invoice formats
  const { data: allFormatsData } = useGetAllInvoiceFormatsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });

  // Get assigned format for store/vendor
  const { data: storeFormatData } = useGetStoreInvoiceFormatQuery(storeId || "", {
    skip: !storeId,
    refetchOnMountOrArgChange: true,
  });

  const { data: vendorFormatData } = useGetVendorInvoiceFormatQuery(vendorId || "", {
    skip: !vendorId,
    refetchOnMountOrArgChange: true,
  });

  // Get assigned format
  const assignedFormatId = React.useMemo(() => {
    if (storeFormatData?.data?.formatId) return storeFormatData.data.formatId;
    if (vendorFormatData?.data?.formatId) return vendorFormatData.data.formatId;
    return null; // No format assigned
  }, [storeFormatData, vendorFormatData]);

  // Get assigned format details for display
  const assignedFormat = React.useMemo(() => {
    if (!assignedFormatId) return null;
    return allFormatsData?.data?.find((f: any) => f.id === assignedFormatId);
  }, [assignedFormatId, allFormatsData]);

  // Get default format
  const defaultFormat = React.useMemo(() => {
    return allFormatsData?.data?.find((f: any) => f.isDefault);
  }, [allFormatsData]);

  // State for format selection type
  const [formatSelectionType, setFormatSelectionType] = React.useState<"assigned" | "default">(
    assignedFormatId ? "assigned" : "default"
  );

  // Get the selected format ID based on selection type
  const selectedFormatId = React.useMemo(() => {
    if (formatSelectionType === "assigned" && assignedFormatId) {
      return assignedFormatId;
    } else if (formatSelectionType === "default" && defaultFormat) {
      return defaultFormat.id;
    }
    return null;
  }, [formatSelectionType, assignedFormatId, defaultFormat]);

  // Get the selected format details for display
  const selectedFormat = React.useMemo(() => {
    if (!selectedFormatId) return null;
    return allFormatsData?.data?.find((f: any) => f.id === selectedFormatId);
  }, [selectedFormatId, allFormatsData]);

  // Set the invoice format ID in the form when selected format changes
  React.useEffect(() => {
    if (selectedFormatId) {
      setValue("invoiceFormatId", selectedFormatId);
    }
  }, [selectedFormatId, setValue]);

  const handleAddProduct = () => {
    if (!selectedProductId) return;

    const storeProduct = products.find((p: any) => p.id === selectedProductId);
    if (!storeProduct || !storeProduct.product) return;

    const product = storeProduct.product;

    // Parse sizeUnitSizeMap if it exists
    let sizeUnitSizeMap: Record<string, { color?: string; size?: string; unitSize: string; qty: string; price: string; discount: string; discountPer: string; total: string; grandTotal: string }> | undefined;
    if (product.sizeUnitSizeMap) {
      try {
        sizeUnitSizeMap = typeof product.sizeUnitSizeMap === 'string'
          ? JSON.parse(product.sizeUnitSizeMap)
          : product.sizeUnitSizeMap;
      } catch (e) {
        console.warn('Failed to parse sizeUnitSizeMap:', e);
        sizeUnitSizeMap = undefined;
      }
    }

    // Use store product price if available, otherwise use product total
    const productPrice = storeProduct.price || product.total || product.price || 0;
    const discount = catalogDiscountPercent(product);

    // Generate a unique ID for this product entry (allows same product with different sizes)
    const uniqueId = selectedProducts.length > 0
      ? Math.max(...selectedProducts.map(p => p.id)) + 1
      : storeProduct.id;

    const newProduct: SelectedProduct = {
      id: uniqueId,
      name: product.name,
      photo: product.photo,
      price: productPrice,
      quantity: 1,
      discount,
      total: lineTotal(productPrice, 1, discount),
      size: "",
      weight: "",
      productId: product.id,
      productSku: resolveProductSku(product),
      sizeUnitSizeMap: sizeUnitSizeMap,
    };

    setSelectedProducts([...selectedProducts, newProduct]);
    // Don't clear selectedProductId to allow adding same product multiple times with different sizes
    // setSelectedProductId(null);
  };

  const handleRemoveProduct = (productId: number) => {
    setSelectedProducts(
      selectedProducts.filter((p) => p.id !== productId)
    );
    // Clear last scanned barcode to allow re-scanning the same product
    setLastScannedBarcode(null);
  };

  const handleQuantityChange = (productId: number, quantity: number) => {
    const updatedProducts = selectedProducts.map((p) => {
      if (p.id === productId) {
        const newQuantity = Math.max(1, quantity);
        return {
          ...p,
          quantity: newQuantity,
          total: lineTotal(p.price, newQuantity, p.discount),
        };
      }
      return p;
    });
    setSelectedProducts(updatedProducts);
  };

  const handlePriceChange = (productId: number, price: number) => {
    const updatedProducts = selectedProducts.map((p) => {
      if (p.id === productId) {
        const newPrice = Math.max(0, price);
        return {
          ...p,
          price: newPrice,
          total: lineTotal(newPrice, p.quantity, p.discount),
        };
      }
      return p;
    });
    setSelectedProducts(updatedProducts);
  };

  const handleProductDiscountChange = (productId: number, discount: number) => {
    const updatedProducts = selectedProducts.map((p) => {
      if (p.id === productId) {
        const newDiscount = Math.min(100, Math.max(0, discount));
        return {
          ...p,
          discount: newDiscount,
          total: lineTotal(p.price, p.quantity, newDiscount),
        };
      }
      return p;
    });
    setSelectedProducts(updatedProducts);
  };

  const handleSizeChange = (productId: number, size: string) => {
    const updatedProducts = selectedProducts.map((p) => {
      if (p.id === productId) {
        let newPrice = p.price;
        let newDiscount = p.discount;
        let actualSizeKey = size.trim(); // Store the actual key from sizeUnitSizeMap

        // If size is selected and product has sizeUnitSizeMap, update price based on size
        if (size && size.trim() !== '' && p.sizeUnitSizeMap) {
          const matchingKey =
            findMatchingVariantKey(p.sizeUnitSizeMap, size) ||
            Object.keys(p.sizeUnitSizeMap).find(
              (key) => key.toLowerCase() === size.toLowerCase().trim()
            );

          if (matchingKey) {
            actualSizeKey = matchingKey; // Use the actual key from the map
            const sizeData = p.sizeUnitSizeMap[matchingKey];

            if (sizeData) {
              // Use the price from size data, or fallback to total/grandTotal if price not available
              const sizePrice = Number(sizeData.price) || Number(sizeData.total) || Number(sizeData.grandTotal) || 0;
              if (sizePrice > 0) {
                newPrice = sizePrice;
              }
              newDiscount = catalogDiscountPercent(null, sizeData);
            }
          }
        } else if (!size || size.trim() === '') {
          // If size is cleared, reset to original product price
          const storeProduct = products.find((sp: any) => sp.product?.id === p.productId);
          if (storeProduct && storeProduct.product) {
            newPrice = storeProduct.price || storeProduct.product.total || storeProduct.product.price || 0;
            newDiscount = catalogDiscountPercent(storeProduct.product);
          }
          actualSizeKey = ""; // Clear the size
        }

        return {
          ...p,
          size: actualSizeKey, // Store the actual key (preserving case from sizeUnitSizeMap)
          price: newPrice,
          discount: newDiscount,
          total: lineTotal(newPrice, p.quantity, newDiscount),
        };
      }
      return p;
    });
    setSelectedProducts(updatedProducts);
  };

  const handleColorChange = (productId: number, color: string) => {
    const product = selectedProducts.find((p) => p.id === productId);
    if (!product?.sizeUnitSizeMap) return;
    const keys = getVariantKeysForColor(product.sizeUnitSizeMap, color);
    if (!keys.length) return;
    const keepCurrent =
      product.size && keys.some((k) => k.toLowerCase() === product.size!.toLowerCase());
    handleSizeChange(productId, keepCurrent ? product.size! : keys[0]);
  };

  const handleWeightChange = (productId: number, weight: string) => {
    const updatedProducts = selectedProducts.map((p) => {
      if (p.id === productId) {
        return {
          ...p,
          weight: weight,
        };
      }
      return p;
    });
    setSelectedProducts(updatedProducts);
  };

  const sizeOptions = ["xs", "s", "m", "l", "xl", "xxl", "xxxl", "xxxxl"];

  // Handle barcode scanned - find and add product automatically
  const handleBarcodeScanned = React.useCallback((barcode: string) => {
    if (!barcode || barcode.trim() === '') return;

    const productIdToSearch = barcode.trim();
    setLastScannedBarcode(productIdToSearch);

    // Try to find in existing products
    const storeProduct = products.find((p: any) => {
      const product = p.product;
      const sku = resolveProductSku(product).toLowerCase();
      const skuBare = sku.replace(/^sku-/, "");
      const scanned = productIdToSearch.toLowerCase();
      return (
        product?.id?.toString() === productIdToSearch ||
        p.id?.toString() === productIdToSearch ||
        product?.slug?.toString() === productIdToSearch ||
        sku === scanned ||
        skuBare === scanned ||
        String(product?.barcode ?? "").toLowerCase() === scanned ||
        String(product?.productCode ?? "").toLowerCase() === scanned
      );
    });

    if (storeProduct && storeProduct.product) {
      // Auto-add product directly
      const product = storeProduct.product;

      // Parse sizeUnitSizeMap if it exists
      let sizeUnitSizeMap: Record<string, { color?: string; size?: string; unitSize: string; qty: string; price: string; discount: string; discountPer: string; total: string; grandTotal: string }> | undefined;
      if (product.sizeUnitSizeMap) {
        try {
          sizeUnitSizeMap = typeof product.sizeUnitSizeMap === 'string'
            ? JSON.parse(product.sizeUnitSizeMap)
            : product.sizeUnitSizeMap;
        } catch (e) {
          console.warn('Failed to parse sizeUnitSizeMap:', e);
          sizeUnitSizeMap = undefined;
        }
      }

      const productPrice = storeProduct.price || product.total || product.price || 0;
      const discount = catalogDiscountPercent(product);

      setSelectedProducts(prev => {
        const uniqueId = prev.length > 0
          ? Math.max(...prev.map(p => p.id)) + 1
          : storeProduct.id;

        const newProduct: SelectedProduct = {
          id: uniqueId,
          name: product.name,
          photo: product.photo,
          price: productPrice,
          quantity: 1,
          discount,
          total: lineTotal(productPrice, 1, discount),
          size: "",
          weight: "",
          productId: product.id,
          productSku: resolveProductSku(product),
          sizeUnitSizeMap: sizeUnitSizeMap,
        };

        return [...prev, newProduct];
      });

      // Show success feedback
      console.log(`✅ Product added: ${product.name}`);
      // Clear last scanned barcode after a short delay to allow re-scanning
      setTimeout(() => {
        setLastScannedBarcode(null);
      }, 1000);
    } else {
      // Try to fetch product by ID from API
      const fetchProductById = async () => {
        try {
          const headers = getAuthHeaders();
          const response = await fetch(
            `${infoData.baseApi}/product/getProductById/${productIdToSearch}`,
            { headers }
          );

          if (response.ok) {
            const productData = await response.json();
            if (productData.success && productData.data) {
              // Product found, but need to find matching store product
              const matchingStoreProduct = products.find((p: any) =>
                p.product?.id === productData.data.id
              );

              if (matchingStoreProduct) {
                // Auto-add product directly
                const product = matchingStoreProduct.product;

                let sizeUnitSizeMap: Record<string, any> | undefined;
                if (product.sizeUnitSizeMap) {
                  try {
                    sizeUnitSizeMap = typeof product.sizeUnitSizeMap === 'string'
                      ? JSON.parse(product.sizeUnitSizeMap)
                      : product.sizeUnitSizeMap;
                  } catch (e) {
                    sizeUnitSizeMap = undefined;
                  }
                }

                const productPrice = matchingStoreProduct.price || product.total || product.price || 0;
                const discount = catalogDiscountPercent(product);

                setSelectedProducts(prev => {
                  const uniqueId = prev.length > 0
                    ? Math.max(...prev.map(p => p.id)) + 1
                    : matchingStoreProduct.id;

                  const newProduct: SelectedProduct = {
                    id: uniqueId,
                    name: product.name,
                    photo: product.photo,
                    price: productPrice,
                    quantity: 1,
                    discount,
                    total: lineTotal(productPrice, 1, discount),
                    size: "",
                    weight: "",
                    productId: product.id,
                    productSku: resolveProductSku(product),
                    sizeUnitSizeMap: sizeUnitSizeMap,
                  };

                  return [...prev, newProduct];
                });
                console.log(`✅ Product added: ${product.name}`);
                // Clear last scanned barcode after a short delay to allow re-scanning
                setTimeout(() => {
                  setLastScannedBarcode(null);
                }, 1000);
              } else {
                console.warn(`Product ${productIdToSearch} found but not in store products`);
                alert(`Product found but not available in your store: ${productData.data.name}`);
              }
            } else {
              console.warn(`Product not found: ${productIdToSearch}`);
              alert(`Product not found: ${productIdToSearch}`);
            }
          } else {
            console.warn(`Failed to fetch product: ${productIdToSearch}`);
            alert(`Failed to fetch product: ${productIdToSearch}`);
          }
        } catch (error) {
          console.error('Error fetching product:', error);
          alert(`Error fetching product: ${productIdToSearch}`);
        }
      };

      fetchProductById();
    }
  }, [products]);

  useHidBarcodeScanner(handleBarcodeScanned);

  // WebSocket connection for barcode scanning
  React.useEffect(() => {
    console.log('[AddBill] Setting up WebSocket connection...');
    
    // Connect to WebSocket server
    websocketClient.connect({
      onConnected: () => {
        console.log('[AddBill] WebSocket connected successfully');
        setIsWebSocketConnected(true);
      },
      onDisconnected: () => {
        console.log('[AddBill] WebSocket disconnected');
        setIsWebSocketConnected(false);
      },
      onBarcodeReceived: (barcode: string) => {
        console.log('[AddBill] ✅ Barcode received from WebSocket:', barcode);
        setLastScannedBarcode(barcode);
        // Call handleBarcodeScanned with the received barcode
        handleBarcodeScanned(barcode);
      },
      onError: (error) => {
        console.error('[AddBill] WebSocket error:', error);
        setIsWebSocketConnected(false);
      }
    });

    // Cleanup on unmount
    return () => {
      console.log('[AddBill] Cleaning up WebSocket connection');
      websocketClient.disconnect();
    };
  }, [handleBarcodeScanned]);

  const handleOpenScanner = () => {
    const scannerUrl = '/scan-product.html';
    window.open(scannerUrl, '_blank', 'width=600,height=800');
  };

  const calculateOriginalTotal = () => {
    return selectedProducts.reduce(
      (sum, product) => sum + product.price * product.quantity,
      0
    );
  };

  const calculateSubtotal = () => {
    return selectedProducts.reduce((sum, product) => sum + product.total, 0);
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    const discountPercent = watch("discount") || 0;
    const taxPercent = watch("tax") || 0;
    const discountAmount = (subtotal * discountPercent) / 100;
    const taxAmount = (subtotal * taxPercent) / 100;
    return subtotal - discountAmount + taxAmount;
  };

  const getDiscountAmount = () => {
    const subtotal = calculateSubtotal();
    const discountPercent = watch("discount") || 0;
    return (subtotal * discountPercent) / 100;
  };

  const getTaxAmount = () => {
    const subtotal = calculateSubtotal();
    const taxPercent = watch("tax") || 0;
    return (subtotal * taxPercent) / 100;
  };

  const payCash = watch("payCash");
  const payOnline = watch("payOnline");
  const billDiscount = watch("discount") || 0;
  const billTax = watch("tax") || 0;

  React.useEffect(() => {
    if (selectedProducts.length === 0) return;
    const payable = calculateTotal();
    if (payCash && !payOnline) {
      setValue("cashAmount", payable.toFixed(2));
    } else if (payOnline && !payCash) {
      setValue("onlineAmount", payable.toFixed(2));
    }
  }, [selectedProducts, payCash, payOnline, billDiscount, billTax]);

  const [totalDraft, setTotalDraft] = React.useState<string | null>(null);

  const applyDesiredTotal = (desiredTotal: number) => {
    const subtotal = calculateSubtotal();
    const taxPercent = Number(watch("tax") || 0);
    const taxAmount = (subtotal * taxPercent) / 100;

    if (subtotal <= 0) {
      setValue("discount", 0);
      return;
    }

    const maxTotal = subtotal + taxAmount;
    const minTotal = taxAmount;
    const clampedTotal = Math.min(maxTotal, Math.max(minTotal, desiredTotal));
    const discountAmount = subtotal + taxAmount - clampedTotal;
    const discountPercent = (discountAmount / subtotal) * 100;
    const rounded =
      Math.round(Math.min(100, Math.max(0, discountPercent)) * 100) / 100;
    setValue("discount", rounded, { shouldDirty: true, shouldValidate: true });
  };

  // Helper function to update product unitSize (size-specific or default)
  const updateProductUnitSize = async (productId: number, quantity: number, size?: string) => {
    try {
      // Fetch current product data with authentication
      const headers = getAuthHeaders();
      const productResponse = await fetch(
        `${infoData.baseApi}/product/getProductById/${productId}`,
        {
          method: 'GET',
          headers: headers,
        }
      );

      if (!productResponse.ok) {
        console.warn(`Failed to fetch product ${productId}. Status: ${productResponse.status}`);
        return;
      }

      const productResult = await productResponse.json();
      const product = productResult?.data;

      if (!product) {
        console.warn(`Product ${productId} not found`);
        return;
      }

      // Check if product has sizeUnitSizeMap and size is provided
      if (size && size.trim() !== '' && product.sizeUnitSizeMap) {
        try {
          // Parse sizeUnitSizeMap (handle both string and object formats)
          let sizeUnitSizeMap: Record<string, any>;
          if (typeof product.sizeUnitSizeMap === 'string') {
            try {
              sizeUnitSizeMap = JSON.parse(product.sizeUnitSizeMap);
            } catch (parseError) {
              console.warn(`Error parsing sizeUnitSizeMap string for product ${productId}:`, parseError);
              // Fall through to default flow
              sizeUnitSizeMap = {};
            }
          } else if (typeof product.sizeUnitSizeMap === 'object' && product.sizeUnitSizeMap !== null) {
            sizeUnitSizeMap = product.sizeUnitSizeMap;
          } else {
            console.warn(`Invalid sizeUnitSizeMap format for product ${productId}`);
            // Fall through to default flow
            sizeUnitSizeMap = {};
          }

          // Find matching size key (case-insensitive + color||size)
          const matchingSizeKey = findMatchingVariantKey(sizeUnitSizeMap, size);

          if (matchingSizeKey && sizeUnitSizeMap[matchingSizeKey]) {
            const sizeData = sizeUnitSizeMap[matchingSizeKey];
            let currentSizeUnitSize = 0;

            // Extract current unitSize from sizeData
            if (typeof sizeData === 'object' && sizeData !== null) {
              // Handle object format: { unitSize: "10", price: "100", ... }
              currentSizeUnitSize = Number(sizeData.unitSize) || 0;
            } else if (typeof sizeData === 'string') {
              // Handle string format (legacy)
              currentSizeUnitSize = Number(sizeData) || 0;
            } else if (typeof sizeData === 'number') {
              // Handle number format
              currentSizeUnitSize = sizeData;
            }

            // Validate stock availability
            if (currentSizeUnitSize <= 0) {
              console.warn(`Size ${size} (${matchingSizeKey}) has no stock available for product ${productId}`);
              return;
            }

            if (currentSizeUnitSize < quantity) {
              console.warn(`Insufficient stock for size ${size} (${matchingSizeKey}). Available: ${currentSizeUnitSize}, Requested: ${quantity}`);
              return;
            }

            const newSizeUnitSize = currentSizeUnitSize - quantity;

            // Update the size-specific unitSize in the map while preserving all other fields
            if (typeof sizeData === 'object' && sizeData !== null) {
              // Preserve all existing fields and update only unitSize
              const updatedSizeData = {
                ...sizeData,
                unitSize: newSizeUnitSize.toString(),
              };
              sizeUnitSizeMap[matchingSizeKey] = updatedSizeData;
            } else {
              // If sizeData is not an object, create a new object structure
              sizeUnitSizeMap[matchingSizeKey] = {
                unitSize: newSizeUnitSize.toString(),
                price: '',
                qty: '',
                discount: '',
                discountPer: '',
                total: '',
                grandTotal: '',
                name: product.name || "",
                photo: product.photo || "",
              };
            }

            // Update the product with modified sizeUnitSizeMap
            await updateProduct({
              id: productId,
              sizeUnitSizeMap: JSON.stringify(sizeUnitSizeMap),
            }).unwrap();

            console.log(`✅ Successfully updated product ${productId} size "${matchingSizeKey}" unitSize from ${currentSizeUnitSize} to ${newSizeUnitSize}`);
            return; // Exit early since we updated size-specific stock
          } else {
            console.warn(`Size "${size}" not found in sizeUnitSizeMap for product ${productId}. Available sizes: ${Object.keys(sizeUnitSizeMap).join(', ')}`);
            // Fall through to default flow
          }
        } catch (e) {
          console.warn(`Error processing sizeUnitSizeMap for product ${productId}:`, e);
          // Fall through to default flow
        }
      }

      // Default flow: Update main product unitSize (if no size or sizeUnitSizeMap doesn't exist)
      const currentUnitSize = Number(product.unitSize) || 0;

      if (currentUnitSize <= 0) {
        console.warn(`Product ${productId} has no stock available (unitSize: ${currentUnitSize})`);
        return;
      }

      if (currentUnitSize < quantity) {
        console.warn(`Insufficient stock for product ${productId}. Available: ${currentUnitSize}, Requested: ${quantity}`);
        return;
      }

      const newUnitSize = currentUnitSize - quantity;

      await updateProduct({
        id: productId,
        unitSize: newUnitSize.toString(),
      }).unwrap();

      console.log(`✅ Successfully updated product ${productId} unitSize from ${currentUnitSize} to ${newUnitSize}`);
    } catch (e) {
      console.error(`❌ Error updating product ${productId} unitSize:`, e);
      // Don't throw error as order was successful, but log for debugging
    }
  };

  const onSubmit = async (data: any) => {
    if (selectedProducts.length === 0) {
      alert("Please add at least one product to the bill");
      return;
    }

    const billData = {
      storeId: userId,
      customerName: data.customerName || "",
      customerEmail: data.customerEmail || "",
      customerPhone: data.customerPhone || "",
      invoiceType: data.invoiceType || "Invoice", // DC, Invoice, or Quotation
      invoiceFormatId: selectedFormatId,
      products: selectedProducts.map((p) => ({
        quantity: p.quantity,
        price: p.price,
        discount: p.discount ?? 0,
        discountPercent: p.discount ?? 0,
        total: p.total,
        size: p.size || "",
        weight: p.weight || "",
        name: p.name || "",
        productId: p.productId || "",
        productSku: p.productSku || "",
        photo: p.photo || "",
      })),
      subtotal: calculateSubtotal().toFixed(2),
      discount: (
        selectedProducts.reduce(
          (sum, p) => sum + (p.price * p.quantity - p.total),
          0
        ) + getDiscountAmount()
      ).toFixed(2),
      discountPercent: (data.discount || 0).toFixed(2), // Store percentage value
      tax: getTaxAmount().toFixed(2), // Tax amount calculated from percentage
      taxPercent: (data.tax || 0).toFixed(2), // Store percentage value
      total: calculateTotal().toFixed(2),
      originalAmount: calculateOriginalTotal().toFixed(2),
      paymentMethod: [
        data.payCash ? "Cash" : null,
        data.payOnline ? "Online" : null,
      ]
        .filter(Boolean)
        .join("+") || "Cash",
      cashAmount: (() => {
        const payable = calculateTotal();
        if (data.payCash && !data.payOnline && !Number(data.cashAmount)) {
          return payable.toFixed(2);
        }
        return data.payCash ? Number(data.cashAmount || 0).toFixed(2) : "0.00";
      })(),
      onlineAmount: (() => {
        const payable = calculateTotal();
        if (data.payOnline && !data.payCash && !Number(data.onlineAmount)) {
          return payable.toFixed(2);
        }
        return data.payOnline ? Number(data.onlineAmount || 0).toFixed(2) : "0.00";
      })(),
      paidAmount: (() => {
        const payable = calculateTotal();
        let cashAmt = data.payCash ? Number(data.cashAmount || 0) : 0;
        let onlineAmt = data.payOnline ? Number(data.onlineAmount || 0) : 0;
        if (data.payCash && !data.payOnline && cashAmt === 0) cashAmt = payable;
        if (data.payOnline && !data.payCash && onlineAmt === 0) onlineAmt = payable;
        return (cashAmt + onlineAmt).toFixed(2);
      })(),
      notes: data.notes || "",
    };

    try {
      const result = await addBill(billData).unwrap();

      // Update product unitSize (stock) for each product in the bill
      const updatePromises = selectedProducts.map(async (selectedProduct) => {
        try {
          // Find the original product data using productId (not the unique id)
          const storeProduct = products.find((p: any) => p.product?.id === selectedProduct.productId);
          if (!storeProduct || !storeProduct.product) {
            console.warn(`Product with productId ${selectedProduct.productId} not found in products list`);
            return;
          }
          const product = storeProduct.product;

          // Use the helper function to update stock (size-specific or default)
          await updateProductUnitSize(product.id, selectedProduct.quantity, selectedProduct.size);
        } catch (updateError: any) {
          console.error(`Error updating product ${selectedProduct.productId}:`, updateError);
          throw updateError; // Re-throw to handle in Promise.allSettled
        }
      });

      // Wait for all updates to complete (even if some fail)
      const updateResults = await Promise.allSettled(updatePromises);
      const failedUpdates = updateResults.filter(result => result.status === 'rejected').length;

      if (failedUpdates > 0) {
        console.warn(`${failedUpdates} product(s) failed to update stock`);
      }

      // Refetch products to reflect updated stock
      refetchProducts();

      alert(
        failedUpdates === 0
          ? "Bill created successfully and product stock updated!"
          : `Bill created successfully! ${selectedProducts.length - failedUpdates} product(s) stock updated. ${failedUpdates} product(s) failed to update.`
      );
      reset();
      setSelectedProducts([]);
      navigate("/Billing/List");
    } catch (error: any) {
      alert(
        error?.data?.message || "Failed to create bill. Please try again."
      );
    }
  };

  return (
    <div className="mx-2 my-4">
      <div className="flex justify-between items-center gap-2 mb-4">
        <h2 className="text-2xl font-bold">Add New Bill</h2>
        <div className="flex gap-2">
          <Button
            color="secondary"
            onClick={handleOpenScanner}
            size="md"
            variant="flat"
            startContent={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M3 3H7V7H3V3Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M17 3H21V7H17V3Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M3 17H7V21H3V17Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M17 17H21V21H17V17Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M7 7H17V17H7V7Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            }
          >
            {isWebSocketConnected ? "📱 Scanner Connected" : "Open Scanner"}
          </Button>
          <Button
            color="default"
            onClick={() => navigate("/Billing/List")}
            size="md"
            variant="flat"
          >
            Back to Bills
          </Button>
        </div>
      </div>

      <div className="mb-4 p-3 rounded-lg border bg-success-50 border-success-200 text-success-700">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-success"></div>
          <span className="text-sm font-medium">
            Hardware scanner ready — keep this page open and scan a product barcode
          </span>
        </div>
        <p className="mt-1 text-xs text-success-600">
          USB, Bluetooth, or 2.4GHz scanners that type like a keyboard work here. Camera scanner is optional.
        </p>
        {lastScannedBarcode && (
          <div className="mt-2 text-xs font-mono">
            Last scanned: {lastScannedBarcode}
          </div>
        )}
        {isWebSocketConnected && (
          <div className="mt-1 text-xs">Phone camera scanner also connected</div>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Left Column - Product Selection */}
          <div className="lg:col-span-2 space-y-4">
            {/* Barcode Scanner Section */}

            <Card>
              <CardBody>
                <h3 className="text-lg font-semibold mb-4">Select Products</h3>
                <div className="flex gap-2">
                  <div>
                    <ErrorBoundary>
                      <BarcodeScanner
                        onScanSuccess={handleBarcodeScanned}
                        onError={(error) => {
                          console.error('Scanner error:', error);
                        }}
                      />
                    </ErrorBoundary>
                  </div>
                  <div className="flex gap-2 mb-4 w-full">
                    <div className="flex-1">
                      <Autocomplete
                        label="Search and Select Product"
                        placeholder="Search by product name or code…"
                        selectedKey={
                          selectedProductId ? String(selectedProductId) : null
                        }
                        onSelectionChange={(key) => {
                          setSelectedProductId(key ? Number(key) : null);
                        }}
                        variant="faded"
                        size="sm"
                      >
                        {products.map((storeProduct: any) => {
                          const product = storeProduct.product;
                          if (!product) return null;

                          const displayPrice = storeProduct.price || product.total || product.price || 0;
                          const productCode = resolveProductSku(product);
                          const searchText = resolveProductSearchText(storeProduct);

                          return (
                            <AutocompleteItem
                              key={storeProduct.id}
                              value={storeProduct.id}
                              textValue={searchText}
                            >
                              <div className="flex items-center gap-2">
                                {product.photo && (
                                  <Image
                                    src={product.photo.startsWith('http') ? product.photo : `${infoData.baseApi}/${product.photo}`}
                                    alt={product.name}
                                    width={40}
                                    height={40}
                                    className="rounded"
                                  />
                                )}
                                <div>
                                  <p className="font-medium">{product.name}</p>
                                  <p className="text-sm text-default-500">
                                    {productCode ? (
                                      <>
                                        <span className="font-mono">{productCode}</span>
                                        <span> · </span>
                                      </>
                                    ) : null}
                                    ₹{displayPrice}
                                  </p>
                                </div>
                              </div>
                            </AutocompleteItem>
                          );
                        })}
                      </Autocomplete>
                    </div>
                    <Button
                      color="primary"
                      onClick={handleAddProduct}
                      isDisabled={!selectedProductId}
                      size="lg"
                    >
                      Add Product
                    </Button>
                    {selectedProductId && (
                      <Button
                        color="default"
                        variant="light"
                        onClick={() => setSelectedProductId(null)}
                        size="lg"
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                </div>


                {/* Selected Products Table */}
                {selectedProducts.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-md font-semibold mb-2">
                      Selected Products ({selectedProducts.length})
                    </h4>
                    <Table aria-label="Selected products table" removeWrapper>
                      <TableHeader>
                        <TableColumn>PRODUCT</TableColumn>
                        <TableColumn>COLOR / SIZE</TableColumn>
                        <TableColumn>WEIGHT</TableColumn>
                        <TableColumn>PRICE</TableColumn>
                        <TableColumn>QTY</TableColumn>
                        <TableColumn>DISCOUNT %</TableColumn>
                        <TableColumn>TOTAL</TableColumn>
                        <TableColumn>ACTION</TableColumn>
                      </TableHeader>
                      <TableBody>
                        {selectedProducts.map((product) => (
                          <TableRow key={product.id}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {product.photo && (
                                  <Image
                                    src={product.photo.startsWith('http') ? product.photo : `${infoData.baseApi}/${product.photo}`}
                                    alt={product.name}
                                    width={40}
                                    height={40}
                                    className="rounded object-contain"
                                  />
                                )}
                                <span className="font-medium">
                                  {product.name}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {(() => {
                                const map = product.sizeUnitSizeMap;
                                if (!map || Object.keys(map).length === 0) {
                                  return (
                                    <span className="text-default-400 text-xs">
                                      No sizes available
                                    </span>
                                  );
                                }

                                const hasColors = mapHasColors(map);
                                const colors = getUniqueVariantColors(map);
                                const selectedKey =
                                  product.size && product.size.trim() !== ""
                                    ? findMatchingVariantKey(map, product.size) ||
                                      Object.keys(map).find(
                                        (key) =>
                                          key.toLowerCase() ===
                                          product.size!.toLowerCase().trim()
                                      ) ||
                                      null
                                    : null;
                                const selectedColor = selectedKey
                                  ? getVariantColor(selectedKey, map[selectedKey])
                                  : colors[0] || "";
                                const sizeKeys =
                                  hasColors && selectedColor
                                    ? getVariantKeysForColor(map, selectedColor)
                                    : Object.keys(map);

                                return (
                                  <div className="flex flex-col gap-2 min-w-[220px]">
                                    {hasColors && (
                                      <div className="flex flex-wrap gap-1.5">
                                        {colors.map((color) => {
                                          const isSelected =
                                            selectedColor.trim().toLowerCase() ===
                                            color.trim().toLowerCase();
                                          return (
                                            <button
                                              key={color}
                                              type="button"
                                              onClick={() =>
                                                handleColorChange(product.id, color)
                                              }
                                              className={`
                                                px-2.5 py-1 rounded border-2 transition-all text-[11px] font-medium
                                                ${isSelected
                                                  ? "border-purple-600 bg-purple-50 text-purple-700"
                                                  : "border-dashed border-gray-300 bg-white text-gray-700 hover:border-gray-400"
                                                }
                                              `}
                                            >
                                              {color.toUpperCase()}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    )}
                                    <div className="flex flex-wrap gap-2">
                                      {sizeKeys.map((size) => {
                                        const isSelected =
                                          selectedKey?.toLowerCase() ===
                                          size.toLowerCase();
                                        const sizeData = map[size];
                                        const unitSize = sizeData?.unitSize || "";
                                        const price =
                                          Number(sizeData?.price) ||
                                          Number(sizeData?.total) ||
                                          Number(sizeData?.grandTotal) ||
                                          0;
                                        const sizeOnly = getVariantSize(size, sizeData);
                                        const sizeLabel = unitSize
                                          ? `${sizeOnly.toUpperCase()}: ${unitSize}`
                                          : sizeOnly.toUpperCase();
                                        const sizePrice =
                                          price > 0 ? `₹${price}` : "";

                                        return (
                                          <button
                                            key={size}
                                            type="button"
                                            onClick={() =>
                                              handleSizeChange(product.id, size)
                                            }
                                            className={`
                                            px-3 py-1.5 rounded border-2 transition-all text-xs font-medium
                                            ${isSelected
                                              ? "border-blue-600 bg-blue-50 text-blue-700"
                                              : "border-dashed border-gray-300 bg-white text-gray-700 hover:border-gray-400 hover:bg-gray-50"
                                            }
                                            min-w-[60px] text-center
                                          `}
                                          >
                                            <div className="flex flex-col items-center">
                                              <span>{sizeLabel}</span>
                                              {sizePrice && (
                                                <span className="text-[10px] mt-0.5">
                                                  {sizePrice}
                                                </span>
                                              )}
                                            </div>
                                          </button>
                                        );
                                      })}
                                    </div>
                                    {selectedKey ? (
                                      <span className="text-[10px] text-default-500">
                                        {formatVariantLabel(
                                          selectedKey,
                                          map[selectedKey]
                                        )}
                                      </span>
                                    ) : null}
                                  </div>
                                );
                              })()}
                            </TableCell>
                            <TableCell>
                              <Input
                                type="text"
                                value={product.weight || ""}
                                onChange={(e) =>
                                  handleWeightChange(
                                    product.id,
                                    e.target.value
                                  )
                                }
                                placeholder="Weight"
                                size="sm"
                                className="w-24"
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={String(product.price)}
                                onChange={(e) =>
                                  handlePriceChange(
                                    product.id,
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                                size="sm"
                                min="0"
                                step="0.01"
                                className="w-24"
                                key={`price-${product.id}-${product.price}`} // Force re-render when price changes
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={String(product.quantity)}
                                onChange={(e) =>
                                  handleQuantityChange(
                                    product.id,
                                    parseInt(e.target.value) || 1
                                  )
                                }
                                size="sm"
                                min="1"
                                className="w-20"
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={String(product.discount ?? 0)}
                                onChange={(e) =>
                                  handleProductDiscountChange(
                                    product.id,
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                                size="sm"
                                min="0"
                                max="100"
                                step="0.01"
                                className="w-24"
                                endContent={<span className="text-default-400 text-xs">%</span>}
                                aria-label="Product discount percent"
                              />
                            </TableCell>
                            <TableCell>
                              <span className="font-semibold">
                                ₹{product.total.toFixed(2)}
                              </span>
                            </TableCell>
                            <TableCell>
                              <Button
                                color="danger"
                                size="sm"
                                variant="light"
                                onClick={() => handleRemoveProduct(product.id)}
                              >
                                Remove
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardBody>
            </Card>
          </div>

          {/* Right Column - Customer Info & Summary */}
          <div className="space-y-4">
            {/* Customer Information */}
            <Card>
              <CardBody>
                <h3 className="text-lg font-semibold mb-4">
                  Customer Information
                </h3>
                <div className="space-y-3">
                  <Controller
                    name="customerName"
                    control={control}
                    render={({ field }) => (
                      <InputNextUI
                        label="Customer Name"
                        {...field}
                      />
                    )}
                  />
                  <Controller
                    name="customerEmail"
                    control={control}
                    render={({ field }) => (
                      <InputNextUI
                        label="Customer Email"
                        type="email"
                        {...field}
                      />
                    )}
                  />
                  <Controller
                    name="customerPhone"
                    control={control}
                    rules={{ required: "Customer phone is required" }}
                    render={({ field }) => (
                      <InputNextUI
                        label="Customer Phone"
                        type="tel"
                        isRequired
                        isInvalid={!!errors.customerPhone}
                        errorMessage={errors.customerPhone?.message}
                        {...field}
                      />
                    )}
                  />
                  
                  {/* Invoice Type Selection */}
                  <Controller
                    name="invoiceType"
                    control={control}
                    rules={{ required: "Invoice type is required" }}
                    defaultValue="Invoice"
                    render={({ field }) => (
                      <Select
                        label="Invoice Type"
                        placeholder="Select invoice type"
                        selectedKeys={field.value ? new Set([field.value]) : new Set(["Invoice"])}
                        onSelectionChange={(keys) => {
                          const selectedValue = Array.from(keys)[0] as string;
                          field.onChange(selectedValue);
                        }}
                        isRequired
                        isInvalid={!!errors.invoiceType}
                        errorMessage={errors.invoiceType?.message as string}
                        classNames={{
                          label: "group-data-[filled=true]:-translate-y-3",
                          trigger: [
                            "bg-transparent",
                            "border-1",
                            "text-default-500",
                            "transition-opacity",
                            "data-[hover=true]:bg-transparent",
                          ],
                        }}
                      >
                        <SelectItem key="DC" value="DC">
                          DC (Delivery Challan)
                        </SelectItem>
                        <SelectItem key="Invoice" value="Invoice">
                          Invoice
                        </SelectItem>
                        <SelectItem key="Quotation" value="Quotation">
                          Quotation
                        </SelectItem>
                      </Select>
                    )}
                  />
                  
                  {/* Invoice Format Selection */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-default-700">
                      Invoice Format
                    </label>
                    
                    {/* Format Type Selection */}
                    <div className="flex gap-4 mb-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="formatType"
                          value="assigned"
                          checked={formatSelectionType === "assigned"}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormatSelectionType("assigned");
                            }
                          }}
                          disabled={!assignedFormatId}
                          className="w-4 h-4 text-primary"
                        />
                        <span className={`text-sm ${!assignedFormatId ? 'text-default-400' : 'text-default-700'}`}>
                          Assigned Format
                        </span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="formatType"
                          value="default"
                          checked={formatSelectionType === "default"}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormatSelectionType("default");
                            }
                          }}
                          disabled={!defaultFormat}
                          className="w-4 h-4 text-primary"
                        />
                        <span className={`text-sm ${!defaultFormat ? 'text-default-400' : 'text-default-700'}`}>
                          Default Format
                        </span>
                      </label>
                    </div>

                    {/* Selected Format Display */}
                    {selectedFormat ? (
                      <div className="p-3 bg-default-50 rounded-lg border border-default-200">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium text-default-900">
                              {selectedFormat.name}
                            </p>
                            {selectedFormat.description && (
                              <p className="text-xs text-default-500 mt-1">
                                {selectedFormat.description}
                              </p>
                            )}
                            <p className="text-xs text-default-400 mt-1">
                              {formatSelectionType === "assigned" ? "Using assigned format" : "Using default format"}
                            </p>
                          </div>
                          {selectedFormat.isDefault && (
                            <Chip size="sm" color="warning" variant="flat">
                              Default
                            </Chip>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 bg-warning-50 rounded-lg border border-warning-200">
                        <p className="text-sm text-warning-700">
                          ⚠️ No invoice format available. Please contact admin to assign an invoice format.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </CardBody>
            </Card>

            {/* Bill Summary */}
            <Card>
              <CardBody>
                <h3 className="text-lg font-semibold mb-4">Bill Summary</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-default-600">Original product total:</span>
                    <span className="font-semibold">
                      ₹{calculateOriginalTotal().toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-default-400 -mt-2">
                    Without any product or bill discount
                  </p>
                  <div className="flex justify-between">
                    <span className="text-default-600">Subtotal:</span>
                    <span className="font-semibold">
                      ₹{calculateSubtotal().toFixed(2)}
                    </span>
                  </div>
                  <Controller
                    name="discount"
                    control={control}
                    render={({ field }) => (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <InputNextUI
                            label="Discount (%)"
                            type="number"
                            {...field}
                            onChange={(value) => {
                              const numValue = Math.max(0, Math.min(100, parseFloat(value) || 0));
                              field.onChange(numValue);
                              setValue("discount", numValue);
                            }}
                          />
                        </div>
                        {field.value > 0 && (
                          <div className="text-xs text-default-500 pl-2">
                            Discount Amount: ₹{getDiscountAmount().toFixed(2)}
                          </div>
                        )}
                      </div>
                    )}
                  />
                  <Controller
                    name="tax"
                    control={control}
                    render={({ field }) => (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <InputNextUI
                            label="Tax (%)"
                            type="number"
                            {...field}
                            onChange={(value) => {
                              const numValue = Math.max(0, parseFloat(value) || 0);
                              field.onChange(numValue);
                              setValue("tax", numValue);
                            }}
                          />
                        </div>
                        {field.value > 0 && (
                          <div className="text-xs text-default-500 pl-2">
                            Tax Amount: ₹{getTaxAmount().toFixed(2)}
                          </div>
                        )}
                      </div>
                    )}
                  />
                  <Divider />
                  <div className="space-y-2">
                    {watch("discount") > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-default-600">Discount ({watch("discount")}%):</span>
                        <span className="font-medium text-danger">
                          -₹{getDiscountAmount().toFixed(2)}
                        </span>
                      </div>
                    )}
                    {watch("tax") > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-default-600">Tax ({watch("tax")}%):</span>
                        <span className="font-medium text-success">
                          +₹{getTaxAmount().toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center gap-3 text-lg pt-2 border-t">
                      <span className="font-semibold shrink-0">Total:</span>
                      <Input
                        aria-label="Total amount"
                        type="number"
                        min={0}
                        step="0.01"
                        size="sm"
                        variant="bordered"
                        isDisabled={selectedProducts.length === 0}
                        startContent={
                          <span className="text-primary font-bold">₹</span>
                        }
                        className="max-w-[180px]"
                        classNames={{
                          input:
                            "text-right font-bold text-primary text-lg",
                          inputWrapper: "h-10",
                        }}
                        value={
                          totalDraft !== null
                            ? totalDraft
                            : calculateTotal().toFixed(2)
                        }
                        onFocus={() => {
                          setTotalDraft(calculateTotal().toFixed(2));
                        }}
                        onChange={(e) => {
                          const value = e.target.value;
                          setTotalDraft(value);
                          if (value === "" || value === ".") return;
                          const numValue = parseFloat(value);
                          if (!Number.isNaN(numValue)) {
                            applyDesiredTotal(numValue);
                          }
                        }}
                        onBlur={() => {
                          if (totalDraft !== null && totalDraft !== "") {
                            const numValue = parseFloat(totalDraft);
                            if (!Number.isNaN(numValue)) {
                              applyDesiredTotal(numValue);
                            }
                          }
                          setTotalDraft(null);
                        }}
                      />
                    </div>
                    <p className="text-xs text-default-400">
                      Edit total to auto-calculate discount from subtotal
                    </p>
                  </div>

                  <Divider />

                  <div className="space-y-3">
                    <p className="text-sm font-medium">Payment method</p>
                    <p className="text-xs text-default-400 -mt-2">
                      Select Cash, Online, or both and enter each amount
                    </p>
                    <div className="flex items-center gap-6">
                      <Controller
                        name="payCash"
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            isSelected={Boolean(field.value)}
                            onValueChange={(checked) => {
                              field.onChange(checked);
                              if (!checked) {
                                setValue("cashAmount", "");
                                if (!watch("payOnline")) {
                                  setValue("payOnline", true);
                                  setValue("onlineAmount", calculateTotal().toFixed(2));
                                }
                              } else if (!watch("payOnline")) {
                                setValue("cashAmount", calculateTotal().toFixed(2));
                              }
                            }}
                          >
                            Cash
                          </Checkbox>
                        )}
                      />
                      <Controller
                        name="payOnline"
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            isSelected={Boolean(field.value)}
                            onValueChange={(checked) => {
                              field.onChange(checked);
                              if (!checked) {
                                setValue("onlineAmount", "");
                                if (!watch("payCash")) {
                                  setValue("payCash", true);
                                  setValue("cashAmount", calculateTotal().toFixed(2));
                                }
                              } else if (!watch("payCash")) {
                                setValue("onlineAmount", calculateTotal().toFixed(2));
                              }
                            }}
                          >
                            Online
                          </Checkbox>
                        )}
                      />
                    </div>
                    {watch("payCash") ? (
                      <Controller
                        name="cashAmount"
                        control={control}
                        render={({ field }) => (
                          <Input
                            label="Cash amount"
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder="0.00"
                            startContent={
                              <span className="text-default-500 font-medium">₹</span>
                            }
                            value={
                              field.value === "" || field.value == null
                                ? ""
                                : String(field.value)
                            }
                            onValueChange={field.onChange}
                            isDisabled={selectedProducts.length === 0}
                          />
                        )}
                      />
                    ) : null}
                    {watch("payOnline") ? (
                      <Controller
                        name="onlineAmount"
                        control={control}
                        render={({ field }) => (
                          <Input
                            label="Online amount"
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder="0.00"
                            startContent={
                              <span className="text-default-500 font-medium">₹</span>
                            }
                            value={
                              field.value === "" || field.value == null
                                ? ""
                                : String(field.value)
                            }
                            onValueChange={field.onChange}
                            isDisabled={selectedProducts.length === 0}
                          />
                        )}
                      />
                    ) : null}
                    {(() => {
                      const payable = calculateTotal();
                      const paid =
                        (watch("payCash") ? Number(watch("cashAmount") || 0) : 0) +
                        (watch("payOnline") ? Number(watch("onlineAmount") || 0) : 0);
                      const difference = Math.round((paid - payable) * 100) / 100;
                      if (selectedProducts.length === 0) return null;
                      return (
                        <div className="space-y-1 pt-1">
                          <div className="flex justify-between text-sm">
                            <span className="text-default-600">Amount received:</span>
                            <span className="font-medium">₹{paid.toFixed(2)}</span>
                          </div>
                          {difference < 0 && (
                            <div className="flex justify-between text-sm">
                              <span className="text-danger">Balance due:</span>
                              <span className="font-medium text-danger">
                                ₹{Math.abs(difference).toFixed(2)}
                              </span>
                            </div>
                          )}
                          {difference > 0 && (
                            <div className="flex justify-between text-sm">
                              <span className="text-success">Change:</span>
                              <span className="font-medium text-success">
                                ₹{difference.toFixed(2)}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </CardBody>
            </Card>

            {/* Notes */}
            <Card>
              <CardBody>
                <h3 className="text-lg font-semibold mb-4">Notes</h3>
                <Controller
                  name="notes"
                  control={control}
                  render={({ field }) => (
                    <TeaxtareaNextUI
                      {...field}
                      placeholder="Add any additional notes..."
                      variant="bordered"
                      size="md"
                    />
                  )}
                />
              </CardBody>
            </Card>

            {/* Submit Button */}
            <Button
              color="primary"
              type="submit"
              size="lg"
              className="w-full"
              isLoading={isSubmitting}
              isDisabled={selectedProducts.length === 0}
            >
              {isSubmitting ? "Creating Bill..." : "Create Bill"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default AddBill;

