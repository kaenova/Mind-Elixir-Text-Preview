# AGENTS.md

- Use Bun for Node work in this repo: `bun install`, `bun run dev`, `bun run build`, `bun run lint`, `bun run typecheck`.
- Use `bunx shadcn@latest add <component>` for new UI; this repo is a shadcn/ui template, and base components live in `components/ui`.
- Main app entrypoints are `app/layout.tsx` and `app/page.tsx`; keep changes centered there unless you are adding shared UI.
- `components.json` is the shadcn source of truth: `radix-nova` style, `hugeicons`, `@/components`, `@/components/ui`, `@/lib/utils`, and `@/hooks` aliases.
- Reuse `cn` from `lib/utils.ts` for class merging instead of hand-joining Tailwind classes.
- Prettier here uses no semicolons, double quotes, 2-space indentation, 80-char lines, and `prettier-plugin-tailwindcss`; keep formatting aligned with that.
- `components/theme-provider.tsx` uses class-based dark mode and the `d` hotkey; do not add shortcuts that fire while typing.
- Treat `.next/`, `out/`, `build/`, `coverage/`, and lockfile noise as generated output; do not edit them by hand.
