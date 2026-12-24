"use client";

import Link from "next/link";
import { useI18n } from "@/providers/I18nProvider";
import { useCart } from "@/providers/CartProvider";
import { formatCurrency, getItemDiscountPercent } from "@/lib/formatters";
import { RestoQRAnalytics } from "@/lib/analytics";
import { DiscountRibbon } from "@/components/shared/DiscountRibbon";
import { FavoriteHeartButton } from "@/components/shared/FavoriteHeartButton";
import { QuantityControl } from "@/components/shared/QuantityControl";
import type { MenuItem, RestaurantMenuBundle } from "@/types/domain";

interface DishCardProps {
  item: MenuItem;
  menuData: RestaurantMenuBundle;
  onBeforeNavigate?: () => void;
}

function useDishCardActions(item: MenuItem, menuData: RestaurantMenuBundle) {
  const { getItemQuantity, addItem, setItemQuantity } = useCart();
  const qty = getItemQuantity(item.id);
  const discountPercent = getItemDiscountPercent(item);
  const detailsHref = `/dish/${encodeURIComponent(menuData.restaurantId)}/${encodeURIComponent(item.id)}`;

  const favoritePayload = {
    id: item.id,
    restaurantId: menuData.restaurantId,
    imageUrl: item.imageUrl,
    title: item.name,
    price: item.price,
    oldPrice: item.oldPrice ?? null,
    restaurantName: menuData.restaurant.name,
    description: item.description || "",
    category: item.details?.categoryLabel || item.category || "",
    detailsLink: detailsHref
  };

  const handleAdd = () => {
    addItem({
      id: item.id,
      restaurantId: menuData.restaurantId,
      restaurantName: menuData.restaurant.name,
      name: item.name,
      category: item.details?.categoryLabel || item.category || "Menu",
      unitPrice: item.price,
      imageUrl: item.imageUrl,
      imageAlt: item.imageAlt,
      menuId: menuData.menuId,
      offerId: item.offerId
    });
  };

  const handleDetailsClick = () => {
    if (item.offerId !== undefined) {
      RestoQRAnalytics.trackOfferInteraction(item.offerId, {
        restaurantId: menuData.restaurantId,
        menuId: menuData.menuId,
        action: "visit"
      });
    } else {
      RestoQRAnalytics.trackItemInteraction(item.id, {
        restaurantId: menuData.restaurantId,
        menuId: menuData.menuId,
        action: "visit"
      });
    }
  };

  return {
    qty,
    discountPercent,
    detailsHref,
    favoritePayload,
    handleAdd,
    handleIncrement: () => setItemQuantity(item.id, qty + 1),
    handleDecrement: () => setItemQuantity(item.id, qty - 1),
    handleRemove: () => setItemQuantity(item.id, 0),
    handleDetailsClick
  };
}

export function DishGridCard({ item, menuData, onBeforeNavigate }: DishCardProps) {
  const { ui } = useI18n();
  const {
    qty,
    discountPercent,
    detailsHref,
    favoritePayload,
    handleAdd,
    handleIncrement,
    handleDecrement,
    handleRemove,
    handleDetailsClick
  } = useDishCardActions(item, menuData);

  const hasOldPrice = Number.isFinite(item.oldPrice) && (item.oldPrice ?? 0) > item.price;

  return (
    <article className="menu-card" data-menu-item-id={item.id}>
      <div className="menu-card-media">
        <img className="menu-card-image" src={item.imageUrl} alt={item.imageAlt} loading="lazy" />
        <DiscountRibbon percent={discountPercent} />
        <FavoriteHeartButton type="item" name={item.name} payload={favoritePayload} />
      </div>

      <div className="menu-card-content">
        <div className="menu-card-title-row">
          <h3 className="menu-card-title" dir="auto">{item.name}</h3>
          {hasOldPrice ? (
            <span className="menu-card-price-group">
              <span className="menu-card-old-price">{formatCurrency(item.oldPrice!)}</span>
              <span className="menu-card-price">{formatCurrency(item.price)}</span>
            </span>
          ) : (
            <span className="menu-card-price">{formatCurrency(item.price)}</span>
          )}
        </div>

        <p className="menu-card-description" dir="auto">{item.description}</p>

        <div className="menu-card-actions">
          <div className="menu-card-cart-slot">
            <QuantityControl
              itemName={item.name}
              quantity={qty}
              onAdd={handleAdd}
              onIncrement={handleIncrement}
              onDecrement={handleDecrement}
              onRemove={handleRemove}
            />
          </div>
          <Link
            className="menu-card-action"
            href={detailsHref}
            onClick={() => {
              onBeforeNavigate?.();
              handleDetailsClick();
            }}
          >
            <span className="material-symbols-outlined" aria-hidden="true">visibility</span>
            <span>{ui.showDetails || "Show Details"}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

export function DishListCard({ item, menuData, onBeforeNavigate }: DishCardProps) {
  const { ui } = useI18n();
  const {
    qty,
    discountPercent,
    detailsHref,
    favoritePayload,
    handleAdd,
    handleIncrement,
    handleDecrement,
    handleRemove,
    handleDetailsClick
  } = useDishCardActions(item, menuData);

  const hasOldPrice = Number.isFinite(item.oldPrice) && (item.oldPrice ?? 0) > item.price;

  return (
    <article className="menu-list-card" data-menu-item-id={item.id}>
      <div className="menu-list-card-media">
        <img className="menu-list-card-image" src={item.imageUrl} alt={item.imageAlt} loading="lazy" />
        <DiscountRibbon percent={discountPercent} compact />
        <FavoriteHeartButton type="item" name={item.name} payload={favoritePayload} compact />
      </div>

      <div className="menu-list-card-body">
        <div className="menu-list-card-header">
          <h3 className="menu-list-card-title" dir="auto">{item.name}</h3>
          {hasOldPrice ? (
            <span className="menu-list-card-price-group">
              <span className="menu-list-card-old-price">{formatCurrency(item.oldPrice!)}</span>
              <span className="menu-list-card-price">{formatCurrency(item.price)}</span>
            </span>
          ) : (
            <span className="menu-list-card-price">{formatCurrency(item.price)}</span>
          )}
        </div>
        <p className="menu-list-card-description" dir="auto">{item.description}</p>
      </div>

      <div className="menu-list-card-actions">
        <div className="menu-card-cart-slot">
          <QuantityControl
            itemName={item.name}
            quantity={qty}
            onAdd={handleAdd}
            onIncrement={handleIncrement}
            onDecrement={handleDecrement}
            onRemove={handleRemove}
          />
        </div>
        <Link
          className="menu-card-action menu-list-card-details"
          href={detailsHref}
          onClick={() => {
            onBeforeNavigate?.();
            handleDetailsClick();
          }}
        >
          <span className="material-symbols-outlined" aria-hidden="true">visibility</span>
          <span>{ui.showDetails || "Show Details"}</span>
        </Link>
      </div>
    </article>
  );
}
