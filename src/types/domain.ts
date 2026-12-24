export type MenuViewMode = "grid" | "list";
export type SortOrder = "asc" | "desc";
export type DirectorySortBy = "name" | "rating" | "recent";
export type MenuSortBy = "name" | "price" | "recent";

export interface Restaurant {
  id: string;
  name: string;
  category: string;
  description: string;
  address: string;
  phone: string;
  phoneHref: string;
  imageUrl: string;
  imageAlt: string;
  rating: number | null;
  ratingCount: number;
  menuUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  directionsUrl: string;
  opensAt: string | null;
  closesAt: string | null;
  isOpenNow: boolean | null;
  isOpen?: boolean | null;
  isFavorite?: boolean;
  createdAt: string;
}

export interface MenuTheme {
  id?: string | null;
  primaryColor?: string | null;
  primary_color?: string | null;
  backgroundColor?: string | null;
  background_color?: string | null;
  fontFamily?: string | null;
  font_family?: string | null;
  cardRadius?: number | string | null;
  card_radius?: number | string | null;
  cardElevation?: number | string | null;
  card_elevation?: number | string | null;
}

export interface MenuCategory {
  id: string;
  label: string;
  imageUrl?: string | null;
  itemsCount?: number;
}

export interface DishIngredient {
  id: string;
  name: string;
}

export interface MenuItemDetails {
  categoryLabel: string;
  prepTimeMinutes: { min: number; max: number };
  calories: number;
  ingredients: DishIngredient[];
}

export interface MenuItem {
  id: string;
  offerId?: number;
  name: string;
  description: string;
  category: string;
  price: number;
  oldPrice: number | null;
  discountPercent: number | null;
  createdAt: string;
  expiresAt?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  imageUrl: string;
  imageAlt: string;
  isOffer: boolean;
  isFavorite?: boolean;
  details: MenuItemDetails;
}

export interface MenuBanner {
  id: string;
  imageUrl: string;
  imageAlt: string;
  redirectUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface RestaurantComment {
  id: string;
  restaurantId: string;
  userName: string;
  userPhone: string | null;
  rating: number | null;
  comment: string;
  createdAt: string;
  isOwner: boolean;
}

export interface RestaurantMenuBundle {
  restaurantId: string;
  menuId: string | null;
  serverNow: string | null;
  restaurant: Restaurant;
  theme: MenuTheme | null;
  categories: MenuCategory[];
  banners: MenuBanner[];
  offers: MenuItem[];
  items: MenuItem[];
  comments: RestaurantComment[];
  totalComments: number;
}

export interface HomeStats {
  restaurantCount: number;
  dishCount: number;
}

export interface MenuUiState {
  category: string;
  offersOnly: boolean;
  sort: MenuSortBy;
  order: SortOrder;
  search: string;
  page: number;
  commentsPage: number;
  bannerIndex: number;
  scrollY: number;
}
