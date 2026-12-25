# Contributing to Esm Famil Arcade

Thanks for helping make **Esm Famil Arcade** even more fun for game nights!

## Getting Started

1. Fork the repository and create a branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies:
   ```bash
   bun install
   # or: npm install
   ```
3. Run the development server:
   ```bash
   bun run dev
   ```

## Before Opening a Pull Request

Please verify all checks pass locally:

```bash
# Type-check and build the production bundle
bun run build

# Verify Express server syntax
node --check server.js

# Lint Firestore security rules
bun run lint:rules
```

## Guidelines

- **8-Bit Aesthetic Consistency**: Keep UI components crisp, stepped, and high-contrast using the design tokens in `src/index.css` and handcrafted SVG pixel art in `src/components/PixelAvatar.tsx`.
- **Clean English UI / Multilingual Gameplay**: Keep interface labels in English while preserving `dir="auto"` and Persian/Arabic/Latin normalization in `src/lib/scoring.ts` so players can write answers in any language.
- **Security Rules Safety**: Any change to `firestore.rules` or Firestore document shapes must pass `bun run lint:rules` and preserve anti-peek answer isolation, server-timestamped 15-second `STOP!` validation, and deterministic single-vote checks.
- **Keep PRs Focused**: One feature or bug fix per pull request with a brief summary of what changed and how it was tested.
