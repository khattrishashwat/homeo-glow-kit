import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Product } from "@/services/api";

export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  price: number;
  compare_price?: number;
  image?: string;
  stock?: number;
  in_stock?: boolean;
  quantity: number;
};

type CartContextValue = {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  mrpTotal: number;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  openCart: () => void;
  closeCart: () => void;
  addItem: (product: Product, qty?: number, options?: { openDrawer?: boolean }) => void;
  updateQuantity: (slug: string, quantity: number) => void;
  removeItem: (slug: string) => void;
  clearCart: () => void;
  getItemQuantity: (slug: string) => number;
};

const CART_STORAGE_KEY = "mdh_cart_items";
const DEFAULT_MAX_QTY = 20;

const CartContext = createContext<CartContextValue | null>(null);

function readStoredCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item && typeof item.slug === "string" && typeof item.name === "string" && Number(item.quantity) > 0),
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const hydratedRef = useRef(false);

  useEffect(() => {
    setItems(readStoredCart());
    hydratedRef.current = true;

    const handleStorage = (event: StorageEvent) => {
      if (event.key === CART_STORAGE_KEY) {
        setItems(readStoredCart());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === "undefined") return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback(
    (product: Product, qty = 1, options?: { openDrawer?: boolean }) => {
      if (product.in_stock === false) {
        toast.error(`${product.name} is currently out of stock`);
        return;
      }

      const maxQty = product.stock && product.stock > 0 ? Math.min(DEFAULT_MAX_QTY, product.stock) : DEFAULT_MAX_QTY;
      const safeQty = Math.max(1, Math.min(maxQty, Math.floor(qty) || 1));

      setItems((prev) => {
        const existingIndex = prev.findIndex((item) => item.slug === product.slug);
        if (existingIndex !== -1) {
          const updated = [...prev];
          const existing = updated[existingIndex];
          const nextQty = Math.min(maxQty, existing.quantity + safeQty);
          updated[existingIndex] = {
            ...existing,
            productId: product._id || existing.productId,
            name: product.name,
            price: product.price,
            compare_price: product.compare_price,
            image: product.image || product.gallery?.[0]?.url || existing.image,
            stock: product.stock,
            in_stock: product.in_stock,
            quantity: nextQty,
          };
          return updated;
        }

        return [
          ...prev,
          {
            productId: product._id,
            slug: product.slug,
            name: product.name,
            price: product.price,
            compare_price: product.compare_price,
            image: product.image || product.gallery?.[0]?.url,
            stock: product.stock,
            in_stock: product.in_stock,
            quantity: safeQty,
          },
        ];
      });

      toast.success(`${product.name} added to cart`);
      if (options?.openDrawer !== false) {
        setIsOpen(true);
      }
    },
    [],
  );

  const updateQuantity = useCallback((slug: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((item) => item.slug !== slug);
      }
      return prev.map((item) => {
        if (item.slug !== slug) return item;
        const maxQty = item.stock && item.stock > 0 ? Math.min(DEFAULT_MAX_QTY, item.stock) : DEFAULT_MAX_QTY;
        return { ...item, quantity: Math.max(1, Math.min(maxQty, Math.floor(quantity) || 1)) };
      });
    });
  }, []);

  const removeItem = useCallback((slug: string) => {
    setItems((prev) => prev.filter((item) => item.slug !== slug));
    toast.info("Item removed from cart");
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const getItemQuantity = useCallback(
    (slug: string) => items.find((item) => item.slug === slug)?.quantity ?? 0,
    [items],
  );

  const totalItems = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + item.price * item.quantity, 0), [items]);
  const mrpTotal = useMemo(
    () => items.reduce((sum, item) => sum + (item.compare_price && item.compare_price > item.price ? item.compare_price : item.price) * item.quantity, 0),
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalItems,
      subtotal,
      mrpTotal,
      isOpen,
      setIsOpen,
      openCart,
      closeCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      getItemQuantity,
    }),
    [items, totalItems, subtotal, mrpTotal, isOpen, openCart, closeCart, addItem, updateQuantity, removeItem, clearCart, getItemQuantity],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
