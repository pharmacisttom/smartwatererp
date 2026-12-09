# UI/UX Design System — SmartWater ERP v1.0

**Status:** DRAFT — Phase 00 Implemented Baseline

## 1. Color Palette Tokens

| Token | Hex | Usage |
| :--- | :--- | :--- |
| Primary | `#0369A1` | Primary brand actions, active navigation, water identity |
| Secondary | `#0891B2` | Secondary controls, accents, data series |
| Accent | `#0D9488` | Positive water/quality highlights |
| Background | `#F8FAFC` | Application canvas (Light Mode) |
| Surface | `#FFFFFF` | Cards, tables, modals (Light Mode) |
| Text | `#0F172A` | Primary high-contrast body text |
| Success | `#15803D` | Active badges, passed QC, healthy status |
| Warning | `#B45309` | Pending approval, upcoming phases, alerts |
| Danger | `#B91C1C` | Errors, recalls, deactivated/blocked states |

## 2. Typography & Localization
- **Fonts:** `Noto Sans Thai` (Primary), `Inter` (Secondary/Numeric).
- **Icons:** `lucide-react` (Primary UI icons) and `simple-icons` (External integrations). **Zero Emoji icons.**
- **Dialogs:** `sweetalert2` for destructive/critical confirmations.
- **Accessibility:** WCAG 2.2 AA contrast, visible focus rings, keyboard-navigable menus/modals, `aria-label` on icon-only controls.
- **Responsive Breakpoints Verified:** `1920x1080`, `1366x768`, `768x1024`, `390x844`.
