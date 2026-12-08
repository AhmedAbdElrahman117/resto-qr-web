/**
 * @typedef {{id: string, label: string, href: string}} LandingPageLink
 * @typedef {{id: string, value: string, label: string, icon: string}} LandingPageStat
 * @typedef {{id: string, name: string, category: string, rating: number, createdAt: string, imageUrl: string, imageAlt: string}} Restaurant
 * @typedef {{id: "name"|"rating"|"recent", label: string}} RestaurantSortOption
 * @typedef {{id: string, label: string, icon: string, imageUrl: string}} MenuCategory
 * @typedef {{id: string, imageUrl: string, imageAlt: string}} RestaurantBanner
 * @typedef {{id: string, name: string}} MenuIngredient
 * @typedef {{categoryLabel: string, prepTimeMinutes: {min: number, max: number}, calories: number, ingredients: MenuIngredient[]}} FoodItemDetails
 * @typedef {{id: string, name: string, description: string, category: string, price: number, imageUrl: string, imageAlt: string, isOffer: boolean, details?: FoodItemDetails}} MenuItem
 * @typedef {{restaurantId: string, pageTitle: string, pageDescription: string, restaurant: {name: string, cuisine: string, rating: number, ratingCount: number, phone: string, phoneHref: string, address: string, shortAddress: string, directionsUrl: string, imageUrl: string, imageAlt: string, logoUrl: string, logoAlt: string, isOpen: boolean}, banners: RestaurantBanner[], categories: MenuCategory[], items: MenuItem[]}} RestaurantMenu
 * @typedef {{id: string, restaurantId: string, restaurantName: string, name: string, category: string, unitPrice: number, quantity: number, imageUrl: string, imageAlt: string, imagePosition?: string}} CartItem
 * @typedef {{label: string, href: string, pageTitle: string, pageDescription: string, title: string, filledDescription: string, emptyDescription: string, emptyTitle: string, emptyMessage: string, emptyActionLabel: string, summaryTitle: string, subtotalLabel: string, taxLabel: string, taxRate: number, currency: string, items: CartItem[]}} CartPageData
 * @typedef {{id: string, title: string, description: string, icon: string}} AboutFeature
 * @typedef {{id: string, title: string, value: string, href: string, actionLabel: string, icon: string, external?: boolean}} ContactChannel
 * @typedef {{
 *   schemaVersion: number,
 *   pageTitle: string,
 *   pageDescription: string,
 *   brand: {name: string, headerTagline: string, footerTagline: string},
 *   navigation: {activeLinkId: string, links: LandingPageLink[]},
 *   cart: CartPageData,
 *   hero: {titleLines: string[], description: string, actionLabel: string, actionHref: string, imageUrl: string, imageAlt: string},
 *   statistics: LandingPageStat[],
 *   restaurants: {title: string, description: string, viewAllLabel: string, viewAllHref: string, items: Restaurant[]},
 *   menus: RestaurantMenu[],
 *   directory: {
 *     title: string,
 *     description: string,
 *     searchPlaceholder: string,
 *     emptyTitle: string,
 *     emptyDescription: string,
 *     clearSearchLabel: string,
 *     sortOptions: RestaurantSortOption[],
 *     restaurantIds: string[]
 *   },
 *   about: {
 *     pageTitle: string,
 *     pageDescription: string,
 *     title: string,
 *     description: string,
 *     actionLabel: string,
 *     actionHref: string,
 *     imageUrl: string,
 *     imageAlt: string,
 *     featureSection: {title: string, description: string, items: AboutFeature[]},
 *     contactSection: {title: string, description: string, items: ContactChannel[]}
 *   },
 *   footer: {copyright: string}
 * }} LandingPageData
 */

