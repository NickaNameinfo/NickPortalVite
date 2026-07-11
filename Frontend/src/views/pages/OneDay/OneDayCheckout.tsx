import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button, Card, CardBody, Input, Radio, RadioGroup } from "@nextui-org/react";
import { toast } from "react-toastify";
import {
  useGetStoresByIdQuery,
  useQuoteOneDayDeliveryMutation,
  useAddOrderMutation,
  useGetAddressesByCustIdQuery,
  useAddPyamentMutation,
  useAddOrderlistMutation,
} from "../Store/Service.mjs";
import { useLazyGetProductsByIdQuery } from "../Product/Service.mjs";
import { getCookie } from "../../../JsFiles/CommonFunction.mjs";
import { infoData } from "../../../configData";
import { calcOrderAdvance, ORDER_ADVANCE_PERCENT } from "../../../utils/orderAdvance.mjs";
import {
  isOneDayTrialOnlyProduct,
  resolveOneDayTrialPrice,
} from "../../../utils/productOneDay.mjs";

const OneDayCheckout = () => {
  const { storeId, productId } = useParams();
  const navigate = useNavigate();
  const userId = getCookie("id") || localStorage.getItem("id");
  const [fetchProduct, { data: productRes }] = useLazyGetProductsByIdQuery();
  const { data: storeData } = useGetStoresByIdQuery(Number(storeId), { skip: !storeId });
  const { data: addresses } = useGetAddressesByCustIdQuery(userId, { skip: !userId });
  const [quote, { data: quoteData, isLoading: quoting }] = useQuoteOneDayDeliveryMutation();
  const [addOrder, { isLoading: ordering }] = useAddOrderMutation();
  const [addPayment] = useAddPyamentMutation();
  const [addOrderlist] = useAddOrderlistMutation();
  const [selectedAddressId, setSelectedAddressId] = React.useState("");
  const [customerLat, setCustomerLat] = React.useState("");
  const [customerLng, setCustomerLng] = React.useState("");
  const [paying, setPaying] = React.useState(false);
  const [scriptLoaded, setScriptLoaded] = React.useState(false);
  const [checkoutPayMode, setCheckoutPayMode] = React.useState<"advance" | "full">("advance");

  const product = productRes?.data;
  const quoteResult = quoteData?.data;

  React.useEffect(() => {
    if (productId) fetchProduct(Number(productId));
  }, [productId, fetchProduct]);

  React.useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setCustomerLat(String(pos.coords.latitude));
        setCustomerLng(String(pos.coords.longitude));
      });
    }
  }, []);

  React.useEffect(() => {
    if ((window as any).Razorpay) {
      setScriptLoaded(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => setScriptLoaded(true);
    document.body.appendChild(script);
  }, []);

  const selectedAddress = (addresses?.data || []).find((a: any) => String(a.id) === selectedAddressId);

  const isTrial = isOneDayTrialOnlyProduct(product);
  const trialPrice = resolveOneDayTrialPrice(product);
  const price = isTrial
    ? trialPrice
    : Number(product?.oneDayPrice ?? product?.price ?? 0);
  const deliveryCharge = Number(quoteResult?.deliveryCharge || 0);
  const grandTotal = price + deliveryCharge;
  const payPercent = checkoutPayMode === "full" ? 100 : ORDER_ADVANCE_PERCENT;
  const paymentSummary = calcOrderAdvance(grandTotal, payPercent);
  const payNow = checkoutPayMode === "full" ? grandTotal : paymentSummary.advance;

  const runQuote = async () => {
    if (!selectedAddress && (!customerLat || !customerLng)) {
      toast.error("Select address or allow location");
      return;
    }
    await quote({
      storeId: Number(storeId),
      customerLat: customerLat ? Number(customerLat) : undefined,
      customerLng: customerLng ? Number(customerLng) : undefined,
      address: selectedAddress ? { ...selectedAddress, latitude: customerLat, longitude: customerLng } : undefined,
    });
  };

  const finalizeOrder = async (paymentId: string, razorpayOrderId: string) => {
    await addOrderlist({
      orderCreationId: Number(userId),
      razorpayPaymentId: paymentId,
      razorpayOrderId,
    }).unwrap();

    const result = await addOrder({
      custId: Number(userId),
      storeId: Number(storeId),
      productIds: Number(productId),
      qty: 1,
      paymentmethod: payPercent >= 100 ? "1" : "3",
      orderType: "Product",
      deliveryType: "one_day",
      isOneDayTrial: isTrial,
      grandTotal,
      deliveryCharge,
      deliveryAddress: selectedAddress || {},
      customerLat: Number(customerLat),
      customerLng: Number(customerLng),
      orderAdvancePercent: payPercent,
      orderAdvanceAmount: paymentSummary.advance,
      orderBalanceAmount: paymentSummary.balance,
      orderAdvancePaidAt: new Date().toISOString(),
      razorpayPaymentId: paymentId,
      razorpayOrderId,
    }).unwrap();

    toast.success("One-day order placed!");
    const newOrderId = result?.data?.id ?? result?.id;
    navigate(newOrderId ? `/Orders/${newOrderId}/track` : "/Orders");
  };

  const placeOrder = async () => {
    if (!userId) {
      toast.error("Please login");
      return;
    }
    if (!quoteResult?.serviceable) {
      toast.error("Get delivery quote first");
      return;
    }
    if (!scriptLoaded) {
      toast.error("Payment system is loading. Please try again.");
      return;
    }
    if (payNow <= 0) {
      toast.error("Invalid order total");
      return;
    }

    setPaying(true);
    try {
      const paymentResult = await addPayment({
        amount: payNow,
        currency: "INR",
        order_id: userId,
        payment_capture: 1,
      }).unwrap();

      if (!paymentResult?.success || !paymentResult?.data?.id) {
        toast.error(paymentResult?.message || "Failed to start payment");
        return;
      }

      const options = {
        key: infoData.razorpayKey,
        amount: paymentResult.data.amount,
        currency: paymentResult.data.currency,
        order_id: paymentResult.data.id,
        name: storeData?.data?.storename || "One-day order",
        description:
          checkoutPayMode === "full"
            ? "Full order payment"
            : `Order advance (${ORDER_ADVANCE_PERCENT}%)`,
        handler: async (response: any) => {
          const paymentId = response?.razorpay_payment_id;
          if (!paymentId) {
            toast.error("Payment was not completed");
            return;
          }
          try {
            await finalizeOrder(paymentId, paymentResult.data.id);
          } catch (e: any) {
            toast.error(e?.data?.message || "Order failed after payment");
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
        theme: { color: "#16a34a" },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (e: any) {
      setPaying(false);
      toast.error(e?.data?.message || "Payment failed");
    }
  };

  return (
    <div className="p-4 max-w-lg mx-auto">
      <h1 className="text-2xl font-bold mb-4">One-Day Checkout</h1>
      <Card className="mb-4">
        <CardBody>
          <p className="font-semibold">{product?.name || "Loading..."}</p>
          <p>{storeData?.data?.storename}</p>
          {isTrial ? (
            <>
              <p className="text-amber-700 text-sm font-medium">Trial order</p>
              <p className="text-primary font-bold">
                Trial fee: ₹{trialPrice.toLocaleString("en-IN")}
                {trialPrice === 0 ? " (delivery charge only)" : ""}
              </p>
            </>
          ) : (
            <p className="text-primary font-bold">₹{product?.oneDayPrice ?? product?.price}</p>
          )}
        </CardBody>
      </Card>

      <div className="space-y-3 mb-4">
        <label className="text-sm font-medium">Delivery address</label>
        {(addresses?.data || []).map((a: any) => (
          <label key={a.id} className="flex items-start gap-2 border rounded p-2 cursor-pointer">
            <input type="radio" name="addr" checked={selectedAddressId === String(a.id)} onChange={() => setSelectedAddressId(String(a.id))} />
            <span className="text-sm">{a.fullname}, {a.shipping}, {a.city} — {a.pincode}</span>
          </label>
        ))}
        <Input label="Latitude" value={customerLat} onChange={(e) => setCustomerLat(e.target.value)} size="sm" />
        <Input label="Longitude" value={customerLng} onChange={(e) => setCustomerLng(e.target.value)} size="sm" />
        <Button onPress={runQuote} isLoading={quoting} className="w-full">Calculate delivery</Button>
      </div>

      {quoteResult && (
        <Card className="mb-4 border-emerald-200 bg-emerald-50">
          <CardBody className="text-sm gap-1">
            {quoteResult.serviceable ? (
              <>
                <p><strong>Distance:</strong> {quoteResult.distanceKm} km</p>
                <p><strong>Delivery charge:</strong> ₹{quoteResult.deliveryCharge}</p>
                <p><strong>Promise:</strong> {quoteResult.promiseText}</p>
                <p><strong>Order total:</strong> ₹{grandTotal.toLocaleString("en-IN")}</p>
              </>
            ) : (
              <p className="text-red-600">{quoteResult.reason}</p>
            )}
          </CardBody>
        </Card>
      )}

      {quoteResult?.serviceable && (
        <Card className="mb-4 border-primary-200">
          <CardBody className="gap-3">
            <p className="text-sm font-semibold m-0">How would you like to pay?</p>
            <RadioGroup
              value={checkoutPayMode}
              onValueChange={(v) => setCheckoutPayMode(v as "advance" | "full")}
            >
              <Radio value="advance">
                Pay {ORDER_ADVANCE_PERCENT}% now (₹{calcOrderAdvance(grandTotal).advance.toLocaleString("en-IN")}) — balance on delivery
              </Radio>
              <Radio value="full">
                Pay 100% now (₹{grandTotal.toLocaleString("en-IN")}) — fully paid
              </Radio>
            </RadioGroup>
            <p className="text-sm font-medium text-primary m-0">
              Pay now: ₹{payNow.toLocaleString("en-IN")}
            </p>
          </CardBody>
        </Card>
      )}

      <Button
        color="primary"
        className="w-full"
        onPress={placeOrder}
        isLoading={ordering || paying}
        isDisabled={!quoteResult?.serviceable}
      >
        {checkoutPayMode === "full"
          ? "Pay 100% & confirm order"
          : `Pay ${ORDER_ADVANCE_PERCENT}% & confirm order`}
      </Button>
    </div>
  );
};

export default OneDayCheckout;
