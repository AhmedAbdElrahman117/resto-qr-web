export interface CartItem {
  id: string;
  restaurantId: string;
  restaurantName: string;
  name: string;
  category: string;
  unitPrice: number;
  quantity: number;
  imageUrl: string;
  imageAlt: string;
  imagePosition?: string;
}

export interface CartPageCopy {
  label: string;
  href: string;
  currency: string;
  taxRate: number;
  title: string;
  filledDescription: string;
  emptyDescription: string;
  summaryTitle: string;
  subtotalLabel: string;
  taxLabel: string;
  totalLabel: string;
  clearLabel: string;
  emptyTitle: string;
  emptyMessage: string;
  emptyActionLabel: string;
}
