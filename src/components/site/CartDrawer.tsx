import { Link } from "@tanstack/react-router";
import { Minus, Plus, ShoppingBag, Trash2, ArrowRight } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart-store";
import { assetUrl, formatINR } from "@/services/api";

const DELIVERY_CHARGE = 80;

export function CartDrawer() {
  const { items, totalItems, subtotal, mrpTotal, isOpen, setIsOpen, closeCart, updateQuantity, removeItem, clearCart } =
    useCart();

  const productSavings = Math.max(0, mrpTotal - subtotal);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent side="right" className="flex w-full flex-col p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-6 py-5 text-left">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-leaf-soft text-primary">
              <ShoppingBag className="h-4 w-4" />
            </span>
            <div>
              <SheetTitle className="font-display text-xl font-bold">
                Your Cart {totalItems > 0 ? `(${totalItems})` : ""}
              </SheetTitle>
              <SheetDescription className="text-xs">
                Combine multiple remedies in a single order.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-full bg-leaf-soft text-primary">
              <ShoppingBag className="h-7 w-7" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold">Your cart is empty</h3>
            <p className="mt-1.5 text-sm text-muted-foreground max-w-xs">
              Add 2 or more homeopathic treatment kits to order them together in one checkout.
            </p>
            <Button asChild variant="hero" className="mt-6 rounded-full" onClick={closeCart}>
              <Link to="/shop">Browse Products</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {items.map((item) => {
                const maxQty = item.stock && item.stock > 0 ? Math.min(20, item.stock) : 20;
                const img = assetUrl(item.image);
                return (
                  <div
                    key={item.slug}
                    className="flex gap-3.5 rounded-2xl border border-border bg-card p-3.5 shadow-2xs"
                  >
                    <Link
                      to="/shop/$slug"
                      params={{ slug: item.slug }}
                      onClick={closeCart}
                      className="h-18 w-18 shrink-0 overflow-hidden rounded-xl bg-leaf-soft"
                    >
                      {img ? (
                        <img src={img} alt={item.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-muted-foreground">
                          <ShoppingBag className="h-5 w-5" />
                        </div>
                      )}
                    </Link>

                    <div className="flex flex-1 flex-col min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to="/shop/$slug"
                          params={{ slug: item.slug }}
                          onClick={closeCart}
                          className="font-semibold text-sm leading-snug hover:text-primary line-clamp-2"
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeItem(item.slug)}
                          className="rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-sm font-bold text-primary">{formatINR(item.price)}</span>
                        {item.compare_price && item.compare_price > item.price && (
                          <span className="text-xs text-muted-foreground line-through">
                            {formatINR(item.compare_price)}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-full border border-border bg-background">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.slug, item.quantity - 1)}
                            className="p-1.5 hover:bg-accent rounded-l-full transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.slug, Math.min(maxQty, item.quantity + 1))}
                            disabled={item.quantity >= maxQty}
                            className="p-1.5 hover:bg-accent rounded-r-full transition-colors disabled:opacity-40"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <span className="text-sm font-bold text-foreground">
                          {formatINR(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-border bg-card px-6 py-5 space-y-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal ({totalItems} items)</span>
                  <span className="font-medium">{formatINR(subtotal)}</span>
                </div>
                {productSavings > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Product savings</span>
                    <span>− {formatINR(productSavings)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Delivery</span>
                  <span>{formatINR(DELIVERY_CHARGE)}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-2.5 text-base font-bold">
                  <span>Estimated Total</span>
                  <span className="text-primary">{formatINR(subtotal + DELIVERY_CHARGE)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Button asChild variant="hero" size="lg" className="w-full rounded-full" onClick={closeCart}>
                  <Link to="/checkout">
                    Proceed to Checkout <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>
                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={closeCart}
                    asChild
                    className="text-xs text-primary"
                  >
                    <Link to="/shop">+ Add more products</Link>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={clearCart}
                    className="text-xs text-muted-foreground hover:text-destructive"
                  >
                    Clear cart
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
