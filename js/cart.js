const CART_STORAGE_KEY = "restoqr_cart_v1";

function validateCartItem(item) {
  if (!item || typeof item.id !== "string" || typeof item.name !== "string" ||
      typeof item.restaurantId !== "string" || typeof item.restaurantName !== "string" ||
      typeof item.category !== "string" || typeof item.imageUrl !== "string" ||
      !Number.isFinite(item.unitPrice) || item.unitPrice < 0 ||
      !Number.isInteger(item.quantity) || item.quantity < 1) {
    throw new Error(`Invalid cart item: "${item && item.id}"`);
  }
}

function loadCartItemsFromStorage() {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw === null) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const validItems = [];
    for (const entry of parsed) {
      try {
        validateCartItem(entry);
        validItems.push({
          id: entry.id,
          restaurantId: entry.restaurantId,
          restaurantName: entry.restaurantName,
          name: entry.name,
          category: entry.category,
          unitPrice: entry.unitPrice,
          quantity: entry.quantity,
          imageUrl: entry.imageUrl,
          imageAlt: typeof entry.imageAlt === "string" ? entry.imageAlt : entry.name,
          ...(entry.imagePosition ? { imagePosition: entry.imagePosition } : {})
        });
      } catch {
        // Skip invalid persisted cart entry
      }
    }
    return validItems;
  } catch {
    return [];
  }
}

function saveCartItemsToStorage() {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function createCartItem(item) {
  const card = document.createElement("article");
  card.className = "cart-item-card";
  card.dataset.cartItemId = item.id;

  const main = document.createElement("div");
  main.className = "cart-item-main";
  const image = document.createElement("img");
  image.className = "cart-item-image";
  image.src = item.imageUrl;
  image.alt = item.imageAlt;
  image.loading = "lazy";
  if (item.imagePosition) {
    image.style.objectPosition = item.imagePosition;
  }

  const copy = document.createElement("div");
  copy.className = "cart-item-copy";
  const name = document.createElement("h2");
  name.className = "cart-item-name";
  name.textContent = item.name;
  const category = document.createElement("p");
  category.className = "cart-item-category";
  category.textContent = `${item.restaurantName} · ${item.category}`;
  copy.append(name, category);
  main.append(image, copy);

  const actions = document.createElement("div");
  actions.className = "cart-item-actions";

  const ui = uiStrings();
  const quantity = document.createElement("div");
  quantity.className = "cart-quantity";
  quantity.setAttribute("role", "group");
  quantity.setAttribute("aria-label", ui.quantityForAria(item.name));

  const decrease = document.createElement("button");
  decrease.type = "button";
  decrease.dataset.cartAction = "decrease";
  decrease.dataset.cartItemId = item.id;
  decrease.disabled = item.quantity <= 1;
  decrease.setAttribute("aria-label", ui.decreaseQuantityAria(item.name));
  decrease.append(createCartIcon("remove"));

  const value = document.createElement("span");
  value.className = "cart-quantity-value";
  value.setAttribute("aria-live", "polite");
  value.textContent = formatNumber(item.quantity);

  const increase = document.createElement("button");
  increase.type = "button";
  increase.dataset.cartAction = "increase";
  increase.dataset.cartItemId = item.id;
  increase.setAttribute("aria-label", ui.increaseQuantityAria(item.name));
  increase.append(createCartIcon("add"));
  quantity.append(decrease, value, increase);

  const priceRemove = document.createElement("div");
  priceRemove.className = "cart-item-price-remove";
  const price = document.createElement("span");
  price.className = "cart-item-price";
  price.textContent = formatCurrency(roundCurrency(item.unitPrice * item.quantity));

  const remove = document.createElement("button");
  remove.className = "cart-remove";
  remove.type = "button";
  remove.dataset.cartAction = "remove";
  remove.dataset.cartItemId = item.id;
  remove.setAttribute("aria-label", ui.removeFromCartAria(item.name));
  remove.append(createCartIcon("delete"), document.createTextNode(ui.removeLabel));
  priceRemove.append(price, remove);
  actions.append(quantity, priceRemove);

  card.append(main, actions);
  return card;
}

function updateCartBadge(itemCount) {
  const cartLink = document.getElementById("cart-link");
  cartLink.setAttribute(
    "aria-label",
    uiStrings().cartAriaLabel(cartPageData.label, itemCount)
  );
  document.getElementById("cart-count").textContent = formatNumber(itemCount);
}

function renderCart() {
  const ui = uiStrings();
  const hasItems = cartItems.length > 0;
  const itemCount = cartItems.reduce((total, item) => total + item.quantity, 0);
  const subtotal = roundCurrency(cartItems.reduce(
    (total, item) => total + item.unitPrice * item.quantity,
    0
  ));
  const tax = roundCurrency(subtotal * cartPageData.taxRate);
  const total = roundCurrency(subtotal + tax);
  const description = hasItems
    ? cartPageData.filledDescription.replace("{restaurantName}", cartItems[0].restaurantName)
    : cartPageData.emptyDescription;
  const taxPercent = new Intl.NumberFormat(activeLocale(), { maximumFractionDigits: 2 })
    .format(cartPageData.taxRate * 100);

  document.getElementById("cart-title").textContent = cartPageData.title;
  document.getElementById("cart-description").textContent = description;
  document.getElementById("cart-layout").hidden = !hasItems;
  document.getElementById("cart-item-list").replaceChildren(...cartItems.map(createCartItem));
  document.getElementById("cart-summary-title").textContent = cartPageData.summaryTitle;
  document.getElementById("cart-subtotal-label").textContent =
    `${cartPageData.subtotalLabel} (${itemCount} ${ui.itemWord(itemCount)})`;
  document.getElementById("cart-subtotal-value").textContent = formatCurrency(subtotal);
  document.getElementById("cart-tax-label").textContent =
    `${cartPageData.taxLabel} (${taxPercent}%)`;
  document.getElementById("cart-tax-value").textContent = formatCurrency(tax);
  document.getElementById("cart-total-value").textContent = formatCurrency(total);
  document.getElementById("cart-empty-title").textContent = cartPageData.emptyTitle;
  document.getElementById("cart-empty-description").textContent = cartPageData.emptyMessage;
  document.getElementById("cart-empty-action").textContent = cartPageData.emptyActionLabel;
  document.getElementById("cart-empty-state").hidden = hasItems;
  updateCartBadge(itemCount);
}

function bindCartControls() {
  const clearDialog = document.getElementById("clear-cart-dialog");
  const removeDialog = document.getElementById("remove-item-dialog");

  document.getElementById("cart-page").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-cart-action]");
    if (!button) {
      return;
    }

    if (button.dataset.cartAction === "clear") {
      const itemCount = cartItems.reduce((total, item) => total + item.quantity, 0);
      document.getElementById("clear-item-count").textContent = String(itemCount);
      document.getElementById("clear-item-label").textContent =
        uiStrings().itemWord(itemCount);
      clearDialog.showModal();
      animateDialog(clearDialog);
      return;
    }

    const item = cartItems.find((cartItem) => cartItem.id === button.dataset.cartItemId);
    if (!item) {
      return;
    }
    if (button.dataset.cartAction === "remove") {
      pendingRemoveCartItemId = item.id;
      document.getElementById("remove-item-name").textContent = item.name;
      removeDialog.showModal();
      animateDialog(removeDialog);
      return;
    }
    if (button.dataset.cartAction === "increase") {
      item.quantity += 1;
    } else if (button.dataset.cartAction === "decrease" && item.quantity > 1) {
      item.quantity -= 1;
    }
    saveCartItemsToStorage();
    renderCart();
  });

  document.querySelectorAll("[data-dialog-cancel]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
  });

  [clearDialog, removeDialog].forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });
  });
  removeDialog.addEventListener("close", () => {
    pendingRemoveCartItemId = null;
  });

  document.getElementById("clear-cart-confirm").addEventListener("click", () => {
    clearDialog.close();
    if (window.RestoQRAnalytics && typeof window.RestoQRAnalytics.cancelCartRemoval === "function") {
      cartItems.forEach((item) => {
        window.RestoQRAnalytics.cancelCartRemoval(item.id);
      });
    }
    cartItems = [];
    saveCartItemsToStorage();
    renderCart();
    document.getElementById("cart-empty-action").focus();
  });

  document.getElementById("remove-item-confirm").addEventListener("click", () => {
    const removedItemId = pendingRemoveCartItemId;
    pendingRemoveCartItemId = null;
    removeDialog.close();
    if (!removedItemId || !cartItems.some((item) => item.id === removedItemId)) {
      return;
    }

    if (window.RestoQRAnalytics && typeof window.RestoQRAnalytics.cancelCartRemoval === "function") {
      window.RestoQRAnalytics.cancelCartRemoval(removedItemId);
    }
    cartItems = cartItems.filter((item) => item.id !== removedItemId);
    saveCartItemsToStorage();
    renderCart();
    const focusTarget = cartItems.length
      ? document.querySelector("#cart-item-list button[data-cart-action='remove']")
      : document.getElementById("cart-empty-action");
    focusTarget.focus();
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== CART_STORAGE_KEY) {
      return;
    }
    cartItems = loadCartItemsFromStorage();
    renderCart();
  });
}

