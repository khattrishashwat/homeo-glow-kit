import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { ShieldCheck, Loader2, CreditCard, Smartphone, Building2 } from "lucide-react";
import { Section } from "@/components/site/Section";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { assetUrl, formatINR, ordersApi, productMrp, productsApi, type Product } from "@/services/api";
import { clearDraft, getDraftItems, loadDraft, saveLastOrder } from "@/lib/order-store";
import { useCart } from "@/lib/cart-store";

export const Route = createFileRoute("/payment")({
  head: () => ({ meta: [{ title: "Payment | MD's Homoeopathy " }, { name: "robots", content: "noindex" }] }),
  component: PaymentPage,
});

const METHODS = [
  { id: "UPI", label: "UPI", desc: "GPay, PhonePe, Paytm", icon: Smartphone },
  { id: "Card", label: "Card", desc: "Credit / Debit card", icon: CreditCard },
  { id: "NetBanking", label: "Net Banking", desc: "All major banks", icon: Building2 },
] as const;

function PaymentPage() {
  const navigate = useNavigate();
  const { clearCart } = useCart();
  const [draft, setDraft] = useState(loadDraft());
  const [method, setMethod] = useState<typeof METHODS[number]["id"]>("UPI");
  const [processing, setProcessing] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<any>(null);
  const [orderId] = useState(() => "MDH-" + Math.random().toString(36).slice(2, 8).toUpperCase());

  const draftItems = useMemo(() => getDraftItems(draft), [draft]);

  const productQueries = useQueries({
    queries: draftItems.map((item) => ({
      queryKey: ["product", item.productSlug],
      queryFn: () => productsApi.bySlug(item.productSlug),
      enabled: Boolean(item.productSlug),
    })),
  });

  const isLoading = draftItems.length > 0 && productQueries.some((q) => q.isLoading);

  const resolvedItems = useMemo(() => {
    const list: Array<{ product: Product; quantity: number }> = [];
    draftItems.forEach((item, idx) => {
      const product = productQueries[idx]?.data?.data;
      if (product) {
        list.push({ product, quantity: item.quantity });
      }
    });
    return list;
  }, [draftItems, productQueries]);

  const isNavigatingRef = useRef(false);

  useEffect(() => {
    if (isNavigatingRef.current) return;
    if (!draft || !draft.customer || draftItems.length === 0) {
      toast.error("Please complete checkout first");
      navigate({ to: "/checkout" });
    }
  }, [draft, draftItems.length, navigate]);

  const totals = useMemo(() => {
    if (resolvedItems.length === 0 || !draft) return null;
    const subtotal = resolvedItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    const mrpTotal = resolvedItems.reduce((sum, item) => sum + productMrp(item.product) * item.quantity, 0);
    const productDiscount = Math.max(0, mrpTotal - subtotal);

    let couponDiscount = draft.couponDiscount || 0;
    if (draft.couponData) {
      let eligibleSubtotal = subtotal;
      if (
        draft.couponData.isProductSpecific &&
        Array.isArray(draft.couponData.applicableProducts) &&
        draft.couponData.applicableProducts.length > 0
      ) {
        const eligibleIds = new Set(draft.couponData.applicableProducts.map((p) => String(p._id)));
        const eligibleSlugs = new Set(draft.couponData.applicableProducts.map((p) => String(p.slug)).filter(Boolean));
        eligibleSubtotal = resolvedItems.reduce((sum, item) => {
          if (eligibleIds.has(String(item.product._id)) || eligibleSlugs.has(String(item.product.slug))) {
            return sum + item.product.price * item.quantity;
          }
          return sum;
        }, 0);
      } else if (typeof draft.couponData.eligibleSubtotal === "number") {
        eligibleSubtotal = draft.couponData.eligibleSubtotal;
      }

      if (draft.couponData.discountType === "PERCENTAGE") {
        couponDiscount = Math.round(eligibleSubtotal * (draft.couponData.discountValue / 100));
        if (
          draft.couponData.maximumDiscount &&
          draft.couponData.maximumDiscount > 0 &&
          couponDiscount > draft.couponData.maximumDiscount
        ) {
          couponDiscount = draft.couponData.maximumDiscount;
        }
      } else {
        couponDiscount = Math.min(draft.couponData.discountValue, eligibleSubtotal);
      }
      couponDiscount = Math.max(0, Math.min(couponDiscount, subtotal));
    } else {
      couponDiscount = Math.min(couponDiscount, subtotal);
    }

    const totalDiscount = productDiscount + couponDiscount;
    const delivery = 80;
    const total = Math.max(0, mrpTotal - totalDiscount) + delivery;
    return { subtotal: mrpTotal, productDiscount, couponDiscount, discount: totalDiscount, delivery, total };
  }, [resolvedItems, draft]);

  if (isLoading) {
    return (
      <Section className="py-20 text-center text-muted-foreground">
        <Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin text-primary" />
        Preparing payment...
      </Section>
    );
  }

  if (resolvedItems.length === 0 || !draft || !draft.customer || !totals) return null;

  const summaryName =
    resolvedItems.length > 1
      ? `${resolvedItems[0].product.name} + ${resolvedItems.length - 1} more`
      : resolvedItems[0].product.name;
  const totalUnits = resolvedItems.reduce((sum, item) => sum + item.quantity, 0);

  const finalizeSuccess = (order: any, paymentMethodLabel: string, totalAmount: number) => {
    saveLastOrder({
      id: order._id,
      order_number: order.order_number,
      items: resolvedItems.map(({ product, quantity }) => ({
        name: product.name,
        quantity,
        price: product.price,
      })),
      product_name: summaryName,
      quantity: totalUnits,
      total: totalAmount,
      payment_method: paymentMethodLabel,
      payment_status: "paid",
      consultation_mode: draft.customer!.consultation_mode,
      name: draft.customer!.name,
      phone: draft.customer!.phone,
    });
    isNavigatingRef.current = true;
    if (draft.source !== "buy_now") {
      clearCart();
    }
    clearDraft();
    setDraft(null);
    setProcessing(false);
    navigate({ to: "/order-success" });
  };

  const handlePay = async () => {
    setProcessing(true);

    const payload = {
      items: resolvedItems.map(({ product, quantity }) => ({
        productId: product._id,
        productSlug: product.slug,
        quantity,
      })),
      discount: totals.discount,
      shipping_cost: 80,
      coupon_code: draft.coupon || undefined,
      payment_method: "online",
      customer_name: draft.customer!.name,
      customer_email: draft.customer!.email,
      customer_phone: draft.customer!.phone,
      shipping_address: {
        street: draft.customer!.address_line,
        city: draft.customer!.city,
        state: draft.customer!.state,
        postal_code: draft.customer!.pincode,
        country: "India",
      },
      notes: `Payment method: ${method}; consultation mode: ${draft.customer!.consultation_mode}; coupon: ${draft.coupon || "none"}`,
      payment_status: "pending" as const,
      whatsappOptIn: Boolean(draft.customer!.whatsappOptIn),
      order_status: "pending" as const,
    };

    try {
      let res: any;
      if (pendingOrder && pendingOrder._id) {
        res = await ordersApi.retryPayment(pendingOrder._id);
      } else {
        res = await ordersApi.create(payload);
        if (res?.data) {
          setPendingOrder(res.data);
        }
      }
      const order = res.data;
      const razorpayOrder = (res as any).razorpayOrder;

      // Zero-total order completed directly on backend without Razorpay
      if (!razorpayOrder && order?.payment_status === "completed") {
        toast.success("Order placed successfully!");
        finalizeSuccess(order, "Coupon (Zero Total)", order.total ?? totals.total);
        return;
      }

      // Online payment via Razorpay
      const RazorpayClass = typeof window !== "undefined" ? (window as any).Razorpay : null;
      if (!RazorpayClass) {
        throw new Error("Razorpay checkout failed to load. Please check your internet connection.");
      }

      const razorpayKey = (
        razorpayOrder?.key ||
        import.meta.env.VITE_RAZORPAY_KEY_ID ||
        import.meta.env.VITE_RAZORPAY_KEY ||
        ""
      ).trim();

      if (!razorpayKey) {
        throw new Error("Razorpay payment gateway key is missing. Please contact clinic support.");
      }

      const options = {
        key: razorpayKey,
        amount: (razorpayOrder?.amount ?? totals.total) * 100, // paise
        currency: razorpayOrder?.currency || "INR",
        name: "MD's Homoeopathy",
        description: `Order #${order.order_number || order._id} - ${summaryName}`,
        ...(razorpayOrder?.orderId ? { order_id: razorpayOrder.orderId } : {}),
        prefill: {
          name: draft.customer!.name,
          email: draft.customer!.email,
          contact: draft.customer!.phone,
        },
        theme: {
          color: "#10b981",
        },
        handler: async (resp: { razorpay_payment_id: string; razorpay_order_id?: string; razorpay_signature?: string }) => {
          try {
            toast.loading("Verifying payment...", { id: "order-verify" });
            await ordersApi.verifyPayment({
              orderId: order._id,
              razorpay_order_id: resp.razorpay_order_id || razorpayOrder?.orderId || "",
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature || "",
            });
            toast.dismiss("order-verify");
            toast.success("Payment verified! Order placed successfully.");
            finalizeSuccess(order, method, totals.total);
          } catch (err: any) {
            toast.dismiss("order-verify");
            console.error("[payment verification error]:", err);
            toast.error(err.message || "Payment verification failed. Please contact support.");
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setProcessing(false);
            toast.info("Payment window closed. You can retry payment anytime.");
          },
        },
      };

      const rzp = new RazorpayClass(options);
      rzp.on("payment.failed", function (resp: any) {
        setProcessing(false);
        toast.error(resp.error?.description || "Payment failed. Please try again.");
      });
      rzp.open();
    } catch (error: any) {
      setProcessing(false);
      console.error(error);
      toast.error(error.message || "Order placement failed. Please try again.");
    }
  };

  return (
    <Section className="py-10">
      <h1 className="font-display text-3xl md:text-4xl font-bold mb-2">Payment</h1>
      <p className="text-muted-foreground mb-8">Choose how you'd like to pay. Your details are encrypted and secure.</p>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 rounded-3xl bg-card border border-border shadow-card p-6">
          <h2 className="font-display text-xl font-bold mb-4">Select Payment Method</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {METHODS.map((m) => {
              const active = method === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setMethod(m.id)}
                  className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${
                    active ? "border-primary bg-leaf-soft" : "border-border hover:border-primary/40"
                  }`}
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-card shadow-soft">
                    <m.icon className="h-5 w-5 text-primary" />
                  </span>
                  <div>
                    <div className="font-semibold">{m.label}</div>
                    <div className="text-xs text-muted-foreground">{m.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <Button onClick={handlePay} disabled={processing} variant="hero" size="lg" className="w-full mt-6">
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Processing payment...
              </>
            ) : (
              `Pay ${formatINR(totals.total)} Securely Online`
            )}
          </Button>

          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" /> 256-bit SSL encrypted • Official Razorpay Secure Integration
          </div>
        </div>

        <aside className="rounded-3xl bg-card border border-border shadow-card p-6 h-fit">
          <h2 className="font-display text-xl font-bold mb-4">Order Summary</h2>
          <div className="text-xs text-muted-foreground mb-2">Order ID</div>
          <div className="font-mono text-sm font-bold mb-4">{orderId}</div>

          <div className="space-y-3">
            {resolvedItems.map(({ product, quantity }) => (
              <div key={product.slug} className="flex gap-3 items-center">
                <img
                  src={assetUrl(product.image || product.gallery?.[0]?.url)}
                  alt={product.name}
                  className="h-14 w-14 rounded-xl object-cover bg-leaf-soft shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm line-clamp-1">{product.name}</div>
                  <div className="text-xs text-muted-foreground">
                    Qty {quantity} × {formatINR(product.price)}
                  </div>
                </div>
                <div className="text-sm font-semibold">{formatINR(product.price * quantity)}</div>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-2 text-sm border-t border-border pt-4">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatINR(totals.subtotal)}</span>
            </div>
            {totals.productDiscount > 0 && (
              <div className="flex justify-between text-success">
                <span>Product discount</span>
                <span>− {formatINR(totals.productDiscount)}</span>
              </div>
            )}
            {totals.couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                <span>Coupon ({draft.coupon})</span>
                <span>− {formatINR(totals.couponDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery</span>
              <span>{totals.delivery === 0 ? "FREE" : formatINR(totals.delivery)}</span>
            </div>
            <div className="border-t border-border pt-2 flex justify-between text-lg font-bold">
              <span>Total</span>
              <span className="text-primary">{formatINR(totals.total)}</span>
            </div>
          </div>
          <Link
            to="/checkout"
            search={draft.source === "buy_now" ? { slug: resolvedItems[0].product.slug, qty: resolvedItems[0].quantity } : undefined}
            className="block mt-5 text-center text-xs text-primary hover:underline"
          >
            ← Edit details
          </Link>
        </aside>
      </div>
    </Section>
  );
}
