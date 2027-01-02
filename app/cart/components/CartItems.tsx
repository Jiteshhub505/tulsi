"use client";
import { Dispatch, SetStateAction, useEffect, useState, useRef } from "react";
import { ProductType } from "../page";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import RemoveProduct from "./RemoveProductModal";
import { useSession } from "next-auth/react";
import { useDebouncedCallback } from "use-debounce";
import axios from "axios";
import EmptyCartPage from "./EmptyCart";
import { ArrowLeft, Sparkles, Truck, CheckCircle2, MapPin, Loader2, Coins, Gift, ShieldCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import PlaceOrderButton from "@/components/payment/PlaceOrderButton";
import LoginModal from "@/components/landing/LoginModal";
import toast from "react-hot-toast";
import { BUILTIN_BOGO_CODE, isPainOilProduct } from "@/lib/coupons/bogo";
import { getPrepaidDiscount } from "@/lib/pricing";
import {
  trackPurchase,
  trackViewCart,
  trackBeginCheckout,
  trackUserVerified,
  trackCouponApply,
  trackFormError,
  trackAddShippingInfo,
  trackAddPaymentInfo,
  trackRemoveFromCart,
  trackButtonClick,
} from "@/lib/gtm";

type PropType = {
  loading: boolean;
  products: ProductType[];
  setProducts: Dispatch<SetStateAction<ProductType[]>>;
};
export type Details = {
  cartItemId: string;
  productId: string | number;
};

export const CartItems = ({ loading, products, setProducts }: PropType) => {
  const [coupon, setCoupon] = useState<boolean>(false);
  const [modal, setModal] = useState<boolean>(false);
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(false);
  const [details, setDetails] = useState<Details>({
    cartItemId: "",
    productId: 0,
  });
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();

  const hasTrackedCartView = useRef(false);
  const hasTrackedBeginCheckout = useRef(false);

  // Checkout flow states
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<any>(null);

  // Tulsi Coins & 2factor.in Reward states
  const [coinModalOpen, setCoinModalOpen] = useState(false);
  const [userWallet, setUserWallet] = useState<{
    balance: number;
    isPhoneVerified: boolean;
    totalEarned: number;
    canUseCoins?: boolean;
  } | null>(null);
  const [useCoins, setUseCoins] = useState(false);

  // Auto-fetch address & Shiprocket serviceability states
  const [fetchingAddress, setFetchingAddress] = useState(false);
  const [addressAutoFilled, setAddressAutoFilled] = useState(false);
  const [serviceability, setServiceability] = useState<{
    loading: boolean;
    serviceable: boolean | null;
    estimatedDays?: number;
    courierName?: string;
    count?: number;
  }>({ loading: false, serviceable: null });

  // Form states
  const [shippingDetails, setShippingDetails] = useState({
    fullName: "",
    email: "",
    phone: "",
    street: "",
    city: "",
    state: "",
    pinCode: "",
  });

  const [paymentMethod, setPaymentMethod] = useState<"razorpay" | "cod">("razorpay");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [appliedCouponData, setAppliedCouponData] = useState<{
    code: string;
    discountAmount: number;
    discountType?: string;
    discountValue?: number;
    isBogo?: boolean;
    bogoPrice?: number;
    applicableProductKeyword?: string;
    deliveredPainOilQty?: number;
    freeQty?: number;
  } | null>(null);
  const [couponError, setCouponError] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [showCodConfirmModal, setShowCodConfirmModal] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const hasPainOilInCart = products.some((p) => isPainOilProduct(p));

  // 1️⃣ Calculate effective unit price & line total (10% OFF for 2+ quantity)
  const getItemUnitPrice = (p: ProductType) => {
    const base = p.discountPrice ?? p.price;
    return p.quantity >= 2 ? Math.round(base * 0.9) : base;
  };

  const getItemLineTotal = (p: ProductType) => {
    return getItemUnitPrice(p) * p.quantity;
  };

  // Price calculations
  const totalItems = products.reduce((acc, item) => acc + item.quantity, 0);
  const subtotal = products.reduce((sum, p) => sum + getItemLineTotal(p), 0);

  // Multi-buy savings total (10% off on items with quantity >= 2)
  const multiBuySavings = products.reduce((sum, p) => {
    if (p.quantity >= 2) {
      const base = p.discountPrice ?? p.price;
      return sum + (base * p.quantity - getItemLineTotal(p));
    }
    return sum;
  }, 0);

  // Total discount (catalog discount)
  const totalDiscount = products.reduce((sum, p) => {
    if (!p.discountPrice) return sum;
    return sum + (p.price - p.discountPrice) * p.quantity;
  }, 0);

  const total = subtotal;

  const couponDiscount = appliedCouponData
    ? appliedCouponData.discountAmount
    : appliedCoupon === "KRISH10"
    ? Math.round(subtotal * 0.1)
    : 0;
  const subtotalAfterCoupon = subtotal - couponDiscount;

  const canRedeemCoins = Boolean(userWallet?.canUseCoins);
  const maxCoinsByProductPrice = Math.floor(Math.max(0, subtotalAfterCoupon) * 0.05);
  const maxCoinsApplicable = canRedeemCoins
    ? Math.min(userWallet?.balance || 0, maxCoinsByProductPrice)
    : 0;
  const coinDiscount = useCoins && canRedeemCoins && maxCoinsApplicable > 0 ? maxCoinsApplicable : 0;
  const netAfterCoins = Math.max(0, subtotalAfterCoupon - coinDiscount);
  const potentialPrepaidDiscount = getPrepaidDiscount(netAfterCoins);
  const prepaidDiscount = paymentMethod === "razorpay" ? potentialPrepaidDiscount : 0;
  const totalPrepaidSavings = potentialPrepaidDiscount + 50;
  const shippingFee = paymentMethod === "cod" ? 50 : 0;
  const finalTotal = Math.max(1, netAfterCoins - prepaidDiscount + shippingFee);
  const cashbackCoinsEarned = Math.round(finalTotal * 0.05);

  const handleProceedToCheckout = () => {
    trackBeginCheckout(products, total);
    setIsCheckingOut(true);
  };

  const handleLoginSuccess = (wallet: any) => {
    trackBeginCheckout(products, total);
    const savedPhone = typeof window !== "undefined" ? localStorage.getItem("tulsi_user_phone") : null;
    const cleanPhone = wallet?.phone || savedPhone?.replace(/\D/g, "").slice(-10) || "";
    if (cleanPhone.length === 10) {
      handlePhoneChange(cleanPhone);
    }
    if (wallet) {
      setUserWallet(wallet);
      if (wallet.balance > 0 && wallet.canUseCoins) {
        setUseCoins(true);
      } else {
        setUseCoins(false);
      }
    }
    setIsCheckingOut(true);
  };

  // Track view_cart when products are loaded
  useEffect(() => {
    if (!loading && products.length > 0 && !hasTrackedCartView.current) {
      hasTrackedCartView.current = true;
      trackViewCart(products, total);
    }
  }, [loading, products, total]);

  useEffect(() => {
    if (searchParams.get("checkout") === "true") {
      if (products.length > 0 && !hasTrackedBeginCheckout.current) {
        hasTrackedBeginCheckout.current = true;
        trackBeginCheckout(products, total);
      }
      setIsCheckingOut(true);
    }
  }, [searchParams, products, total]);

  useEffect(() => {
    if (!document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]')) {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  useEffect(() => {
    // Check saved user phone from localStorage
    const savedPhone =
      typeof window !== "undefined"
        ? localStorage.getItem("tulsi_user_phone") || localStorage.getItem("tulsiveda_user_phone")
        : null;
    if (savedPhone) {
      const cleanPhone = savedPhone.replace(/\D/g, "").slice(-10);
      if (cleanPhone.length === 10) {
        handlePhoneChange(cleanPhone);
      }
    }

    const handleWalletUpdate = (e: any) => {
      if (e?.detail) {
        setUserWallet(e.detail);
        if (e.detail.phone) {
          setShippingDetails((prev) => ({ ...prev, phone: prev.phone || e.detail.phone }));
        }
        if (e.detail.balance > 0 && e.detail.canUseCoins) {
          setUseCoins(true);
        } else {
          setUseCoins(false);
        }
      }
    };
    window.addEventListener("wallet-updated", handleWalletUpdate);
    return () => window.removeEventListener("wallet-updated", handleWalletUpdate);
  }, []);

  const clearCoupon = () => {
    setAppliedCoupon(null);
    setAppliedCouponData(null);
    setCouponCode("");
    setCouponError("");
    if (typeof window !== "undefined") {
      localStorage.removeItem("tulsiveda_applied_coupon");
    }
  };

  const applyCouponByCode = async (rawCode: string, silent = false) => {
    setCouponError("");
    const code = rawCode.trim().toUpperCase();
    if (code === "") {
      clearCoupon();
      return;
    }
    try {
      const activePhone =
        shippingDetails.phone ||
        (typeof window !== "undefined" ? localStorage.getItem("tulsiveda_user_phone") : "") ||
        "";
      const res = await axios.post("/api/coupons/validate", {
        code,
        subtotal,
        phone: activePhone,
        items: products.map((p) => ({
          productId: p.productId,
          name: p.name,
          price: p.price,
          discountPrice: p.discountPrice,
          quantity: p.quantity,
        })),
      });
      if (res.data.success) {
        setCouponCode(res.data.code);
        setAppliedCoupon(res.data.code);
        setAppliedCouponData(res.data);
        if (typeof window !== "undefined") {
          localStorage.setItem("tulsiveda_applied_coupon", res.data.code);
        }
        if (!silent) {
          trackCouponApply(res.data.code, true, res.data.discountAmount);
          toast.success(res.data.message || `Coupon ${res.data.code} applied!`);
        }
      } else {
        if (!silent) trackCouponApply(code, false);
        setCouponError(res.data.message || "Invalid coupon code");
        setAppliedCoupon(null);
        setAppliedCouponData(null);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || "Invalid coupon code";
      if (!silent) {
        trackCouponApply(code, false);
        toast.error(msg);
      }
      setCouponError(msg);
      setAppliedCoupon(null);
      setAppliedCouponData(null);
    }
  };

  const handleApplyCoupon = async () => {
    await applyCouponByCode(couponCode, false);
  };

  // Auto-apply coupon from URL query (?coupon=...) or localStorage once products load, and re-sync when cart quantities change
  useEffect(() => {
    if (loading || products.length === 0) return;
    const urlCoupon = searchParams.get("coupon");
    const savedCoupon =
      typeof window !== "undefined" ? localStorage.getItem("tulsiveda_applied_coupon") : null;
    const targetCode = appliedCoupon || urlCoupon || savedCoupon;
    if (targetCode) {
      applyCouponByCode(targetCode, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, products]);

  const handlePhoneChange = async (phoneVal: string) => {
    setShippingDetails((prev) => ({ ...prev, phone: phoneVal }));
    clearFieldError("phone");
    const cleanPhone = phoneVal.replace(/\D/g, "").slice(-10);

    if (cleanPhone.length === 10) {
      trackUserVerified(cleanPhone);
      // Auto fetch Tulsi Coin wallet
      axios
        .get(`/api/rewards/wallet?phone=${cleanPhone}`)
        .then((walletRes) => {
          if (walletRes.data?.success && walletRes.data.wallet) {
            setUserWallet(walletRes.data.wallet);
            if (walletRes.data.wallet.balance > 0 && walletRes.data.wallet.canUseCoins) {
              setUseCoins(true);
            } else {
              setUseCoins(false);
            }
          }
        })
        .catch(() => {});

      setFetchingAddress(true);
      try {
        const res = await axios.post("/api/checkout/fetch-address-by-phone", {
          phone: cleanPhone,
        });

        if (res.data.success && res.data.found && res.data.address) {
          const addr = res.data.address;
          setShippingDetails((prev) => ({
            ...prev,
            fullName: prev.fullName || addr.fullName || "",
            email: prev.email || addr.email || "",
            phone: cleanPhone,
            street: addr.street || prev.street || "",
            city: addr.city || prev.city || "",
            state: addr.state || prev.state || "",
            pinCode: addr.pinCode || prev.pinCode || "",
          }));
          setFieldErrors((prev) => {
            const next = { ...prev };
            if (addr.fullName) delete next.fullName;
            if (addr.email) delete next.email;
            if (addr.street) delete next.street;
            if (addr.city) delete next.city;
            if (addr.state) delete next.state;
            if (addr.pinCode) delete next.pinCode;
            return next;
          });
          setAddressAutoFilled(true);
          const isFromSr = res.data.source === "shiprocket_database";
          toast.success(isFromSr ? "⚡ Address auto-filled from Shiprocket!" : "⚡ Saved address auto-filled!", {
            id: "addr-autofill",
            duration: 3500,
          });

          if (addr.pinCode && addr.pinCode.length === 6) {
            checkPincodeService(addr.pinCode);
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setFetchingAddress(false);
      }
    } else {
      setAddressAutoFilled(false);
    }
  };

  const checkPincodeService = async (pin: string) => {
    if (!pin || pin.length !== 6) return;
    setServiceability({ loading: true, serviceable: null });
    try {
      const res = await axios.get(`/api/shiprocket/serviceability?pincode=${pin}`);
      if (res.data.success && res.data.serviceable) {
        setServiceability({
          loading: false,
          serviceable: true,
          estimatedDays: res.data.estimatedDeliveryDays,
          courierName: res.data.recommendedCourier,
          count: res.data.availableCouriersCount,
        });
      } else {
        setServiceability({ loading: false, serviceable: false });
      }
    } catch {
      setServiceability({ loading: false, serviceable: null });
    }
  };

  const executePlaceCodOrder = async () => {
    setShowCodConfirmModal(false);
    setPlacingOrder(true);
    try {
      const response = await axios.post("/api/orders/place-cart", {
        shippingDetails,
        paymentMethod: "cod",
        couponCode: appliedCoupon,
        coinsToUse: coinDiscount,
      });

      if (response.data.success) {
        trackPurchase(response.data.order, products);
        setOrderSuccess(response.data.order);
        setProducts([]);
        if (typeof window !== "undefined") {
          localStorage.removeItem("tulsiveda_applied_coupon");
          const cleanShippingPhone = (shippingDetails.phone || "").replace(/\D/g, "").slice(-10);
          if (cleanShippingPhone.length === 10) {
            localStorage.setItem("tulsi_user_phone", cleanShippingPhone);
            window.dispatchEvent(new Event("wallet-updated"));
          }
        }
        window.dispatchEvent(new Event("cart-updated"));
        if (userWallet && coinDiscount > 0) {
          setUserWallet((prev: any) =>
            prev ? { ...prev, balance: Math.max(0, prev.balance - coinDiscount) } : null
          );
        }
      } else {
        toast.error(response.data.message || "Failed to place order");
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.message || "Failed to place order. Please try again.");
    } finally {
      setPlacingOrder(false);
    }
  };

  const handlePlaceOrder = async () => {
    const { fullName, email, phone, street, city, state, pinCode } = shippingDetails;
    const errors: Record<string, string> = {};

    if (!fullName || !fullName.trim()) {
      errors.fullName = "Please enter your full name";
    }
    const cleanPhone = phone ? phone.replace(/\D/g, "").slice(-10) : "";
    if (cleanPhone.length !== 10) {
      errors.phone = "Please enter a valid 10-digit mobile number";
    }
    // Email is optional — validate only if provided
    if (email && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Please enter a valid email address (or leave it blank)";
    }
    if (!street || !street.trim()) {
      errors.street = "Please enter your street, house no., or area";
    }
    if (!city || !city.trim()) {
      errors.city = "Please enter your city";
    }
    if (!state || !state.trim()) {
      errors.state = "Please enter your state";
    }
    const cleanPin = pinCode ? pinCode.replace(/\D/g, "") : "";
    if (cleanPin.length !== 6) {
      errors.pinCode = "Please enter a valid 6-digit PIN code";
    }

    const firstErrorField = Object.keys(errors)[0];
    if (firstErrorField) {
      setFieldErrors(errors);
      trackFormError({
        form_name: "checkout_shipping_form",
        field_name: firstErrorField,
        error_message: errors[firstErrorField],
      });
      toast.error(errors[firstErrorField]);
      const el = document.getElementById(`shipping-${firstErrorField}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus({ preventScroll: true });
      }
      return;
    }

    setFieldErrors({});

    // Track shipping and payment info steps
    trackAddShippingInfo("Standard Delivery", products, total);
    trackAddPaymentInfo(paymentMethod, products, total);

    if (paymentMethod === "cod") {
      setShowCodConfirmModal(true);
      return;
    }

    setPlacingOrder(true);
    try {
      // Razorpay flow
      let response;
      try {
        response = await axios.post("/api/orders/initiate-payment", {
          couponCode: appliedCoupon,
          coinsToUse: coinDiscount,
          phone: shippingDetails.phone,
        });
      } catch (err: any) {
        const errMsg = err.response?.data?.message || "Failed to initiate Razorpay payment. Please check API keys or use COD.";
        toast.error(errMsg);
        setPlacingOrder(false);
        return;
      }

      if (!response.data?.success) {
        toast.error(response.data?.message || "Failed to initiate payment");
        setPlacingOrder(false);
        return;
      }

      const { keyId, id, amount, currency } = response.data;

      if (typeof window === "undefined" || !(window as any).Razorpay) {
        toast.error("Razorpay SDK not loaded yet. Please refresh the page or select Cash on Delivery.");
        setPlacingOrder(false);
        return;
      }

      const options = {
        key: keyId,
        amount: amount,
        currency: currency,
        name: "TulsiVeda",
        description: "Complete checkout payment",
        order_id: id,
        handler: async function (paymentResponse: any) {
          setPlacingOrder(true);
          try {
            const verifyRes = await axios.post("/api/orders/verify-payment", {
              razorpay_payment_id: paymentResponse.razorpay_payment_id,
              razorpay_order_id: paymentResponse.razorpay_order_id,
              razorpay_signature: paymentResponse.razorpay_signature,
              shippingDetails,
              paymentMethod: "razorpay",
              couponCode: appliedCoupon,
              coinsToUse: coinDiscount,
            });

            if (verifyRes.data.success) {
              trackPurchase(verifyRes.data.order, products);
              setOrderSuccess(verifyRes.data.order);
              setProducts([]);
              if (typeof window !== "undefined") {
                localStorage.removeItem("tulsiveda_applied_coupon");
                const cleanShippingPhone = (shippingDetails.phone || "").replace(/\D/g, "").slice(-10);
                if (cleanShippingPhone.length === 10) {
                  localStorage.setItem("tulsi_user_phone", cleanShippingPhone);
                  window.dispatchEvent(new Event("wallet-updated"));
                }
              }
              window.dispatchEvent(new Event("cart-updated"));
              if (userWallet && coinDiscount > 0) {
                setUserWallet((prev: any) =>
                  prev ? { ...prev, balance: Math.max(0, prev.balance - coinDiscount) } : null
                );
              }
            } else {
              toast.error(verifyRes.data.message || "Payment verification failed");
            }
          } catch (err: any) {
            console.error(err);
            toast.error(err.response?.data?.message || "Payment verification failed");
          } finally {
            setPlacingOrder(false);
          }
        },
        prefill: {
          name: fullName,
          email: email,
          contact: phone,
        },
        theme: {
          color: "#047857",
        },
        modal: {
          ondismiss: function () {
            setPlacingOrder(false);
          },
        },
      };

      const razorpay = new (window as any).Razorpay(options);
      razorpay.on("payment.failed", function (resp: any) {
        console.error("Razorpay Payment Failed:", resp.error);
        toast.error(resp.error?.description || "Payment failed or was cancelled.");
        setPlacingOrder(false);
      });
      razorpay.open();
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.message || "Failed to place order. Please try again.");
    } finally {
      setPlacingOrder(false);
    }
  };

  useEffect(() => {}, [products]);

  const updateQuantity = async (
    productId: string | number,
    productQuantity: number,
    cartItemId: string
  ) => {
    const response = await axios.put("/api/cart/updatequantity", {
      cartItemId,
      productId,
      productQuantity,
    });

    if (response.data.success) {
      console.log("Updated quantity in DB");
      window.dispatchEvent(new Event("cart-updated"));
    } else {
      console.log("Failed to update quantity");
    }
  };

  const debouncedServer = useDebouncedCallback(updateQuantity, 1000);
  const decreaseQuantity = (productId: string | number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.productId !== productId) return p;
        if (p.quantity >= 1) {
          const updated = p.quantity - 1;
          if (updated == 0) {
            setModal(true);
            setDetails({
              cartItemId: p.cartItemId,
              productId: p.productId,
            });
            return p;
          }
          debouncedServer(p.productId, updated, p.cartItemId);
          return { ...p, quantity: updated };
        }

        if (p.quantity == 0) setModal(true);
        return p;
      })
    );
  };

  const increaseQuantity = (productId: string | number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.productId !== productId) return p;
        debouncedServer(p.productId, p.quantity + 1, p.cartItemId);
        return { ...p, quantity: p.quantity + 1 };
      })
    );
  };

  if (orderSuccess) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="inline-flex items-center justify-center size-20 rounded-full bg-emerald-100 text-emerald-600 animate-bounce">
          <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">Order Placed Successfully!</h2>
        <p className="text-stone-500 max-w-sm mx-auto text-sm">
          Thank you for shopping with TulsiVeda! Your order has been registered in our database.
        </p>

        <div className="bg-white border border-stone-200 rounded-2xl p-6 text-left space-y-4 shadow-xs">
          <div className="flex justify-between text-xs text-stone-500">
            <span>ORDER ID</span>
            <span className="font-mono font-bold text-stone-850">{orderSuccess.order_id}</span>
          </div>
          <hr className="border-stone-100" />
          <div className="space-y-1">
            <h4 className="text-xs font-semibold text-stone-900 uppercase tracking-wider">Shipping Details</h4>
            <p className="text-sm font-medium text-stone-850">{orderSuccess.shippingDetails?.fullName}</p>
            <p className="text-xs text-stone-500">{orderSuccess.shippingDetails?.street}</p>
            <p className="text-xs text-stone-500">
              {orderSuccess.shippingDetails?.city}, {orderSuccess.shippingDetails?.state} - {orderSuccess.shippingDetails?.pinCode}
            </p>
            <p className="text-xs text-stone-500">Phone: {orderSuccess.shippingDetails?.phone}</p>
          </div>
          <hr className="border-stone-100" />
          <div className="flex justify-between text-sm">
            <span className="text-stone-500">Payment Method</span>
            <span className="font-semibold text-stone-900 uppercase">
              {orderSuccess.paymentMethod === "cod" ? "Cash on Delivery" : "Razorpay Secure"}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-stone-500">Total Amount</span>
            <span className="font-bold text-emerald-800">₹{orderSuccess.amount?.toLocaleString()}</span>
          </div>
        </div>

        <button
          onClick={() => {
            setProducts([]);
            window.dispatchEvent(new Event("cart-updated"));
            router.push("/shop");
          }}
          className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold py-4 rounded-xl transition-all shadow-md cursor-pointer"
        >
          CONTINUE SHOPPING
        </button>
      </div>
    );
  }

  if (products.length === 0 && !loading) {
    return <EmptyCartPage />;
  }

  if (products.length === 0 && status != "loading")
    return (
      <div className="p-10 space-y-4">
        <div className="bg-gray-200 h-6 w-1/3 rounded animate-pulse"></div>
        <div className="bg-gray-200 h-64 rounded animate-pulse"></div>
        <div className="bg-gray-200 h-4 w-1/2 rounded animate-pulse"></div>
      </div>
    );

  if (isCheckingOut) {
    const totalItems = products.reduce((sum, p) => sum + p.quantity, 0);

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center gap-4 mb-8">
          <button 
            onClick={() => {
              if (typeof window !== "undefined" && window.history.length > 1) {
                router.back();
              } else {
                router.push("/shop");
              }
            }}
            className="p-2 border border-stone-200 rounded-lg hover:bg-stone-50 transition cursor-pointer"
          >
            <ArrowLeft className="size-5 text-stone-700" />
          </button>
          <h2 className="text-2xl font-bold text-stone-900">Checkout</h2>
        </div>

        <form noValidate onSubmit={(e) => { e.preventDefault(); handlePlaceOrder(); }} className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Left: Shipping details & Payment options */}
          <div className="lg:col-span-2 space-y-8">
            {/* Shipping Details */}
            <div className="bg-white border border-stone-200/60 rounded-2xl p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
                <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-emerald-700" />
                  Shipping Details
                </h3>
                {addressAutoFilled && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 animate-in fade-in duration-300">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-700" /> Auto-Filled via Shiprocket
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <label htmlFor="shipping-fullName" className="text-xs font-semibold text-stone-700">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="shipping-fullName"
                    type="text"
                    required
                    placeholder="Enter full name"
                    value={shippingDetails.fullName}
                    onChange={(e) => {
                      setShippingDetails({ ...shippingDetails, fullName: e.target.value });
                      clearFieldError("fullName");
                    }}
                    className={`w-full border rounded-xl px-4 py-3 text-sm focus:outline-hidden transition ${
                      fieldErrors.fullName
                        ? "border-red-500 bg-red-50/30 ring-2 ring-red-100 focus:border-red-600"
                        : "border-stone-300 focus:border-emerald-600"
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p className="text-xs font-semibold text-red-600">{fieldErrors.fullName}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="shipping-phone" className="text-xs font-semibold text-stone-700">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-stone-500">
                      +91
                    </span>
                    <input
                      id="shipping-phone"
                      type="tel"
                      required
                      maxLength={10}
                      placeholder="10-digit mobile number"
                      value={shippingDetails.phone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      className={`w-full border rounded-xl pl-12 pr-4 py-3 text-sm focus:outline-hidden transition ${
                        fieldErrors.phone
                          ? "border-red-500 bg-red-50/30 ring-2 ring-red-100 focus:border-red-600"
                          : "border-stone-300 focus:border-emerald-600"
                      }`}
                    />
                  </div>
                  {fieldErrors.phone && (
                    <p className="text-xs font-semibold text-red-600">{fieldErrors.phone}</p>
                  )}
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="shipping-email" className="text-xs font-semibold text-stone-700">
                    Email Address <span className="text-stone-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    id="shipping-email"
                    type="email"
                    placeholder="Enter email address (optional)"
                    value={shippingDetails.email}
                    onChange={(e) => {
                      setShippingDetails({ ...shippingDetails, email: e.target.value });
                      clearFieldError("email");
                    }}
                    className={`w-full border rounded-xl px-4 py-3 text-sm focus:outline-hidden transition ${
                      fieldErrors.email
                        ? "border-red-500 bg-red-50/30 ring-2 ring-red-100 focus:border-red-600"
                        : "border-stone-300 focus:border-emerald-600"
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="text-xs font-semibold text-red-600">{fieldErrors.email}</p>
                  )}
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="shipping-street" className="text-xs font-semibold text-stone-700">
                    Street / House / Area <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="shipping-street"
                    type="text"
                    required
                    placeholder="Enter flat, house no., building, street and area"
                    value={shippingDetails.street}
                    onChange={(e) => {
                      setShippingDetails({ ...shippingDetails, street: e.target.value });
                      clearFieldError("street");
                    }}
                    className={`w-full border rounded-xl px-4 py-3 text-sm focus:outline-hidden transition ${
                      fieldErrors.street
                        ? "border-red-500 bg-red-50/30 ring-2 ring-red-100 focus:border-red-600"
                        : "border-stone-300 focus:border-emerald-600"
                    }`}
                  />
                  {fieldErrors.street && (
                    <p className="text-xs font-semibold text-red-600">{fieldErrors.street}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="shipping-city" className="text-xs font-semibold text-stone-700">
                    City <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="shipping-city"
                    type="text"
                    required
                    placeholder="Enter city"
                    value={shippingDetails.city}
                    onChange={(e) => {
                      setShippingDetails({ ...shippingDetails, city: e.target.value });
                      clearFieldError("city");
                    }}
                    className={`w-full border rounded-xl px-4 py-3 text-sm focus:outline-hidden transition ${
                      fieldErrors.city
                        ? "border-red-500 bg-red-50/30 ring-2 ring-red-100 focus:border-red-600"
                        : "border-stone-300 focus:border-emerald-600"
                    }`}
                  />
                  {fieldErrors.city && (
                    <p className="text-xs font-semibold text-red-600">{fieldErrors.city}</p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="shipping-state" className="text-xs font-semibold text-stone-700">
                      State <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="shipping-state"
                      type="text"
                      required
                      placeholder="State"
                      value={shippingDetails.state}
                      onChange={(e) => {
                        setShippingDetails({ ...shippingDetails, state: e.target.value });
                        clearFieldError("state");
                      }}
                      className={`w-full border rounded-xl px-4 py-3 text-sm focus:outline-hidden transition ${
                        fieldErrors.state
                          ? "border-red-500 bg-red-50/30 ring-2 ring-red-100 focus:border-red-600"
                          : "border-stone-300 focus:border-emerald-600"
                      }`}
                    />
                    {fieldErrors.state && (
                      <p className="text-xs font-semibold text-red-600">{fieldErrors.state}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="shipping-pinCode" className="text-xs font-semibold text-stone-700">
                      PIN Code <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="shipping-pinCode"
                      type="text"
                      required
                      maxLength={6}
                      pattern="[0-9]{6}"
                      title="Please enter a valid 6-digit PIN code"
                      placeholder="6-digit PIN"
                      value={shippingDetails.pinCode}
                      onChange={(e) => {
                        const pin = e.target.value.replace(/\D/g, "").slice(0, 6);
                        setShippingDetails({ ...shippingDetails, pinCode: pin });
                        clearFieldError("pinCode");
                        if (pin.length === 6) {
                          checkPincodeService(pin);
                        }
                      }}
                      className={`w-full border rounded-xl px-4 py-3 text-sm font-semibold tracking-wider focus:outline-hidden transition ${
                        fieldErrors.pinCode
                          ? "border-red-500 bg-red-50/30 ring-2 ring-red-100 focus:border-red-600"
                          : "border-stone-300 focus:border-emerald-600"
                      }`}
                    />
                    {fieldErrors.pinCode && (
                      <p className="text-xs font-semibold text-red-600">{fieldErrors.pinCode}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Shiprocket Delivery ETA Live Badge */}
              {serviceability.loading && (
                <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs text-stone-600 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-700 shrink-0" />
                  Calculating fastest courier delivery route...
                </div>
              )}

              {serviceability.serviceable && (
                <div className="p-3.5 bg-emerald-50/80 rounded-xl border border-emerald-200 text-xs text-emerald-950 flex items-center justify-between gap-3 animate-in fade-in duration-300">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 bg-emerald-600 text-white rounded-lg">
                      <Truck className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-emerald-900">
                        ⚡ Express Delivery in {serviceability.estimatedDays} Days
                      </p>
                      <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
                        Shipped via {serviceability.courierName} • Pincode {shippingDetails.pinCode} Serviceable
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] uppercase font-bold bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded">
                    Shiprocket Fast
                  </span>
                </div>
              )}
            </div>

            {/* Payment Method */}
            <div className="bg-white border border-stone-200/60 rounded-2xl p-6 shadow-xs space-y-4">
              <h3 className="text-lg font-bold text-stone-900 border-b border-stone-100 pb-3">Payment Method</h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Razorpay / Prepaid card */}
                <div
                  onClick={() => setPaymentMethod("razorpay")}
                  className={`relative border-2 rounded-xl p-4 cursor-pointer flex flex-col justify-between transition ${
                    paymentMethod === "razorpay"
                      ? "border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600/20 shadow-xs"
                      : "border-emerald-300/80 bg-emerald-50/20 hover:border-emerald-500"
                  }`}
                >
                  <span className="absolute -top-2.5 right-3 bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-xs">
                    Extra 5% OFF
                  </span>
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === "razorpay"}
                      onChange={() => setPaymentMethod("razorpay")}
                      className="accent-emerald-700 cursor-pointer"
                    />
                    <span className="text-sm font-bold text-stone-900">Pay Online (Prepaid)</span>
                  </div>
                  <span className="text-xs text-stone-500 mt-2">UPI, Cards, Wallets, NetBanking</span>
                  <span className="text-xs font-extrabold text-emerald-700 mt-1.5">
                    Save ₹{potentialPrepaidDiscount.toLocaleString()} (5% OFF) + FREE Delivery
                  </span>
                </div>

                {/* COD card */}
                <div
                  onClick={() => setPaymentMethod("cod")}
                  className={`border-2 rounded-xl p-4 cursor-pointer flex flex-col justify-between transition ${
                    paymentMethod === "cod"
                      ? "border-stone-700 bg-stone-50"
                      : "border-stone-200 hover:border-stone-300"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === "cod"}
                      onChange={() => setPaymentMethod("cod")}
                      className="accent-stone-700 cursor-pointer"
                    />
                    <span className="text-sm font-bold text-stone-900">Cash on Delivery</span>
                  </div>
                  <span className="text-xs text-stone-500 mt-2">Pay when you receive the order</span>
                  <span className="text-[11px] font-semibold text-amber-700 mt-1.5">
                    No 5% discount · +₹50 COD fee
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary & Promo code */}
          <div className="space-y-6">
            {/* Tulsi Coins Redemption (Only shown when customer has active coins) */}
            {userWallet?.isPhoneVerified && userWallet.balance > 0 && (
              <div className="bg-gradient-to-br from-emerald-50 to-emerald-100/40 border border-emerald-200/80 rounded-2xl p-4 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-base">🪙</span>
                    <h4 className="text-sm font-bold text-stone-900">Tulsi Coins</h4>
                  </div>
                  <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    {userWallet.balance} Coins Available
                  </span>
                </div>

                {canRedeemCoins && maxCoinsApplicable > 0 ? (
                  <label className="flex items-center gap-3 p-3 bg-white border border-emerald-200 rounded-xl cursor-pointer hover:border-emerald-400 transition">
                    <input
                      type="checkbox"
                      checked={useCoins}
                      onChange={(e) => setUseCoins(e.target.checked)}
                      className="w-4 h-4 accent-emerald-700 rounded cursor-pointer"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-stone-900">
                        Redeem {maxCoinsApplicable} Coins (-₹{maxCoinsApplicable})
                      </p>
                      <p className="text-[11px] text-emerald-700 font-medium">
                        Up to 5% of product price applied instantly
                      </p>
                    </div>
                  </label>
                ) : canRedeemCoins ? (
                  <div className="p-3 bg-white/80 border border-emerald-200/80 rounded-xl text-xs">
                    <p className="font-bold text-stone-800">
                      Up to 5% of product price allowed
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Add higher-value products to redeem coins on this order.
                    </p>
                  </div>
                ) : (
                  <div className="p-3 bg-white/80 border border-emerald-200/80 rounded-xl text-xs">
                    <p className="font-bold text-stone-800">
                      Available from your 2nd order
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Coins unlock from your 2nd order (up to 5% of product price). Cancelled orders do not count and their bonus coins are deducted.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Order Summary */}
            <div className="bg-white border border-stone-200/60 rounded-2xl p-6 shadow-xs space-y-4">
              <h3 className="text-lg font-bold text-stone-900 border-b border-stone-100 pb-3">Order Summary</h3>
              
              <ul className="text-stone-500 text-sm font-medium space-y-3">
                <li className="flex justify-between">
                  <span>Total Items</span>
                  <span className="text-stone-950 font-bold">
                    {totalItems + (appliedCouponData?.isBogo ? appliedCouponData.freeQty || 0 : 0)}
                    {appliedCouponData?.isBogo && (appliedCouponData.freeQty || 0) > 0 && (
                      <span className="ml-1.5 text-[11px] text-emerald-700 font-bold">
                        (+{appliedCouponData.freeQty} FREE)
                      </span>
                    )}
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="text-stone-950 font-bold">₹{subtotal.toLocaleString()}</span>
                </li>
                {appliedCoupon && appliedCouponData?.isBogo ? (
                  <li className="flex justify-between text-emerald-700 font-semibold">
                    <span>
                      🎁 BOGO Offer ({appliedCoupon} • 2 Pain Oil @ ₹{appliedCouponData.bogoPrice || 899})
                    </span>
                    <span>
                      {couponDiscount >= 0
                        ? `-₹${couponDiscount.toLocaleString()}`
                        : `+₹${Math.abs(couponDiscount).toLocaleString()}`}
                    </span>
                  </li>
                ) : (
                  appliedCoupon &&
                  couponDiscount > 0 && (
                    <li className="flex justify-between text-emerald-700 font-semibold">
                      <span>
                        Coupon ({appliedCoupon}
                        {appliedCouponData?.discountType === "percentage" ? ` - ${appliedCouponData.discountValue}% OFF` : ""})
                      </span>
                      <span>-₹{couponDiscount.toLocaleString()}</span>
                    </li>
                  )
                )}
                {coinDiscount > 0 && (
                  <li className="flex justify-between text-amber-800 font-semibold">
                    <span className="flex items-center gap-1">🪙 Tulsi Coins Discount</span>
                    <span>-₹{coinDiscount.toLocaleString()}</span>
                  </li>
                )}
                {prepaidDiscount > 0 && (
                  <li className="flex justify-between text-emerald-700 font-bold">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4" /> Prepaid Discount (5% OFF)
                    </span>
                    <span>-₹{prepaidDiscount.toLocaleString()}</span>
                  </li>
                )}
                <li className="flex justify-between">
                  <span>Shipping</span>
                  <span className="text-emerald-750 font-bold">{paymentMethod === "cod" ? "+₹50" : "FREE"}</span>
                </li>
                <hr className="border-stone-100 my-1" />
                <li className="flex justify-between text-base text-stone-950 font-extrabold">
                  <span>Amount to Pay</span>
                  <span className="text-emerald-800">₹{finalTotal.toLocaleString()}</span>
                </li>
              </ul>

              {paymentMethod === "cod" ? (
                <button
                  type="button"
                  onClick={() => setPaymentMethod("razorpay")}
                  className="w-full p-3 bg-gradient-to-r from-emerald-50 to-teal-50 hover:from-emerald-100 hover:to-teal-100 border-2 border-dashed border-emerald-400 rounded-xl text-left transition cursor-pointer flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-extrabold text-emerald-900">
                      Switch to Prepaid &amp; Save ₹{totalPrepaidSavings.toLocaleString()}!
                    </p>
                    <p className="text-[11px] font-medium text-emerald-700">
                      5% OFF (-₹{potentialPrepaidDiscount.toLocaleString()}) + No ₹50 COD fee
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-700 px-2.5 py-1 text-[10px] font-black uppercase text-white">
                    Switch
                  </span>
                </button>
              ) : (
                <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 text-center text-xs font-bold text-emerald-900 flex items-center justify-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                  You save ₹{totalPrepaidSavings.toLocaleString()} extra on Prepaid (5% OFF + Free Delivery)!
                </div>
              )}

              <button
                type="button"
                onClick={handlePlaceOrder}
                disabled={placingOrder}
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-4 rounded-xl transition shadow-md disabled:bg-stone-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer text-sm"
              >
                {placingOrder
                  ? "Placing Order..."
                  : paymentMethod === "razorpay"
                  ? `PAY ONLINE & SAVE ₹${potentialPrepaidDiscount.toLocaleString()} (₹${finalTotal.toLocaleString()})`
                  : "PLACE COD ORDER"}
              </button>
            </div>

            {/* Promo Code Coupon */}
            <div className="bg-white border border-stone-200/60 rounded-2xl p-6 shadow-xs space-y-3">
              <h4 className="text-xs font-semibold text-stone-900 uppercase tracking-wider">Apply Coupon</h4>
              <div className="flex border border-stone-300 overflow-hidden rounded-xl bg-white focus-within:border-emerald-600 transition">
                <input
                  type="text"
                  placeholder="Enter coupon code"
                  value={couponCode}
                  disabled={Boolean(appliedCoupon)}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="w-full outline-hidden bg-transparent text-stone-600 text-sm px-4 py-3 uppercase placeholder:normal-case disabled:opacity-75"
                />
                <button
                  type="button"
                  disabled={Boolean(appliedCoupon && appliedCoupon === couponCode.trim().toUpperCase())}
                  onClick={handleApplyCoupon}
                  className={`px-6 font-bold text-xs uppercase tracking-wider transition text-white ${
                    appliedCoupon && appliedCoupon === couponCode.trim().toUpperCase()
                      ? "bg-emerald-600 cursor-default"
                      : "bg-emerald-700 hover:bg-emerald-800 cursor-pointer"
                  }`}
                >
                  {appliedCoupon && appliedCoupon === couponCode.trim().toUpperCase()
                    ? "Applied ✓"
                    : "Apply"}
                </button>
              </div>
              {couponError && (
                <p className="text-red-500 text-xs font-semibold">{couponError}</p>
              )}
              {appliedCoupon && (
                <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  <p className="text-emerald-800 text-xs font-semibold">
                    {appliedCouponData?.isBogo
                      ? `🎁 ${appliedCoupon}: Buy 1 Get 1 Free applied (2 Bottles @ ₹${appliedCouponData.bogoPrice || 899})`
                      : `Coupon applied: ${appliedCoupon}`}
                  </p>
                  <button
                    type="button"
                    onClick={clearCoupon}
                    className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          </div>
        </form>

        {showCodConfirmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5 border border-stone-100">
              <div className="flex items-center gap-3 border-b border-stone-100 pb-4">
                <div className="size-12 rounded-2xl bg-amber-100/80 text-amber-800 flex items-center justify-center font-bold text-xl shrink-0">
                  📦
                </div>
                <div>
                  <h3 className="font-extrabold text-stone-900 text-lg sm:text-xl">Confirm Cash on Delivery</h3>
                  <p className="text-xs text-stone-500 font-medium">Please confirm your order details below</p>
                </div>
              </div>

              <div className="bg-stone-50 rounded-2xl p-4 space-y-3 text-xs sm:text-sm">
                <div className="flex justify-between items-center text-stone-600">
                  <span>Recipient:</span>
                  <span className="font-bold text-stone-900 text-right max-w-[200px] truncate">{shippingDetails.fullName}</span>
                </div>
                <p className="text-stone-500 text-right text-xs leading-tight">
                  {shippingDetails.street}, {shippingDetails.city}, {shippingDetails.state} - {shippingDetails.pinCode}
                </p>
                <p className="text-stone-500 text-right text-xs font-mono">📱 +91 {shippingDetails.phone}</p>
                <hr className="border-stone-200/80" />
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-stone-700">Payable on Delivery:</span>
                  <span className="font-extrabold text-emerald-800 text-base sm:text-lg">₹{finalTotal.toLocaleString()}</span>
                </div>
                <p className="text-[11px] text-amber-900 font-medium bg-amber-50 p-2.5 rounded-xl border border-amber-200/60 leading-snug">
                  💵 You will pay exact cash to the delivery agent when your package arrives.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowCodConfirmModal(false);
                    setPaymentMethod("razorpay");
                  }}
                  className="w-full p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-extrabold transition cursor-pointer flex items-center justify-between gap-2"
                >
                  <span>
                    Save ₹{totalPrepaidSavings.toLocaleString()} by switching to Prepaid (5% OFF + No ₹50 COD fee)
                  </span>
                  <span className="shrink-0 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
                    Pay Online
                  </span>
                </button>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCodConfirmModal(false)}
                  className="flex-1 py-3.5 px-4 rounded-xl border border-stone-300 text-stone-700 font-bold text-xs sm:text-sm hover:bg-stone-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executePlaceCodOrder}
                  disabled={placingOrder}
                  className="flex-1 py-3.5 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm shadow-md hover:shadow-lg transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {placingOrder ? "Placing..." : "Confirm & Place Order"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-x-hidden lg:max-w-5xl max-lg:max-w-2xl mx-auto  ">
      <div className="grid w-screen lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2    p-6 rounded-md">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (typeof window !== "undefined" && window.history.length > 1) {
                  router.back();
                } else {
                  router.push("/shop");
                }
              }}
            >
              <ArrowLeft className="cursor-pointer " />
            </Button>
            {/* <p className=" font-semibold text-slate-900 ">Back to Home</p> */}
            <h3 className="text-lg font-semibold text-slate-900 ">Your Cart</h3>
          </div>
          <hr className="border-gray-300 mt-4 mb-8" />

          {products.map((p: ProductType, i: number) => {
            const isBogoItem =
              Boolean(appliedCouponData?.isBogo) &&
              isPainOilProduct(p, appliedCouponData?.applicableProductKeyword);
            const bogoUnitPrice = appliedCouponData?.bogoPrice || 899;

            return (
              <div key={i} className="bg-white sm:space-y-6 space-y-8">
                <div className="grid sm:grid-cols-3 items-center gap-4">
                  <div className="sm:col-span-2 flex sm:items-center max-sm:flex-col gap-6">
                    <Link href={`/shop/${p.productId}`} className="w-40 h-40 shrink-0 bg-white p-2 rounded-md block hover:opacity-90 transition-opacity cursor-pointer">
                      <img
                        src={p.image[0]}
                        alt={p.name}
                        className="w-full h-full object-contain"
                      />
                    </Link>

                    <div>
                      <Link href={`/shop/${p.productId}`} className="hover:text-emerald-700 transition-colors">
                        <h4 className="text-[25px] font-semibold text-slate-900 hover:text-emerald-700 transition-colors">
                          {p.name}
                        </h4>
                      </Link>
                      {isBogoItem ? (
                        <span className="inline-block mt-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                          🎁 BUY 1 GET 1 FREE ({p.quantity === 1 ? "1 + 1 FREE = 2 Bottles" : `${p.quantity} Bottles`} @ ₹{bogoUnitPrice})
                        </span>
                      ) : p.quantity >= 2 ? (
                        <span className="inline-block mt-1 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                          🔥 10% Multi-Buy Discount Applied!
                        </span>
                      ) : null}

                      <h6
                        onClick={() => {
                          setModal(true);

                          setDetails({
                            cartItemId: p.cartItemId,
                            productId: p.productId,
                          });
                        }}
                        className="text-xs font-medium text-red-500 cursor-pointer mt-1"
                      >
                        Remove
                      </h6>

                      <div className="flex gap-4 mt-4">
                        <div>
                          <div className="flex items-center px-2.5 py-1.5 border border-gray-300 text-slate-900 text-xs rounded-md">
                            {/* minus */}
                            <span
                              onClick={() => decreaseQuantity(p.productId)}
                              className="cursor-pointer"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="w-2.5 fill-current"
                                viewBox="0 0 124 124"
                              >
                                <path d="M112 50H12C5.4 50 0 55.4 0 62s5.4 12 12 12h100c6.6 0 12-5.4 12-12s-5.4-12-12-12z" />
                              </svg>
                            </span>

                            <span className="mx-3">{p.quantity}</span>

                            {/* plus */}
                            <span
                              onClick={() => increaseQuantity(p.productId)}
                              className="cursor-pointer"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="w-2.5 fill-current"
                                viewBox="0 0 42 42"
                              >
                                <path d="M37.059 16H26V4.941C26 2.224 23.718 0 21 0s-5 2.224-5 4.941V16H4.941C2.224 16 0 18.282 0 21s2.224 5 4.941 5H16v11.059C16 39.776 18.282 42 21 42s5-2.224 5-4.941V26h11.059C39.776 26 42 23.718 42 21s-2.224-5-4.941-5z" />
                              </svg>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* PRICE */}
                  <div className="sm:ml-auto text-right">
                    {isBogoItem ? (
                      <>
                        <h4 className="text-[16px] font-bold text-emerald-800">
                          ₹{(
                            p.quantity === 1
                              ? bogoUnitPrice
                              : Math.floor(p.quantity / 2) * bogoUnitPrice +
                                (p.quantity % 2) * (p.discountPrice ?? p.price)
                          ).toLocaleString()}
                        </h4>
                        <span className="text-[11px] font-semibold text-emerald-700 block">
                          {p.quantity === 1 ? "2 Bottles (1 + 1 FREE)" : `${p.quantity} Bottles (BOGO)`}
                        </span>
                      </>
                    ) : (
                      <>
                        <h4 className="text-[16px] font-bold text-slate-900">
                          ₹{getItemLineTotal(p).toLocaleString()}
                        </h4>
                        {p.quantity >= 2 && (
                          <span className="text-xs text-stone-400 line-through block">
                            ₹{((p.discountPrice ?? p.price) * p.quantity).toLocaleString()}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
                <br />
              </div>
            );
          })}

          {/* ORDER DETAILS */}
          <div className="bg-white rounded-md p-6 md:sticky top-0 h-max">
            <h3 className="text-lg font-semibold text-slate-900">
              Order details
            </h3>
            <hr className="border-gray-300 mt-4 mb-8" />

            <ul className="text-slate-500 font-medium mt-8 space-y-4">
              {multiBuySavings > 0 && (
                <li className="flex flex-wrap gap-4 text-sm text-emerald-700 font-bold">
                  Multi-Buy Savings (10% OFF for 2+ items)
                  <span className="ml-auto text-emerald-700 font-bold">
                    -₹{multiBuySavings.toLocaleString()}
                  </span>
                </li>
              )}
              <li className="flex flex-wrap gap-4 text-sm">
                Discount{" "}
                <span className="ml-auto text-slate-900 font-semibold">
                  -₹{totalDiscount}
                </span>
              </li>
              {appliedCoupon && appliedCouponData?.isBogo ? (
                <li className="flex flex-wrap gap-4 text-sm text-emerald-700 font-bold">
                  🎁 BOGO ({appliedCoupon} • 2 Bottles @ ₹{appliedCouponData.bogoPrice || 899})
                  <span className="ml-auto">
                    {couponDiscount >= 0
                      ? `-₹${couponDiscount.toLocaleString()}`
                      : `+₹${Math.abs(couponDiscount).toLocaleString()}`}
                  </span>
                </li>
              ) : (
                appliedCoupon &&
                couponDiscount > 0 && (
                  <li className="flex flex-wrap gap-4 text-sm text-emerald-700 font-bold">
                    Coupon ({appliedCoupon})
                    <span className="ml-auto">-₹{couponDiscount.toLocaleString()}</span>
                  </li>
                )
              )}
              <li className="flex flex-wrap gap-4 text-sm">
                Shipping{" "}
                <span className="ml-auto text-green-900 font-semibold">
                  Calculated at checkout
                </span>
              </li>
              <li className="flex flex-wrap gap-4 text-sm text-slate-900">
                Total <span className="ml-auto font-semibold">₹{Math.max(1, subtotalAfterCoupon).toLocaleString()}</span>
              </li>
            </ul>

            <div className="mt-8 space-y-3">
              <button 
                onClick={handleProceedToCheckout}
                className="w-full bg-emerald-750 hover:bg-emerald-800 text-white font-semibold py-4 rounded-xl transition-all shadow-md shadow-emerald-700/10 cursor-pointer text-sm tracking-wider uppercase"
              >
                PROCEED TO CHECKOUT
              </button>
              <Link href={"/"}>
                <Button
                  type="button"
                  className="text-sm px-4 py-2.5 w-full font-medium tracking-wide bg-transparent text-slate-900 hover:bg-white border border-gray-300 rounded-md cursor-pointer"
                >
                  Continue Shopping{" "}
                </Button>
              </Link>
            </div>
            <div className="mt-6 space-y-3">
              <p className="text-slate-900 text-sm font-medium">
                Do you have a promo code?
              </p>
              <div className="flex border border-emerald-600 overflow-hidden rounded-md">
                <input
                  type="text"
                  placeholder="Enter coupon code"
                  value={couponCode}
                  disabled={Boolean(appliedCoupon)}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="w-full outline-hidden bg-white text-slate-600 text-sm px-4 py-2.5 uppercase placeholder:normal-case disabled:opacity-75"
                />
                <Button
                  type="button"
                  disabled={Boolean(appliedCoupon && appliedCoupon === couponCode.trim().toUpperCase())}
                  className={`flex items-center justify-center font-medium tracking-wide px-4 text-sm text-white ${
                    appliedCoupon && appliedCoupon === couponCode.trim().toUpperCase()
                      ? "bg-emerald-600 cursor-default"
                      : "bg-emerald-700 hover:bg-emerald-800 cursor-pointer"
                  }`}
                  onClick={handleApplyCoupon}
                >
                  {appliedCoupon && appliedCoupon === couponCode.trim().toUpperCase()
                    ? "Applied ✓"
                    : "Apply"}
                </Button>
              </div>
              {couponError && (
                <p className="text-red-500 font-bold mt-1 text-xs">{couponError}</p>
              )}
              {appliedCoupon && (
                <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                  <p className="text-emerald-800 text-xs font-semibold">
                    {appliedCouponData?.isBogo
                      ? `🎁 ${appliedCoupon}: Buy 1 Get 1 Free applied (2 Bottles @ ₹${appliedCouponData.bogoPrice || 899})`
                      : `Coupon applied: ${appliedCoupon}`}
                  </p>
                  <button
                    type="button"
                    onClick={clearCoupon}
                    className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        {modal && (
          <RemoveProduct
            setProducts={setProducts}
            details={details}
            setDetails={setDetails}
            modal={modal}
            setModal={setModal}
          />
        )}
        <LoginModal
          isOpen={loginModalOpen}
          onClose={() => setLoginModalOpen(false)}
          onSuccess={handleLoginSuccess}
        />
      </div>
    </div>
  );
};
