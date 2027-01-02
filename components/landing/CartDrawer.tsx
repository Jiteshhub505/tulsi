"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Minus, Trash2, Loader2, ShoppingBag, Sparkles, X } from "lucide-react";
import axios from "axios";
import { useDebouncedCallback } from "use-debounce";
import PlaceOrderButton from "@/components/payment/PlaceOrderButton";
import { SheetContent, SheetHeader, SheetTitle, SheetClose } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { BUILTIN_BOGO_CODE, isPainOilProduct } from "@/lib/coupons/bogo";
import { getPrepaidDiscount } from "@/lib/pricing";

export type ProductType = {
  cartItemId: string;
  discountPrice: number;
  image: string[];
  name: string;
  price: number;
  productId: number;
  quantity: number;
};

import { useLanguage } from "@/context/language-context";
import {
  trackBeginCheckout,
  trackViewCart,
  trackAddToCart,
  trackRemoveFromCart,
} from "@/lib/gtm";

export default function CartDrawer() {
  const { t, translateText } = useLanguage();
  const [products, setProducts] = useState<ProductType[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [appliedCouponData, setAppliedCouponData] = useState<{
    code: string;
    discountAmount: number;
    isBogo?: boolean;
    bogoPrice?: number;
    applicableProductKeyword?: string;
    freeQty?: number;
  } | null>(null);
  const [couponError, setCouponError] = useState("");
  const router = useRouter();

  const fetchCart = async () => {
    try {
      const response = await axios.get("/api/cart/fetchcart");
      if (response.data.success) {
        setProducts(response.data.items);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error(error);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
    window.addEventListener("cart-updated", fetchCart);
    return () => window.removeEventListener("cart-updated", fetchCart);
  }, []);

  const updateQuantity = async (
    productId: number,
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

  const decreaseQuantity = (productId: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.productId !== productId) return p;
        if (p.quantity > 1) {
          const updated = p.quantity - 1;
          trackRemoveFromCart(p, 1);
          debouncedServer(p.productId, updated, p.cartItemId);
          return { ...p, quantity: updated };
        }
        return p;
      })
    );
  };

  const increaseQuantity = (productId: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.productId !== productId) return p;
        const updated = p.quantity + 1;
        trackAddToCart(p, 1);
        debouncedServer(p.productId, updated, p.cartItemId);
        return { ...p, quantity: updated };
      })
    );
  };

  const removeItem = async (productId: number, cartItemId: string) => {
    const itemToRemove = products.find((p) => p.productId === productId);
    if (itemToRemove) {
      trackRemoveFromCart(itemToRemove, itemToRemove.quantity);
    }
    setProducts((prev) => prev.filter((p) => p.productId !== productId));
    try {
      const response = await axios.delete("/api/cart/deletecart", {
        data: { cartItemId, productId },
      });
      if (response.data.success) {
        console.log("Removed from DB");
        window.dispatchEvent(new Event("cart-updated"));
      }
    } catch (error) {
      console.error(error);
    }
  };

  const getItemUnitPrice = (p: ProductType) => {
    const base = p.discountPrice ?? p.price;
    return p.quantity >= 2 ? Math.round(base * 0.9) : base;
  };

  const getItemLineTotal = (p: ProductType) => {
    return getItemUnitPrice(p) * p.quantity;
  };

  const subtotal = products.reduce((sum, p) => sum + getItemLineTotal(p), 0);
  const hasPainOilInCart = products.some((p) => isPainOilProduct(p));

  const multiBuySavings = products.reduce((sum, p) => {
    if (p.quantity >= 2) {
      const base = p.discountPrice ?? p.price;
      return sum + (base * p.quantity - getItemLineTotal(p));
    }
    return sum;
  }, 0);

  const couponDiscount = appliedCouponData ? appliedCouponData.discountAmount : 0;
  const total = Math.max(1, subtotal - couponDiscount);

  const clearDrawerCoupon = () => {
    setAppliedCoupon(null);
    setAppliedCouponData(null);
    setCouponCode("");
    setCouponError("");
    if (typeof window !== "undefined") {
      localStorage.removeItem("tulsiveda_applied_coupon");
    }
  };

  const applyDrawerCoupon = async (rawCode: string, silent = false) => {
    setCouponError("");
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      clearDrawerCoupon();
      return;
    }
    try {
      const activePhone =
        (typeof window !== "undefined" ? localStorage.getItem("tulsiveda_user_phone") : "") || "";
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
          toast.success(res.data.message || `Coupon ${res.data.code} applied!`);
        }
      } else {
        setCouponError(res.data.message || "Invalid coupon code");
        setAppliedCoupon(null);
        setAppliedCouponData(null);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || "Invalid coupon code";
      setCouponError(msg);
      setAppliedCoupon(null);
      setAppliedCouponData(null);
      if (!silent) toast.error(msg);
    }
  };

  useEffect(() => {
    if (loading || products.length === 0) return;
    const saved =
      typeof window !== "undefined" ? localStorage.getItem("tulsiveda_applied_coupon") : null;
    const target = appliedCoupon || saved;
    if (target) {
      applyDrawerCoupon(target, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, products]);

  return (
    <SheetContent className="flex flex-col h-full w-full sm:w-[400px] md:w-[480px] p-5 sm:p-6 bg-white dark:bg-zinc-950 border-l border-zinc-150 dark:border-zinc-800">
      <SheetHeader className="pb-3 sm:pb-4">
        <SheetTitle className="text-xl font-bold flex items-center gap-2 text-zinc-900 dark:text-zinc-50">
          <ShoppingBag className="size-5 text-emerald-700" />
          {t("Your Shopping Cart")}
          {products.length > 0 && (
            <span className="ml-auto text-sm font-medium text-zinc-500">{products.length} {t("Items")}</span>
          )}
        </SheetTitle>
      </SheetHeader>
      <Separator />

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="animate-spin size-8 text-emerald-700" />
        </div>
      ) : products.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-4">
          <div className="rounded-full bg-zinc-50 dark:bg-zinc-900 p-4 border border-zinc-100 dark:border-zinc-800">
            <ShoppingBag className="size-8 text-zinc-400" />
          </div>
          <h3 className="font-semibold text-zinc-900 dark:text-zinc-100 text-lg">{t("Your cart is empty")}</h3>
          <p className="text-zinc-500 text-sm max-w-[240px]">
            {t("Add some premium Ayurvedic supplements to get started.")}
          </p>
        </div>
      ) : (
        <>
          {/* Scrollable list of items */}
          <div className="flex-1 overflow-y-auto pr-1 py-3 sm:py-4 space-y-3 sm:space-y-4">
            {products.map((p, i) => {
              const basePrice = p.discountPrice ?? p.price;
              const lineTotal = getItemLineTotal(p);
              return (
                <div
                  key={i}
                  className="flex gap-3 sm:gap-4 p-3 sm:p-3.5 bg-zinc-50 dark:bg-zinc-900 rounded-xl border border-zinc-100 dark:border-zinc-800 items-start relative group"
                >
                  <SheetClose asChild>
                    <Link href={`/shop/${p.productId}`} className="size-20 sm:size-20 bg-white dark:bg-zinc-800 p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 shrink-0 block hover:opacity-90 transition-opacity">
                      <img
                        src={p.image[0]}
                        alt={translateText(p.name)}
                        className="w-full h-full object-contain"
                      />
                    </Link>
                  </SheetClose>

                  <div className="flex-1 min-w-0 pr-6">
                    <SheetClose asChild>
                      <Link href={`/shop/${p.productId}`} className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors">
                        <h4 className="font-bold text-zinc-900 dark:text-zinc-50 text-sm line-clamp-2 leading-snug hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors">
                          {translateText(p.name, (p as any).nameHi)}
                        </h4>
                      </Link>
                    </SheetClose>
                    {appliedCouponData?.isBogo &&
                    isPainOilProduct(p, appliedCouponData.applicableProductKeyword) ? (
                      <span className="inline-block mt-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        🎁 BOGO Applied: {p.quantity === 1 ? "2 Bottles (1 + 1 FREE)" : `${p.quantity} Bottles`} @ ₹{appliedCouponData.bogoPrice || 899}
                      </span>
                    ) : p.quantity >= 2 ? (
                      <span className="inline-block mt-1 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                        🔥 10% Multi-Buy Discount
                      </span>
                    ) : null}
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="text-zinc-900 dark:text-zinc-50 font-bold text-base">
                        ₹{(
                          appliedCouponData?.isBogo &&
                          isPainOilProduct(p, appliedCouponData.applicableProductKeyword)
                            ? p.quantity === 1
                              ? appliedCouponData.bogoPrice || 899
                              : Math.floor(p.quantity / 2) * (appliedCouponData.bogoPrice || 899) +
                                (p.quantity % 2) * basePrice
                            : lineTotal
                        ).toLocaleString()}
                      </span>
                      {appliedCouponData?.isBogo &&
                      isPainOilProduct(p, appliedCouponData.applicableProductKeyword) ? (
                        <span className="line-through text-zinc-400 text-xs">
                          ₹{(p.price * Math.max(2, p.quantity)).toLocaleString()}
                        </span>
                      ) : p.quantity >= 2 ? (
                        <span className="line-through text-zinc-400 text-xs">
                          ₹{(basePrice * p.quantity).toLocaleString()}
                        </span>
                      ) : p.discountPrice ? (
                        <span className="line-through text-zinc-400 text-xs">
                          ₹{p.price}
                        </span>
                      ) : null}
                    </div>

                    {/* Qty Controls — large touch targets */}
                    <div className="flex items-center mt-3 border border-zinc-200 dark:border-zinc-700 rounded-lg w-fit bg-white dark:bg-zinc-800">
                      <button
                        onClick={() => decreaseQuantity(p.productId)}
                        className="py-2 px-3 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors rounded-l-lg cursor-pointer active:bg-zinc-200"
                        disabled={p.quantity <= 1}
                      >
                        <Minus className="size-3.5 text-zinc-600 dark:text-zinc-300" />
                      </button>
                      <span className="text-zinc-800 dark:text-zinc-200 px-4 text-sm font-bold">
                        {p.quantity}
                      </span>
                      <button
                        onClick={() => increaseQuantity(p.productId)}
                        className="py-2 px-3 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors rounded-r-lg cursor-pointer active:bg-zinc-200"
                      >
                        <Plus className="size-3.5 text-zinc-600 dark:text-zinc-300" />
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={() => removeItem(p.productId, p.cartItemId)}
                    className="absolute top-3 right-3 text-zinc-400 hover:text-red-500 transition-colors p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              );
            })}
          </div>

          <Separator />

          {/* Available Coupon / Applied Coupon in Cart Drawer */}
          {(appliedCoupon || products.some((p) => isPainOilProduct(p))) && (
            <div className="pt-3 pb-1">
              {appliedCoupon ? (
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="rounded bg-[#0c392b] px-2 py-0.5 text-[10px] font-black tracking-wider text-[#d4fc34]">
                      {appliedCoupon}
                    </span>
                    <span className="font-bold text-emerald-900 truncate">
                      {appliedCouponData?.isBogo
                        ? "Buy 1 Get 1 Free applied"
                        : "Coupon applied"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={clearDrawerCoupon}
                    className="shrink-0 inline-flex items-center gap-0.5 text-red-600 hover:text-red-700 font-bold cursor-pointer"
                    aria-label="Remove coupon"
                  >
                    <X className="size-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-900">
                    <Sparkles className="size-3 text-[#7db73c]" />
                    Available Coupon
                  </span>
                  <div className="flex items-center justify-between gap-2.5 rounded-xl border-2 border-dashed border-[#7db73c]/70 bg-gradient-to-r from-[#f3f9ee] via-white to-[#faf7e8] px-3 py-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-[#0c392b] px-2 py-0.5 text-[10px] font-black tracking-widest text-[#d4fc34]">
                          {BUILTIN_BOGO_CODE}
                        </span>
                        <span className="rounded-full bg-[#d4fc34] px-2 py-0.5 text-[9px] font-black uppercase text-[#0c392b]">
                          1 + 1 Free
                        </span>
                      </div>
                      <p className="text-[11px] font-bold text-zinc-700 truncate">
                        Buy 1 Get 1 FREE on Pain Oil
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyDrawerCoupon(BUILTIN_BOGO_CODE)}
                      className="shrink-0 rounded-full bg-[#0c392b] hover:bg-[#06241b] px-3.5 py-1.5 text-[11px] font-extrabold text-white shadow-xs transition-all active:scale-95 cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Cart Summary & Checkout */}
          <div className="pt-4 space-y-4 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50">
            <div className="space-y-1.5 text-sm font-medium text-zinc-500 dark:text-zinc-400">
              <div className="flex justify-between">
                <span>{t("Subtotal")}</span>
                <span className="text-zinc-900 dark:text-zinc-50 font-semibold">
                  ₹{(appliedCouponData?.isBogo ? subtotal - couponDiscount : subtotal).toLocaleString()}
                </span>
              </div>
              {multiBuySavings > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold text-xs">
                  <span>10% Multi-Buy Discount</span>
                  <span>-₹{multiBuySavings.toLocaleString()}</span>
                </div>
              )}
              {appliedCoupon && (
                <div className="flex justify-between text-emerald-700 font-bold text-xs">
                  <span>
                    {appliedCouponData?.isBogo
                      ? `🎁 BOGO (${appliedCoupon})`
                      : `Coupon (${appliedCoupon})`}
                  </span>
                  <span>
                    {appliedCouponData?.isBogo
                      ? "1 Bottle Free"
                      : couponDiscount >= 0
                        ? `-₹${couponDiscount.toLocaleString()}`
                        : `+₹${Math.abs(couponDiscount).toLocaleString()}`}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="text-emerald-700 font-semibold">Calculated at checkout</span>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between text-base text-zinc-900 dark:text-zinc-50 font-bold">
                <span>Total</span>
                <span>₹{total.toLocaleString()}</span>
              </div>
            </div>

            <div className="pt-2 space-y-2.5">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                <span className="font-bold text-emerald-900">
                  Extra 5% OFF on Prepaid Orders + FREE Delivery
                </span>
                <span className="shrink-0 rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-black text-white">
                  Save ₹{getPrepaidDiscount(total)}
                </span>
              </div>
              <SheetClose asChild>
                <Link
                  href="/cart?checkout=true"
                  className="w-full"
                  onClick={() => trackBeginCheckout(products, total)}
                >
                  <Button className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold py-6 rounded-xl transition-all shadow-md cursor-pointer text-sm tracking-wider uppercase">
                    {t("Proceed to Checkout")}
                  </Button>
                </Link>
              </SheetClose>
            </div>
          </div>
        </>
      )}
    </SheetContent>
  );
}
