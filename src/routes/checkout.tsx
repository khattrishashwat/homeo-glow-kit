import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Bot, Minus, Plus, Tag, ShieldCheck, Loader2, X, Trash2, ShoppingBag } from "lucide-react";
import { Section } from "@/components/site/Section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useCart } from "@/lib/cart-store";
import {
  assetUrl,
  formatINR,
  productMrp,
  productsApi,
  couponsApi,
  type CouponValidationResult,
  type Product,
} from "@/services/api";
import { saveDraft, loadDraft, getDraftItems } from "@/lib/order-store";
import { openChatbot } from "@/components/site/FaqChatbot";
import { toast } from "sonner";

const searchSchema = z.object({
  slug: z.string().optional(),
  qty: z.number().optional(),
});

export const Route = createFileRoute("/checkout")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Checkout | MD's Homoeopathy " }, { name: "robots", content: "noindex" }] }),
  component: CheckoutPage,
});

const customerSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid phone"),
  email: z.string().trim().email("Enter a valid email").max(200),
  address_line: z.string().trim().min(5, "Address is required").max(300),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode: z.string().trim().regex(/^[0-9]{4,10}$/, "Enter a valid pincode"),
  consultation_mode: z.enum(["Online", "Offline"]),
  whatsappOptIn: z.boolean().optional(),
});
type CustomerForm = z.infer<typeof customerSchema>;

function CheckoutPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const draft = useMemo(() => loadDraft(), []);
  const { items: cartItems, updateQuantity: updateCartQty, removeItem: removeCartItem } = useCart();

  // Direct "Buy Now" mode when ?slug= is present; otherwise checkout uses cart items (or buy_now draft when returning from /payment)
  const isBuyNow = Boolean(search.slug) || (cartItems.length === 0 && draft?.source === "buy_now" && getDraftItems(draft).length > 0);

  const [buyNowQty, setBuyNowQty] = useState<number>(() => {
    if (search.qty) return Math.max(1, Math.min(20, search.qty));
    if (!search.slug && draft?.source === "buy_now") {
      return getDraftItems(draft)[0]?.quantity || 1;
    }
    return 1;
  });

  const buyNowSlug = search.slug || (draft?.source === "buy_now" ? getDraftItems(draft)[0]?.productSlug : undefined);

  useEffect(() => {
    if (search.slug) {
      setBuyNowQty(Math.max(1, Math.min(20, search.qty || 1)));
    }
  }, [search.slug, search.qty]);

  const activeItems = useMemo(() => {
    if (isBuyNow && buyNowSlug) {
      return [{ productSlug: buyNowSlug, quantity: buyNowQty }];
    }
    if (cartItems.length > 0) {
      return cartItems.map((item) => ({ productSlug: item.slug, quantity: item.quantity }));
    }
    return [];
  }, [isBuyNow, buyNowSlug, buyNowQty, cartItems]);

  const productQueries = useQueries({
    queries: activeItems.map((item) => ({
      queryKey: ["product", item.productSlug],
      queryFn: () => productsApi.bySlug(item.productSlug),
      enabled: Boolean(item.productSlug),
    })),
  });

  const isLoading = activeItems.length > 0 && productQueries.some((q) => q.isLoading);

  const resolvedItems = useMemo(() => {
    const list: Array<{ product: Product; quantity: number }> = [];
    activeItems.forEach((item, idx) => {
      const product = productQueries[idx]?.data?.data;
      if (product) {
        list.push({ product, quantity: item.quantity });
      }
    });
    return list;
  }, [activeItems, productQueries]);

  const [coupon, setCoupon] = useState(draft?.coupon || "");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(draft?.coupon || null);
  const [couponDiscount, setCouponDiscount] = useState<number>(draft?.couponDiscount || 0);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [couponData, setCouponData] = useState<CouponValidationResult | null>(
    draft?.couponData
      ? ({
          couponCode: draft.couponData.code,
          discountType: draft.couponData.discountType as CouponValidationResult["discountType"],
          discountValue: draft.couponData.discountValue,
          discountAmount: draft.couponData.discountAmount,
          maximumDiscount: draft.couponData.maximumDiscount,
          eligibleSubtotal: draft.couponData.eligibleSubtotal,
          isProductSpecific: draft.couponData.isProductSpecific,
          applicableProducts: draft.couponData.applicableProducts,
        } as CouponValidationResult)
      : null,
  );

  // Reset applied coupon if the cart items or quantities change after initial load
  const cartSignature = useMemo(
    () => resolvedItems.map((item) => `${item.product._id}:${item.quantity}`).join("|"),
    [resolvedItems],
  );
  const prevSignatureRef = useRef<string>("");
  useEffect(() => {
    if (!cartSignature) return;
    if (prevSignatureRef.current && prevSignatureRef.current !== cartSignature && appliedCoupon) {
      setAppliedCoupon(null);
      setCouponDiscount(0);
      setCouponData(null);
      toast.info("Cart updated — please re-apply your coupon code.");
    }
    prevSignatureRef.current = cartSignature;
  }, [cartSignature, appliedCoupon]);

  const form = useForm<CustomerForm>({
    resolver: zodResolver(customerSchema),
    defaultValues: draft?.customer || {
      name: "",
      phone: "",
      email: "",
      address_line: "",
      city: "",
      state: "",
      pincode: "",
      consultation_mode: "Online",
      whatsappOptIn: false,
    },
  });

  const totals = useMemo(() => {
    if (resolvedItems.length === 0) return null;

    const subtotal = resolvedItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    const mrpTotal = resolvedItems.reduce((sum, item) => sum + productMrp(item.product) * item.quantity, 0);
    const productDiscount = Math.max(0, mrpTotal - subtotal);

    let cDiscount = 0;
    if (couponData) {
      let eligibleSubtotal = subtotal;
      if (couponData.isProductSpecific && Array.isArray(couponData.applicableProducts) && couponData.applicableProducts.length > 0) {
        const eligibleIds = new Set(couponData.applicableProducts.map((p) => String(p._id)));
        const eligibleSlugs = new Set(couponData.applicableProducts.map((p) => String(p.slug)).filter(Boolean));
        eligibleSubtotal = resolvedItems.reduce((sum, item) => {
          if (eligibleIds.has(String(item.product._id)) || eligibleSlugs.has(String(item.product.slug))) {
            return sum + item.product.price * item.quantity;
          }
          return sum;
        }, 0);
      } else if (typeof couponData.eligibleSubtotal === "number") {
        eligibleSubtotal = couponData.eligibleSubtotal;
      }

      if (couponData.discountType === "PERCENTAGE") {
        cDiscount = Math.round(eligibleSubtotal * (couponData.discountValue / 100));
        if (couponData.maximumDiscount && couponData.maximumDiscount > 0 && cDiscount > couponData.maximumDiscount) {
          cDiscount = couponData.maximumDiscount;
        }
      } else {
        cDiscount = Math.min(couponData.discountValue, eligibleSubtotal);
      }
      cDiscount = Math.max(0, Math.min(cDiscount, subtotal));
    } else if (couponDiscount > 0) {
      cDiscount = Math.min(couponDiscount, subtotal);
    }

    const totalDiscount = productDiscount + cDiscount;
    const delivery = 80;
    const total = Math.max(0, mrpTotal - totalDiscount) + delivery;
    return { subtotal: mrpTotal, sellingSubtotal: subtotal, productDiscount, couponDiscount: cDiscount, discount: totalDiscount, delivery, total };
  }, [resolvedItems, couponData, couponDiscount]);

  const handleQtyChange = (slug: string, nextQty: number, maxQty = 20) => {
    const clamped = Math.max(1, Math.min(maxQty, nextQty));
    if (isBuyNow) {
      setBuyNowQty(clamped);
    } else {
      updateCartQty(slug, clamped);
    }
  };

  const applyCoupon = async () => {
    if (!coupon.trim() || resolvedItems.length === 0 || !totals) return;

    const email = form.getValues("email")?.trim();
    const phone = form.getValues("phone")?.trim();

    try {
      setValidatingCoupon(true);
      const res = await couponsApi.validate({
        code: coupon.trim().toUpperCase(),
        email: email || undefined,
        mobile: phone || undefined,
        items: resolvedItems.map(({ product, quantity }) => ({
          productId: product._id,
          productSlug: product.slug,
          quantity,
          price: product.price,
        })),
        subtotal: totals.sellingSubtotal,
      });

      if (res.success && res.data) {
        setAppliedCoupon(res.data.couponCode);
        setCouponDiscount(res.data.discountAmount);
        setCouponData(res.data);
        toast.success(`Coupon applied! You saved ${formatINR(res.data.discountAmount)}`);
      } else {
        toast.error(res.message || "Invalid coupon code");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to apply coupon");
    } finally {
      setValidatingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponDiscount(0);
    setCouponData(null);
    setCoupon("");
    toast.info("Coupon removed");
  };

  const onSubmit = (values: CustomerForm) => {
    if (resolvedItems.length === 0) return;
    saveDraft({
      source: isBuyNow ? "buy_now" : "cart",
      items: resolvedItems.map(({ product, quantity }) => ({
        productSlug: product.slug,
        quantity,
      })),
      productSlug: resolvedItems[0].product.slug,
      quantity: resolvedItems[0].quantity,
      coupon: appliedCoupon || undefined,
      couponDiscount: totals?.couponDiscount || 0,
      couponData: couponData
        ? {
            code: couponData.couponCode,
            discountType: couponData.discountType,
            discountValue: couponData.discountValue,
            discountAmount: totals?.couponDiscount || couponData.discountAmount,
            maximumDiscount: couponData.maximumDiscount,
            eligibleSubtotal: couponData.eligibleSubtotal,
            isProductSpecific: couponData.isProductSpecific,
            applicableProducts: couponData.applicableProducts,
          }
        : undefined,
      customer: values,
    });
    navigate({ to: "/payment" });
  };

  if (isLoading) {
    return (
      <Section className="py-20 text-center text-muted-foreground">
        <Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin text-primary" />
        Loading checkout...
      </Section>
    );
  }

  if (activeItems.length === 0) {
    return (
      <Section className="py-20 text-center">
        <div className="mx-auto max-w-md rounded-3xl border border-border bg-card p-8 shadow-card">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-leaf-soft text-primary">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold">Your cart is empty</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Add one or more homeopathic treatment kits to your cart to proceed with checkout.
          </p>
          <Button asChild variant="hero" size="lg" className="mt-6 rounded-full">
            <Link to="/shop">Browse Products</Link>
          </Button>
        </div>
      </Section>
    );
  }

  if (resolvedItems.length === 0 || !totals) {
    return (
      <Section className="py-20 text-center">
        <p className="text-destructive font-medium mb-4">Product unavailable. Please return to the shop.</p>
        <Button asChild variant="outline" className="rounded-full">
          <Link to="/shop">Back to Shop</Link>
        </Button>
      </Section>
    );
  }

  const totalUnits = resolvedItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <Section className="py-10">
      <h1 className="font-display text-3xl md:text-4xl font-bold mb-2">Checkout</h1>
      <p className="text-muted-foreground mb-8">Review your order and enter your details.</p>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Order items */}
          <div className="rounded-3xl bg-card border border-border shadow-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-xl font-bold">
                Order Summary ({resolvedItems.length} {resolvedItems.length === 1 ? "product" : "products"},{" "}
                {totalUnits} {totalUnits === 1 ? "unit" : "units"})
              </h2>
              <Link to="/shop" className="text-sm font-semibold text-primary hover:underline">
                + Add more products
              </Link>
            </div>

            <div className="divide-y divide-border">
              {resolvedItems.map(({ product, quantity }) => {
                const maxQty = product.stock && product.stock > 0 ? Math.min(20, product.stock) : 20;
                const img = assetUrl(product.image || product.gallery?.[0]?.url);
                return (
                  <div key={product.slug} className="flex flex-wrap sm:flex-nowrap gap-4 items-center py-4 first:pt-0 last:pb-0">
                    <Link
                      to="/shop/$slug"
                      params={{ slug: product.slug }}
                      className="h-20 w-20 rounded-xl overflow-hidden bg-leaf-soft flex-shrink-0"
                    >
                      {img ? (
                        <img src={img} alt={product.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-muted-foreground">
                          <ShoppingBag className="h-6 w-6" />
                        </div>
                      )}
                    </Link>

                    <div className="flex-1 min-w-0">
                      <Link
                        to="/shop/$slug"
                        params={{ slug: product.slug }}
                        className="font-semibold hover:text-primary line-clamp-2"
                      >
                        {product.name}
                      </Link>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-primary font-bold">{formatINR(product.price)}</span>
                        {productMrp(product) > product.price && (
                          <span className="text-xs text-muted-foreground line-through">
                            {formatINR(productMrp(product))}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 ml-auto">
                      <div className="flex items-center rounded-full border border-border flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => handleQtyChange(product.slug, quantity - 1, maxQty)}
                          className="p-2 hover:bg-accent rounded-l-full transition-colors"
                          aria-label={`Decrease ${product.name} quantity`}
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-10 text-center text-sm font-bold">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => handleQtyChange(product.slug, quantity + 1, maxQty)}
                          disabled={quantity >= maxQty}
                          className="p-2 hover:bg-accent rounded-r-full transition-colors disabled:opacity-40"
                          aria-label={`Increase ${product.name} quantity`}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="text-right min-w-[4.5rem]">
                        <div className="text-sm font-bold">{formatINR(product.price * quantity)}</div>
                      </div>

                      {!isBuyNow && (
                        <button
                          type="button"
                          onClick={() => removeCartItem(product.slug)}
                          className="p-2 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                          aria-label={`Remove ${product.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Customer details */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="rounded-3xl bg-card border border-border shadow-card p-6 space-y-5">
              <h2 className="font-display text-xl font-bold">Delivery & Contact</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Your name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input placeholder="10-digit phone" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="you@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address_line"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Address</FormLabel>
                      <FormControl>
                        <Input placeholder="House no, street, area" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input placeholder="City" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>State</FormLabel>
                      <FormControl>
                        <Input placeholder="State" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="pincode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Pincode</FormLabel>
                      <FormControl>
                        <Input placeholder="6-digit pincode" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="consultation_mode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Consultation Mode</FormLabel>
                    <FormControl>
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="grid grid-cols-2 gap-3">
                        {(["Online"] as const).map((m) => (
                          <Label
                            key={m}
                            className={`flex items-center gap-3 rounded-2xl border-2 p-4 cursor-pointer transition ${
                              field.value === m ? "border-primary bg-leaf-soft" : "border-border hover:border-primary/40"
                            }`}
                          >
                            <RadioGroupItem value={m} />
                            <span className="font-semibold">{m}</span>
                          </Label>
                        ))}
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="whatsappOptIn"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-2.5 space-y-0 pt-1">
                    <FormControl>
                      <Checkbox checked={Boolean(field.value)} onCheckedChange={(v) => field.onChange(Boolean(v))} />
                    </FormControl>
                    <FormLabel className="text-xs font-normal text-muted-foreground leading-relaxed cursor-pointer">
                      I consent to receive order &amp; payment updates on WhatsApp from MD&apos;s Homoeopathy Clinic. (Reply STOP anytime to opt out.)
                    </FormLabel>
                  </FormItem>
                )}
              />

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Button type="submit" variant="hero" size="lg" className="flex-1">
                  Continue to Payment
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => openChatbot("Hi, I need help with my order checkout.")}
                  className="gap-2 border-primary/30 text-foreground hover:bg-leaf-soft hover:text-primary transition-colors"
                >
                  <Bot className="h-4 w-4 text-primary" /> Chatbot Support
                </Button>
              </div>
            </form>
          </Form>
        </div>

        {/* Price summary */}
        <aside className="lg:sticky lg:top-24 h-fit rounded-3xl bg-card border border-border shadow-card p-6 space-y-4">
          <h2 className="font-display text-xl font-bold">Price Details</h2>

          {appliedCoupon ? (
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <Tag className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 font-mono font-bold text-sm text-emerald-700 dark:text-emerald-300">
                    <span>{appliedCoupon}</span>
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-200/70 dark:bg-emerald-800/60 px-1.5 py-0.5 rounded-full">
                      APPLIED
                    </span>
                  </div>
                  <div className="text-xs text-emerald-600 dark:text-emerald-400">
                    Extra {formatINR(totals.couponDiscount)} discount
                  </div>
                  {couponData?.isProductSpecific && couponData.applicableProducts && couponData.applicableProducts.length > 0 && (
                    <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
                      Applies to:{" "}
                      {couponData.applicableProducts
                        .map((p) => p.name)
                        .filter(Boolean)
                        .join(", ")}
                    </div>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={removeCoupon}
                className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive px-2"
              >
                <X className="h-3.5 w-3.5 mr-1" /> Remove
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  className="pl-9 uppercase font-mono tracking-wider"
                  disabled={validatingCoupon}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      applyCoupon();
                    }
                  }}
                />
              </div>
              <Button
                type="button"
                variant="soft"
                onClick={applyCoupon}
                disabled={validatingCoupon || !coupon.trim()}
              >
                {validatingCoupon ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
              </Button>
            </div>
          )}

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Product total</span>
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
                <span>Coupon discount ({appliedCoupon})</span>
                <span>− {formatINR(totals.couponDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery</span>
              <span>{totals.delivery === 0 ? "FREE" : formatINR(totals.delivery)}</span>
            </div>
            <div className="border-t border-border pt-3 flex justify-between text-lg font-bold">
              <span>Total</span>
              <span className="text-primary">{formatINR(totals.total)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground rounded-xl bg-leaf-soft/60 p-3">
            <ShieldCheck className="h-4 w-4 text-primary" /> 100% secure checkout & easy refunds
          </div>

          <Link to="/shop" className="block text-center text-sm text-primary font-semibold hover:underline">
            ← Continue shopping
          </Link>
        </aside>
      </div>
    </Section>
  );
}
