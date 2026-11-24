# ABHAYA (SurakshaAI) — Design System & UI/UX Specification

> **Document Responsibility:** This document is the single source of truth for the visual design system, colour tokens, typography, component standards, loading states, and accessibility baseline for **ABHAYA (SurakshaAI)**.

---

## 1. Brand Identity

- **Brand Name:** SurakshaAI (Platform: **ABHAYA**)
- **Core Philosophy:** *"Safety Shouldn't Require Unlocking Your Phone."*
- **Design Personality:** Trustworthy, Calm, Reassuring, Modern, Intelligent, Accessible, Professional, Human-centered.
- **Emotional Goal:** The interface must communicate **safety, clarity, and confidence** rather than fear or panic. Even during an active SOS state, visual hierarchy must remain calm, legible, and unambiguous so users and guardians can act without cognitive overload.

---

## 2. Colour Palette

The palette pairs warm, grounded neutrals with calm botanical greens and a focused amber accent.

> **Note:** These are initial starting design tokens. All foreground/background combinations must be verified against **WCAG 2.2 AA** contrast ratios (≥ 4.5:1 for normal text, ≥ 3:1 for large text and UI components) before production release and refined if needed.

### 2.1 Brand & Surface Tokens

| Token Name | Role | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Warm Cream** | Main Background | `#F5F1E8` | Primary application canvas and page background |
| **Muted Beige** | Secondary Surface | `#E5E0D5` | Secondary cards, subtle containers, sidebar/panel backgrounds |
| **White** | Clean Surface | `#FFFFFF` | Elevated cards, modals, input fields, primary content containers |
| **Sage Green** | Primary Brand | `#879B83` | Primary brand accents, active navigation states, calm indicators |
| **Walnut Brown** | Deep Brand Colour | `#594237` | High-emphasis brand headers, secondary strong anchors, dark accents |
| **Amber Glow** | Accent | `#D99A3D` | Key highlights, attention callouts, primary non-emergency CTAs |
| **Forest Ink** | Primary Text | `#26332D` | Primary body text, headings, high-contrast icons |

### 2.2 Extended Neutral, Text & Border Tokens (Initial)

| Token Name | Role | Proposed Value | Usage |
| :--- | :--- | :--- | :--- |
| **Forest Ink Muted** | Secondary Text | `#4A5952` | Captions, helper text, timestamps, metadata |
| **Stone Border** | Default Border | `#D2CCC0` | Input borders, card outlines, table dividers |
| **Sand Divider** | Subtle Border | `#E8E3D9` | Hairline separators inside cards and lists |
| **Sage Tint** | Soft Brand Fill | `#EDF2EC` | Subtle selected rows, info banners, active pill backgrounds |

### 2.3 Semantic Colours

Semantic colours communicate system state and urgency. **They must never be used as decorative brand colours**, and brand colours must not be confused with emergency states.

| Semantic State | Purpose | Proposed Base Colour | Usage |
| :--- | :--- | :--- | :--- |
| **Success** | Safe / Confirmed / Connected | Deep Botanical Green (e.g., `#2E7D4F`) | Guardian connected, location shared, safe check-in confirmed |
| **Warning** | Caution / Moderate Risk | Warm Ochre (e.g., `#B86E00`) | Moderate-risk zone, low battery warning, degraded offline mode |
| **Error** | Validation / Failure | Brick Red (e.g., `#B3261E`) | Form errors, failed API request, permission denied |
| **Information** | Guidance / Neutral Notice | Slate Blue (e.g., `#2B5B84`) | Legal disclaimers, onboarding tips, system status notices |
| **Emergency** | Active SOS / Critical Alert | High-Contrast Crimson (e.g., `#C62828` with `#FFFFFF` text) | Active SOS trigger, countdown alert, critical distress state |

> **Accessibility Check:** Because `#879B83` (Sage Green) and `#D99A3D` (Amber Glow) have moderate luminance, avoid placing white text directly on them for small body text. Use **Forest Ink (`#26332D`)** text on light/medium fills, or darken button/badge variants for text contrast compliance.