function removeMenuItemFromCart(menuData, menuItemId) {
  if (window.RestoQRAnalytics && typeof window.RestoQRAnalytics.cancelCartRemoval === "function") {
    window.RestoQRAnalytics.cancelCartRemoval(menuItemId);
  }
  cartItems = cartItems.filter(
    (item) => !(item.id === menuItemId && item.restaurantId === menuData.restaurantId)
  );
  saveCartItemsToStorage();
  return cartItems.reduce((total, item) => total + item.quantity, 0);
}

function setMenuItemCartQuantity(menuData, menuItem, nextQuantity) {
  const existingItem = cartItems.find(
    (item) => item.id === menuItem.id && item.restaurantId === menuData.restaurantId
  );
  if (existingItem) {
    existingItem.quantity = nextQuantity;
  }
  saveCartItemsToStorage();
  return cartItems.reduce((total, item) => total + item.quantity, 0);
}

function addMenuItemToCart(menuData, menuItem, quantity) {
  const existingItem = cartItems.find((item) =>
    item.id === menuItem.id && item.restaurantId === menuData.restaurantId
  );
  if (existingItem) {
    existingItem.quantity += quantity;
  } else {
    const category = menuData.categories.find(
      (menuCategory) => menuCategory.id === menuItem.category
    );
    cartItems.push({
      id: menuItem.id,
      restaurantId: menuData.restaurantId,
      restaurantName: menuData.restaurant.name,
      name: menuItem.name,
      category: category ? category.label : menuItem.category,
      unitPrice: menuItem.price,
      quantity,
      imageUrl: menuItem.imageUrl,
      imageAlt: menuItem.imageAlt
    });
  }
  saveCartItemsToStorage();
  return cartItems.reduce((total, item) => total + item.quantity, 0);
}

