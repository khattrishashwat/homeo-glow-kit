// Simple sessionStorage-backed checkout state shared across shop/cart → checkout → payment → success.
export type DraftItem = {
  productSlug: string;
  quantity: number;
};

export type CheckoutDraft = {
  source?: "cart" | "buy_now";
  items?: DraftItem[];
  productSlug?: string;
  quantity?: number;
  coupon?: string;
  couponDiscount?: number;
  couponData?: {
    code: string;
    discountType: string;
    discountValue: number;
    discountAmount: number;
    maximumDiscount?: number | null;
    eligibleSubtotal?: number;
    isProductSpecific?: boolean;
    applicableProducts?: Array<{ _id: string; name: string; slug: string }>;
  };
  customer?: {
    name: string;
    phone: string;
    email: string;
    address_line: string;
    city: string;
    state: string;
    pincode: string;
    consultation_mode: "Online" | "Offline";
    whatsappOptIn?: boolean;
  };
};

export function getDraftItems(draft: CheckoutDraft | null): DraftItem[] {
  if (!draft) return [];
  if (Array.isArray(draft.items) && draft.items.length > 0) {
    return draft.items.filter((item) => Boolean(item?.productSlug) && item.quantity > 0);
  }
  if (draft.productSlug) {
    return [{ productSlug: draft.productSlug, quantity: draft.quantity || 1 }];
  }
  return [];
}

const KEY = "mdh_checkout_draft";
const ORDER_KEY = "mdh_last_order";

export const saveDraft = (d: CheckoutDraft) => {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(KEY, JSON.stringify(d));
};
export const loadDraft = (): CheckoutDraft | null => {
  if (typeof window === "undefined") return null;
  const v = sessionStorage.getItem(KEY);
  return v ? (JSON.parse(v) as CheckoutDraft) : null;
};
export const clearDraft = () => {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(KEY);
};

export type SavedOrderItem = {
  name: string;
  quantity: number;
  price: number;
};

export type SavedOrder = {
  id: string;
  order_number?: string;
  items?: SavedOrderItem[];
  product_name: string;
  quantity: number;
  total: number;
  payment_method: string;
  payment_status: string;
  consultation_mode: string;
  name: string;
  phone: string;
};
export const saveLastOrder = (o: SavedOrder) => {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(ORDER_KEY, JSON.stringify(o));
};
export const loadLastOrder = (): SavedOrder | null => {
  if (typeof window === "undefined") return null;
  const v = sessionStorage.getItem(ORDER_KEY);
  return v ? (JSON.parse(v) as SavedOrder) : null;
};
