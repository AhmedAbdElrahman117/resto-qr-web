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
