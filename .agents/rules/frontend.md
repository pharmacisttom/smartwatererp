---
trigger: model_decision
description: Apply when building or editing Next.js App Router pages, UI components, Tailwind styles, or client data fetching.
---

# Frontend & UI/UX Rules

- **Stack:** Next.js 15 App Router, React 19, TypeScript Strict, Tailwind CSS v4, TanStack Query, TanStack Table v8, React Hook Form + Zod, Recharts, SweetAlert2.
- **Design Tokens:** Primary `#0369A1`, Secondary `#0891B2`, Accent `#0D9488`, Background `#F8FAFC`, Surface `#FFFFFF`, Text `#0F172A`, Success `#15803D`, Warning `#B45309`, Danger `#B91C1C`. Fonts: `Noto Sans Thai` + `Inter`.
- **Icons:** Use `lucide-react` for UI icons and `simple-icons` for external brand marks. Never use Emojis as UI icons.
- **No Fake Controls:** Every button must execute a real API action or clearly display a disabled/planned phase state.
- **Accessibility & Responsive:** Meet WCAG 2.2 AA and verify layouts at `1920x1080`, `1366x768`, `768x1024`, and `390x844` without horizontal overflow.
