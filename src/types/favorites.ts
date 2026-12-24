export interface FavoriteRestaurant {
  id: string;
  imageUrl: string;
  name: string;
  link: string;
  address: string;
  description: string;
  category: string;
  rating: number | null;
}

export interface FavoriteDish {
  id: string;
  restaurantId: string;
  imageUrl: string;
  title: string;
  price: number;
  oldPrice: number | null;
  restaurantName: string;
  description: string;
  category: string;
  detailsLink: string;
}