/** @type {LandingPageData} */
const LANDING_PAGE_DATA = {
  schemaVersion: 2,
  pageTitle: "RestoQR — Every Restaurant Menu, One Fast Hub",
  pageDescription: "Browse local restaurant menus, discover great food, and plan your order with RestoQR.",
  brand: {
    name: "RestoQR",
    headerTagline: "Every Restaurant Menu, One Fast Hub",
    footerTagline: "Fast, single hub for all restaurant menus."
  },
  navigation: {
    activeLinkId: "home",
    links: [
      { id: "home", label: "Home", href: "#top" },
      { id: "restaurants", label: "Restaurants", href: "#restaurants" },
      { id: "about", label: "About", href: "#about" }
    ]
  },
  cart: {
    label: "Cart",
    href: "#cart",
    pageTitle: "Your Order Cart — RestoQR",
    pageDescription: "Review your selected dishes and order summary.",
    title: "Your Order Cart",
    filledDescription: "Review your selected dishes from {restaurantName} before ordering at the table.",
    emptyDescription: "Review your selected dishes before ordering at the table.",
    emptyTitle: "Your cart is empty",
    emptyMessage: "Add dishes from any restaurant menu to build your order summary here.",
    emptyActionLabel: "Browse Restaurants",
    summaryTitle: "Order Summary",
    subtotalLabel: "Subtotal",
    taxLabel: "Estimated Tax",
    taxRate: 0.085,
    currency: "USD",
    items: [
      {
        id: "spicy-miso-tonkotsu",
        restaurantId: "sora-ramen-bar",
        restaurantName: "Sora Ramen Bar",
        name: "Spicy Miso Tonkotsu",
        category: "Signature Ramen",
        unitPrice: 16.5,
        quantity: 1,
        imageUrl: "assets/figma/cart-spicy-miso-tonkotsu.webp",
        imageAlt: "A bowl of ramen served at Sora Ramen Bar"
      },
      {
        id: "crispy-pork-gyoza",
        restaurantId: "sora-ramen-bar",
        restaurantName: "Sora Ramen Bar",
        name: "Crispy Pork Gyoza (6 pcs)",
        category: "Appetizers",
        unitPrice: 8.5,
        quantity: 1,
        imageUrl: "assets/figma/cart-crispy-pork-gyoza.webp",
        imageAlt: "Crispy pork gyoza served with dipping sauce"
      },
      {
        id: "sparkling-yuzu-soda",
        restaurantId: "sora-ramen-bar",
        restaurantName: "Sora Ramen Bar",
        name: "Sparkling Yuzu Soda",
        category: "Drinks",
        unitPrice: 5.5,
        quantity: 1,
        imageUrl: "assets/figma/cart-sparkling-yuzu-soda.webp",
        imageAlt: "A citrus drink served at a restaurant",
        imagePosition: "right 30%"
      }
    ]
  },
  hero: {
    titleLines: ["Your City’s Menus,", "Always Live."],
    description: "Discover nearby restaurants, check live opening hours and daily deals, read real diner reviews, and plan your meal—all in one fast, clean hub.",
    actionLabel: "Browse Restaurants",
    actionHref: "#restaurants",
    imageUrl: "assets/figma/hero.webp",
    imageAlt: "Overhead view of restaurant dishes and a smartphone showing a digital menu"
  },
  statistics: [
    { id: "restaurants", value: "148", label: "Local Restaurants", icon: "storefront" },
    { id: "food-items", value: "4,850+", label: "Dishes to Explore", icon: "restaurant_menu" },
    { id: "load-time", value: "Instant", label: "Menu Opening", icon: "speed" }
  ],
  restaurants: {
    title: "Featured Restaurants",
    description: "Popular local spots ready to explore.",
    viewAllLabel: "View All Restaurants",
    viewAllHref: "#restaurants",
    items: [
      { id: "sora-ramen-bar", name: "Sora Ramen Bar", category: "Japanese • Noodles", rating: 4.9, createdAt: "2026-04-08T12:00:00Z", imageUrl: "assets/figma/sora-ramen-bar.webp", imageAlt: "Ramen served at Sora Ramen Bar" },
      { id: "osteria-verde", name: "Osteria Verde", category: "Italian • Wood-Fired", rating: 4.8, createdAt: "2026-04-06T12:00:00Z", imageUrl: "assets/figma/osteria-verde.webp", imageAlt: "Italian dishes at Osteria Verde" },
      { id: "khao-thai-bistro", name: "Khao Thai Bistro", category: "Thai • Street Food", rating: 4.8, createdAt: "2026-04-04T12:00:00Z", imageUrl: "assets/figma/khao-thai-bistro.webp", imageAlt: "Thai dishes at Khao Thai Bistro" },
      { id: "sol-taqueria", name: "Sol Taqueria", category: "Mexican • Tacos", rating: 4.7, createdAt: "2026-04-02T12:00:00Z", imageUrl: "assets/figma/sol-taqueria.webp", imageAlt: "Tacos at Sol Taqueria" },
      { id: "hearth-crumb", name: "Hearth & Crumb", category: "Bakery • Brunch", rating: 4.9, createdAt: "2026-03-30T12:00:00Z", imageUrl: "assets/figma/hearth-crumb.webp", imageAlt: "Fresh pastries at Hearth & Crumb" },
      { id: "nori-broth", name: "Nori & Broth", category: "Japanese • Izakaya", rating: 4.6, createdAt: "2026-03-28T12:00:00Z", imageUrl: "assets/figma/nori-broth.webp", imageAlt: "A bowl of ramen at Nori & Broth" },
      { id: "bento-house", name: "Bento House", category: "Asian Fusion • Bowls", rating: 4.7, createdAt: "2026-03-26T12:00:00Z", imageUrl: "assets/figma/bento-house.webp", imageAlt: "Dumplings served at Bento House" },
      { id: "uji-tea-room", name: "Uji Tea Room", category: "Desserts • Matcha", rating: 4.8, createdAt: "2026-03-24T12:00:00Z", imageUrl: "assets/figma/uji-tea-room.webp", imageAlt: "Matcha dessert at Uji Tea Room" },
      { id: "forno-piccolo", name: "Forno Piccolo", category: "Italian • Pizza", rating: 4.6, createdAt: "2026-03-22T12:00:00Z", imageUrl: "assets/figma/osteria-verde.webp", imageAlt: "A table of Italian food at Forno Piccolo" },
      { id: "mesa-verde", name: "Mesa Verde", category: "Mexican • Cocina", rating: 4.7, createdAt: "2026-03-20T12:00:00Z", imageUrl: "assets/figma/sol-taqueria.webp", imageAlt: "A colorful table at Mesa Verde" }
    ]
  },
  menus: [
    {
      restaurantId: "sora-ramen-bar",
      pageTitle: "Sora Ramen Bar Menu — RestoQR",
      pageDescription: "Browse ramen, appetizers, desserts, and drinks from Sora Ramen Bar.",
      restaurant: {
        name: "Sora Ramen Bar",
        cuisine: "Japanese • Noodles",
        rating: 4.9,
        ratingCount: 420,
        phone: "(415) 890-4412",
        phoneHref: "tel:+14158904412",
        address: "742 Valencia St, Mission District, San Francisco, CA 94110",
        shortAddress: "742 Valencia St, San Francisco",
        directionsUrl: "https://www.google.com/maps/search/?api=1&query=742%20Valencia%20St%2C%20San%20Francisco%2C%20CA",
        imageUrl: "assets/figma/sora-ramen-bar.webp",
        imageAlt: "A ramen table at Sora Ramen Bar",
        logoUrl: "assets/figma/menu-sora-logo.webp",
        logoAlt: "Guests enjoying a meal at Sora Ramen Bar",
        isOpen: true
      },
      banners: [
        {
          id: "dining-table",
          imageUrl: "assets/figma/menu-banner-center.webp",
          imageAlt: "A table set with ramen, pizza, salad, and drinks"
        },
        {
          id: "signature-ramen",
          imageUrl: "assets/figma/menu-banner-right.webp",
          imageAlt: "A bowl of signature ramen topped with egg and nori"
        },
        {
          id: "crispy-gyoza",
          imageUrl: "assets/figma/menu-banner-left.webp",
          imageAlt: "Crispy gyoza served with dipping sauce"
        }
      ],
      categories: [
        { id: "ramen", label: "Ramen", icon: "ramen_dining", imageUrl: "assets/figma/menu-spicy-miso-tonkotsu.webp" },
        { id: "appetizers", label: "Appetizers", icon: "tapas", imageUrl: "assets/figma/menu-crispy-pork-gyoza.webp" },
        { id: "drinks", label: "Drinks", icon: "local_bar", imageUrl: "assets/figma/menu-sparkling-yuzu-soda.webp" },
        { id: "desserts", label: "Desserts", icon: "icecream", imageUrl: "assets/figma/menu-matcha-tiramisu.webp" }
      ],
      items: [
        {
          id: "spicy-miso-tonkotsu",
          name: "Spicy Miso Tonkotsu",
          description: "Our 18-hour slow-simmered Berkshire pork bone broth blended with aged Hokkaido red miso tare, topped with torched pork belly chashu, marinated soft-boiled ajitama egg, wood ear mushrooms, scallions, and house-roasted chili oil.",
          category: "ramen",
          price: 16.5,
          imageUrl: "assets/figma/menu-spicy-miso-tonkotsu.webp",
          imageAlt: "Spicy miso tonkotsu ramen with egg and scallions",
          isOffer: false,
          details: {
            categoryLabel: "Signature Ramen",
            prepTimeMinutes: { min: 12, max: 15 },
            calories: 680,
            ingredients: [
              { id: "pork-bone-broth", name: "Pork Bone Broth" },
              { id: "aged-red-miso", name: "Aged Red Miso" },
              { id: "charred-chashu", name: "Charred Chashu" },
              { id: "ajitama-egg", name: "Ajitama Egg" },
              { id: "artisan-wheat-noodles", name: "Artisan Wheat Noodles" },
              { id: "scallions-chili-oil", name: "Scallions & Chili Oil" }
            ]
          }
        },
        {
          id: "yuzu-shio-chicken-ramen",
          name: "Yuzu Shio Chicken Ramen",
          description: "Clear golden chicken dashi brightened with fresh Kochi yuzu zest, tender sous-vide chicken breast, bamboo shoots, and springy thin noodles.",
          category: "ramen",
          price: 15,
          imageUrl: "assets/figma/menu-yuzu-shio-chicken-ramen.webp",
          imageAlt: "Yuzu shio chicken ramen with egg and fresh greens",
          isOffer: false,
          details: {
            categoryLabel: "Signature Ramen",
            prepTimeMinutes: { min: 12, max: 15 },
            calories: 590,
            ingredients: [
              { id: "chicken-dashi", name: "Chicken Dashi" },
              { id: "kochi-yuzu", name: "Kochi Yuzu" },
              { id: "sous-vide-chicken", name: "Sous-vide Chicken" },
              { id: "bamboo-shoots", name: "Bamboo Shoots" },
              { id: "thin-wheat-noodles", name: "Thin Wheat Noodles" },
              { id: "ajitama-egg", name: "Ajitama Egg" }
            ]
          }
        },
        {
          id: "crispy-pork-gyoza",
          name: "Crispy Pork Gyoza (6 pcs)",
          description: "Pan-seared dumplings filled with heritage pork, napa cabbage, ginger, and garlic chives, served with house yuzu-soy dipping sauce.",
          category: "appetizers",
          price: 8.5,
          imageUrl: "assets/figma/menu-crispy-pork-gyoza.webp",
          imageAlt: "Crispy pork gyoza served with dipping sauce",
          isOffer: false,
          details: {
            categoryLabel: "Appetizers",
            prepTimeMinutes: { min: 8, max: 10 },
            calories: 410,
            ingredients: [
              { id: "heritage-pork", name: "Heritage Pork" },
              { id: "napa-cabbage", name: "Napa Cabbage" },
              { id: "ginger", name: "Ginger" },
              { id: "garlic-chives", name: "Garlic Chives" },
              { id: "wheat-wrapper", name: "Wheat Wrapper" },
              { id: "yuzu-soy", name: "Yuzu Soy" }
            ]
          }
        },
        {
          id: "ceremonial-matcha-tiramisu",
          name: "Ceremonial Matcha Tiramisu",
          description: "Whipped mascarpone cream layered over Uji matcha-soaked sponge cake and finished with a generous dusting of ceremonial green tea.",
          category: "desserts",
          price: 9,
          imageUrl: "assets/figma/menu-matcha-tiramisu.webp",
          imageAlt: "A slice of matcha tiramisu on a plate",
          isOffer: false,
          details: {
            categoryLabel: "Desserts",
            prepTimeMinutes: { min: 5, max: 5 },
            calories: 520,
            ingredients: [
              { id: "uji-matcha", name: "Uji Matcha" },
              { id: "mascarpone", name: "Mascarpone" },
              { id: "sponge-cake", name: "Sponge Cake" },
              { id: "espresso", name: "Espresso" },
              { id: "cream", name: "Cream" }
            ]
          }
        },
        {
          id: "sparkling-yuzu-soda",
          name: "Sparkling Yuzu Soda",
          description: "House-pressed Japanese yuzu juice topped with crisp sparkling mineral water, wildflower honey, and fresh garden mint over clear ice.",
          category: "drinks",
          price: 5.5,
          imageUrl: "assets/figma/menu-sparkling-yuzu-soda.webp",
          imageAlt: "Sparkling yuzu soda with lemon and fresh mint",
          isOffer: false,
          details: {
            categoryLabel: "Drinks",
            prepTimeMinutes: { min: 2, max: 3 },
            calories: 110,
            ingredients: [
              { id: "japanese-yuzu", name: "Japanese Yuzu" },
              { id: "sparkling-water", name: "Sparkling Water" },
              { id: "wildflower-honey", name: "Wildflower Honey" },
              { id: "fresh-mint", name: "Fresh Mint" },
              { id: "ice", name: "Ice" }
            ]
          }
        },
        {
          id: "togarashi-edamame-trio",
          name: "Togarashi Edamame Trio",
          description: "Steamed young soybeans tossed in flaky Maldon sea salt, toasted sesame oil, and seven-spice shichimi togarashi.",
          category: "appetizers",
          price: 7,
          imageUrl: "assets/figma/menu-togarashi-edamame.webp",
          imageAlt: "Edamame and small Japanese appetizers",
          isOffer: false,
          details: {
            categoryLabel: "Appetizers",
            prepTimeMinutes: { min: 5, max: 7 },
            calories: 240,
            ingredients: [
              { id: "young-soybeans", name: "Young Soybeans" },
              { id: "maldon-sea-salt", name: "Maldon Sea Salt" },
              { id: "sesame-oil", name: "Sesame Oil" },
              { id: "shichimi-togarashi", name: "Shichimi Togarashi" }
            ]
          }
        }
      ]
    }
  ],
  directory: {
    title: "All Restaurants",
    description: "Browse every partner kitchen and jump straight into their live menu.",
    searchPlaceholder: "Search restaurants by name...",
    emptyTitle: "No restaurants found",
    emptyDescription: "We couldn't find any restaurants matching your search. Try a different name or reset your filters.",
    clearSearchLabel: "Clear Search",
    sortOptions: [
      { id: "name", label: "Name" },
      { id: "rating", label: "Rating" },
      { id: "recent", label: "Recently Added" }
    ],
    restaurantIds: [
      "sora-ramen-bar",
      "osteria-verde",
      "khao-thai-bistro",
      "sol-taqueria",
      "hearth-crumb",
      "nori-broth",
      "bento-house",
      "uji-tea-room"
    ]
  },
  about: {
    pageTitle: "About RestoQR — Restaurant Menus in One Hub",
    pageDescription: "Learn how RestoQR helps diners discover restaurants, explore menus, and plan an order in one place.",
    eyebrow: "Smart Digital Dining",
    title: "Built for Diners & Restaurants",
    description: "RestoQR replaces messy PDFs and outdated links with live, interactive menus. Diners get clear photos, real-time open hours, timed offers, and 7-language support—while restaurants get custom branding and full menu analytics.",
    actionLabel: "Browse Restaurants",
    actionHref: "#restaurants",
    imageUrl: "assets/figma/hero.webp",
    imageAlt: "RestoQR digital menu experience",
    featureSection: {
      title: "Why Diners Love RestoQR",
      description: "Simple tools to find your next favorite meal, explore menus at a glance, and order with confidence.",
      items: [
        {
          id: "fast-menu-discovery",
          title: "Find Spots Effortlessly",
          description: "Search by name or craving and sort by top ratings or newest openings to pick a place in seconds.",
          icon: "bolt"
        },
        {
          id: "structured-dish-details",
          title: "Menus Made Clear",
          description: "Browse dishes by category, switch between photo or list views, and check prep times, calories, and ingredients.",
          icon: "restaurant_menu"
        },
        {
          id: "read-in-your-language",
          title: "Read in Your Language",
          description: "Switch seamlessly between seven languages—including full right-to-left Arabic—so every menu feels native.",
          icon: "translate"
        },
        {
          id: "honest-diner-reviews",
          title: "Honest Diner Reviews",
          description: "See real 5-star ratings from fellow guests and share, update, or remove your own review anytime.",
          icon: "reviews"
        },
        {
          id: "simple-order-planning",
          title: "Easy Order Planning",
          description: "Adjust dish quantities right from the menu, see your itemized total update live, and review before you clear.",
          icon: "shopping_bag"
        },
        {
          id: "comfortable-day-night",
          title: "Comfortable Day & Night",
          description: "Switch between bright Light mode and easy-on-the-eyes Dark mode, with helpful guidance if nothing matches your search.",
          icon: "contrast"
        },
        {
          id: "full-analytics-system",
          title: "Full Analytics System",
          description: "Track menu visits, dish views, cart additions, favorites, and banner clicks with real-time insights built for restaurant owners.",
          icon: "analytics"
        },
        {
          id: "customizable-menus",
          title: "Customizable Menus",
          description: "Every restaurant can tailor its menu with custom brand colors, backgrounds, fonts, card radii, and elevation to match its identity.",
          icon: "palette"
        },
        {
          id: "live-hours-and-offers",
          title: "Live Hours & Timed Offers",
          description: "Know instantly whether a spot is open or closed in real time, and catch active combo deals and discounts before they expire.",
          icon: "local_offer"
        }
      ]
    },
    languagesSection: {
      title: "Made for Every Diner, Anywhere",
      description: "Enjoy the same smooth experience on your phone, tablet, or computer—in seven languages.",
      devices: ["Phone", "Tablet", "Computer"]
    },
    contactSection: {
      title: "Contact Us",
      description: "Have a question, want to list your restaurant, or just want to say hello? Reach out anytime.",
      items: [
        {
          id: "email",
          title: "Email",
          value: "hello@restoqr.com",
          href: "mailto:hello@restoqr.com",
          actionLabel: "Send Email",
          icon: "mail"
        },
        {
          id: "phone",
          title: "Phone Number",
          value: "+1 (415) 890-4400",
          href: "tel:+14158904400",
          actionLabel: "Call Support",
          icon: "call"
        },
        {
          id: "whatsapp",
          title: "WhatsApp",
          value: "+1 (415) 890-4401",
          href: "https://wa.me/14158904401",
          actionLabel: "Chat on WhatsApp",
          icon: "chat",
          external: true
        },
        {
          id: "facebook",
          title: "Facebook",
          value: "facebook.com/restoqr",
          href: "https://facebook.com/restoqr",
          actionLabel: "Visit Page",
          icon: "public",
          external: true
        }
      ]
    }
  },
  footer: {
    copyright: "© 2026 RestoQR"
  }
};

window.RestoQRData = Object.freeze({
  /**
   * Replace this data source with a cloud-backed request when storage is configured.
   * Keep the returned object compatible with the LandingPageData contract above.
   * @returns {Promise<LandingPageData>}
   */
  getLandingPageData: async () => LANDING_PAGE_DATA
});