---

## 3. Colour Distribution (60 / 30 / 10 Principle)

- **60% — Backgrounds & Large Neutral Surfaces:** Warm Cream (`#F5F1E8`), White (`#FFFFFF`), Muted Beige (`#E5E0D5`). Keeps the interface open, calm, and readable.
- **30% — Primary Brand Surfaces & Structural Elements:** Sage Green (`#879B83`), Walnut Brown (`#594237`), Forest Ink (`#26332D`) typography and structural anchors.
- **10% — Accent Colours & Important Highlights:** Amber Glow (`#D99A3D`) for key actions and highlights, plus semantic emergency/status indicators where required.

> **Rule:** The 60/30/10 rule is a visual balance guideline—it must never override readability, contrast compliance, or emergency control visibility.

---

## 4. Typography

### 4.1 Font Families

- **Headings:** `Manrope`, sans-serif
- **Body & UI Elements:** `Inter`, sans-serif
- **Multilingual Fallbacks:** `Noto Sans`, `Noto Sans Devanagari`, and script-specific `Noto Sans` families for Indian languages and supported scripts, followed by `system-ui, sans-serif`.

### 4.2 Type Scale & Hierarchy

| Role | Font | Size (Desktop / Mobile) | Weight | Line Height | Letter Spacing |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display / H1** | Manrope | `32px` / `26px` | `700` | `1.2` | `-0.02em` |
| **H2 (Section)** | Manrope | `24px` / `20px` | `600` | `1.25` | `-0.015em` |
| **H3 (Card Title)** | Manrope | `18px` / `17px` | `600` | `1.3` | `-0.01em` |
| **Body Large** | Inter | `16px` / `16px` | `400` | `1.5` | `0em` |
| **Body Default** | Inter | `14px` / `15px` | `400` | `1.5` | `0em` |
| **Caption / Meta** | Inter | `12px` / `12px` | `500` | `1.4` | `0.01em` |
| **Button Label** | Inter | `14px` / `15px` | `600` | `1.2` | `0.01em` |
| **Form Label** | Inter | `13px` / `14px` | `500` | `1.3` | `0em` |

- **Mobile Readability:** Minimum body/input font size on mobile must be `14px–16px` (preventing unwanted iOS auto-zoom on `16px` inputs).

---

## 5. Component Design Rules

All components must follow consistent spacing (`4px` / `8px` grid), border radius (`8px` default for controls, `12px` for cards, `16px` for modals), and accessible states (default, hover, focus-visible, active, disabled).

1. **Buttons:**
   - Clear hierarchy: Primary, Secondary, Ghost/Tertiary, Destructive, and Emergency.
   - Minimum touch target: `44px × 44px` on mobile and interactive controls.
   - Include loading state (spinner + disabled) to prevent duplicate submissions.
2. **Input Fields & Forms:**
   - Always pair inputs with visible `<label>` elements (never placeholder-only).
   - Display inline validation errors below the field with `aria-describedby` and an error icon (never rely on colour alone).
   - Group related fields logically with clear section headings.
3. **Cards:**
   - Clean White (`#FFFFFF`) or Muted Beige (`#E5E0D5`) surface with `1px` Stone Border (`#D2CCC0`) rather than heavy drop shadows.
   - Consistent internal padding (`16px` mobile, `24px` desktop).
4. **Navigation & Sidebars:**
   - Persistent, predictable navigation; collapsible drawer or bottom bar on mobile.
   - Active state clearly marked with Sage Tint fill and Forest Ink text/indicator.
5. **Dialogs & Modals:**
   - Trap focus inside open dialogs, close on `Escape` (except non-dismissible active SOS countdowns where explicit Cancel is required), and restore focus on close.
6. **Tables:**
   - Right-align numbers, left-align text, sticky headers where appropriate, and responsive card/stacked fallback on narrow screens.
