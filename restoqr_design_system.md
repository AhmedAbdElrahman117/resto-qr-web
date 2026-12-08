---
name: "RestoQR Design System"
description: "A fast, clean, dual-theme design system for RestoQR—a single hub for browsing restaurants and exploring digital menus."
---

## Overview

RestoQR is a high-speed digital menu hub where diners discover local restaurants, browse structured menus, inspect dish details, and build an order list without friction. The visual language balances **editorial clarity** with **utility-first speed**: generous whitespace, crisp card boundaries, and high-contrast typography keep scanning effortless across both bright daytime environments and dimly lit dining rooms.

## Colors

The palette is anchored by **RestoQR Sky (`#0EA5E9`)**, used for prices, primary actions, active states, and interactive accents. **Emerald (`#10B981`)** communicates positive confirmations such as "Added to Cart", while **Coral Red (`#FF4D4D`)** is reserved strictly for destructive actions like removing items or clearing the cart.

Light mode pairs cool-tinted alabaster surfaces (`#F6FAFF` and `#FFFFFF`) with deep slate ink (`#171C20`). Dark mode uses deep oceanic slate (`#0F1418` and `#171C20`)—never pure black—to prevent text halation while keeping food photography vibrant.

```yaml
colors:
  brand-primary: "#0EA5E9"
  brand-success: "#10B981"
  brand-error: "#FF4D4D"
  light:
    primary: "#006591"
    on-primary: "#FFFFFF"
    primary-container: "#0EA5E9"
    on-primary-container: "#001E2F"
    secondary: "#3C627D"
    on-secondary: "#FFFFFF"
    secondary-container: "#E5F2FF"
    on-secondary-container: "#00344D"
    success: "#047857"
    on-success: "#FFFFFF"
    success-container: "#D1FAE5"
    on-success-container: "#064E3B"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    surface: "#F6FAFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F0F4FA"
    surface-container: "#EAEEF4"
    surface-container-high: "#E4E8EE"
    on-surface: "#171C20"
    on-surface-variant: "#3E4850"
    outline: "#6E7881"
    outline-variant: "#DAE4EE"
  dark:
    primary: "#89CEFF"
    on-primary: "#00344D"
    primary-container: "#0EA5E9"
    on-primary-container: "#001E2F"
    secondary: "#A5CBE9"
    on-secondary: "#04344C"
    secondary-container: "#00344D"
    on-secondary-container: "#C9E6FF"
    success: "#34D399"
    on-success: "#022C22"
    success-container: "#064E3B"
    on-success-container: "#A7F3D0"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    surface: "#0F1418"
    surface-container-lowest: "#0A0F13"
    surface-container-low: "#171C20"
    surface-container: "#1B2024"
    surface-container-high: "#252B2F"
    on-surface: "#DEE3E9"
    on-surface-variant: "#BEC8D2"
    outline: "#88929B"
    outline-variant: "#283239"
```

## Typography

RestoQR uses a crisp three-family system: **Red Hat Text** for geometric, scannable headlines and dish titles; **Instrument Sans** for clean, legible body copy and descriptions; and **Red Hat Mono** for tabular prices, ratings, prep times, and quantity counters.

```yaml
typography:
  display-lg:
    fontFamily: "Red Hat Text"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Red Hat Text"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Red Hat Text"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Red Hat Text"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Red Hat Text"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop layouts use a **Fixed-Max-Width Grid** (`1280px` max container width, `12-column` grid with `24px` gutters and `32px` outer page padding). Spacing follows a strict `4px` base step so card internals, button padding, and section rhythms align cleanly.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  3xl: 64px
```

## Elevation & Depth

Depth is communicated primarily through **tonal surface layering** (`surface` → `surface-container-low` → `surface-container-lowest`) paired with subtle `1px` ghost borders (`outline-variant`). Interactive cards lift subtly on hover with a soft ambient shadow; heavy drop shadows are avoided to keep dense menu grids calm and scannable.

## Shapes

RestoQR uses approachable, modern corner radii: `12px` (`md`) for buttons, inputs, and category chips; `16px` (`lg`) for restaurant and food cards; and `9999px` (`full`) for status pills and quantity steppers. Nested media inside padded cards steps down one radius level (`12px` inside `16px`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel immediate and crisp. Hover and active states respond in `120ms`, while view switches (grid/list toggle, theme switch, cart feedback) settle in `220ms` with a decelerating curve. Nothing loops or animates purely for decoration, and `prefers-reduced-motion` is respected.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Copy is direct, appetizing, and concise. Buttons use clear verb phrases ("Browse Restaurants", "Add to Cart", "Show Details", "Get Directions"). Prices are formatted consistently with two decimal places (`$14.50`), ratings to one decimal (`4.8`), and empty states always explain what happened and offer a clear next action.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Stepper** → `@components/stepper.html` — `stepper-standard`, `stepper-invalid`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