7. **Notifications & Toasts:**
   - Non-blocking for routine feedback (`aria-live="polite"`); assertive (`aria-live="assertive"`) only for critical emergency alerts.
8. **Badges & Tooltips:**
   - Badges must use high-contrast text + icon/label (not colour dots alone). Tooltips must be keyboard-accessible (`focus` + `hover`) and never hold essential instructions.
9. **Tabs & Dropdowns:**
   - Follow WAI-ARIA `tablist` / `listbox` keyboard patterns (`Arrow` keys, `Enter`, `Escape`).
10. **Map Markers (Leaflet.js):**
    - Use distinct shapes and icons in addition to colour to differentiate Risk Hotspots, Safe Zones/Checkpoints, User Location, and SOS Beacons.
11. **Emergency Controls (SOS):**
    - Visually unmistakable, placed in a consistent thumb-reachable zone on mobile, separated from routine navigation to prevent accidental taps, and paired with clear confirmation/cancellation feedback (e.g., hold-to-trigger or brief cancellable countdown for auto-detected events).

---

## 6. Loading States

- **Mandatory Skeleton Loaders:** Use skeleton placeholders that match the layout geometry of incoming content wherever data fetching takes noticeable time.
- **No Blank Screens or Unnecessary Full-Screen Spinners:** Keep navigation and shell interactive while content loads.

| Surface | Loading Pattern |
| :--- | :--- |
| **Dashboards** | Skeleton KPI cards + layout-matched panel placeholders |
| **Cards** | Shimmering/pulsing title, metadata, and body line skeletons (respecting `prefers-reduced-motion`) |
| **Tables** | Header rendered immediately + 5–8 skeleton rows |
| **Maps** | Map container skeleton with calm status indicator ("Loading safety map…") while tiles and GeoJSON risk layers load |
| **Chat Interfaces** | Message bubble skeleton or subtle typing indicator for streaming/pending RAG responses |
| **User Profiles** | Avatar circle + form field skeletons |
| **Notifications** | Compact list-item skeletons in the notification drawer |

---

## 7. UX and Accessibility (WCAG 2.2 AA Baseline)

1. **Keyboard Navigation:** Every interactive control (including map controls, modals, tabs, and SOS cancellation) must be operable via keyboard alone.
2. **Screen Reader Compatibility:** Use semantic HTML (`<main>`, `<nav>`, `<header>`, `<button>`, `<fieldset>`) and appropriate ARIA landmarks/live regions.
3. **Visible Focus Indicators:** Never remove `:focus-visible` outlines. Use a high-contrast `2px` focus ring with `2px` offset.
4. **Colour Contrast:** Enforce WCAG 2.2 AA contrast (≥ 4.5:1 text, ≥ 3:1 UI/graphics) across all themes and states.
5. **Accessible Form Labels & Clear Errors:** Explicit labels, helpful error recovery messages, and `aria-invalid` states.
6. **Touch Targets:** Minimum `44px × 44px` hit area for all mobile buttons, toggles, and map controls.
7. **Responsive Layouts:** Mobile-first design supporting `320px` viewports up to desktop widescreens without horizontal scrolling.
8. **Reduced-Motion Support:** Respect `@media (prefers-reduced-motion: reduce)` by disabling non-essential transitions and skeleton shimmer animations.

---

## 8. Design Don'ts

- **DON'T** clutter dashboards or emergency screens with unnecessary widgets or competing CTAs.
- **DON'T** use excessive gradients, neon/alarmist colours, or heavy drop shadows.
- **DON'T** introduce random or unapproved colours outside the token system.
- **DON'T** use inconsistent spacing, arbitrary font sizes, or tiny text (`< 12px`).
- **DON'T** add excessive or distracting animations, especially during emergency flows.
- **DON'T** sacrifice contrast or accessibility for aesthetic minimalism.
- **DON'T** hide or disguise emergency controls—SOS activation and cancellation must always be immediately understandable.
