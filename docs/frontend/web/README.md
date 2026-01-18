# Application Web (`apps/web`)

Documentation de l'application frontend React.

## Stack

| Technologie  | Version | Rôle                    |
| ------------ | ------- | ----------------------- |
| React        | 19      | Framework UI            |
| Vite         | 6       | Bundler / Dev server    |
| TypeScript   | 5.7     | Typage statique         |
| Tailwind CSS | 4       | Styling utility-first   |
| CVA          | 0.7     | Variantes de composants |

## Structure des dossiers

```
apps/web/
├── src/
│   ├── components/
│   │   ├── ui/              # Design System (Button, Input, etc.)
│   │   ├── features/        # Composants métier par feature
│   │   └── layouts/         # Layouts de pages
│   ├── lib/
│   │   └── utils.ts         # Utilitaires (cn, etc.)
│   ├── styles/
│   │   └── globals.css      # Styles globaux + thème Tailwind
│   ├── app.tsx              # Composant racine
│   └── main.tsx             # Point d'entrée
├── index.html
├── vite.config.ts
├── tsconfig.json
└── package.json
```

## Conventions

### Imports

Utiliser l'alias `@/` pour les imports absolus :

```tsx
// ✅ Correct
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

// ❌ Éviter
import { Button } from "../../../components/ui";
```

### Composants

**Nommage :**

- Fichiers en kebab-case : `color-picker.tsx`
- Composants en PascalCase : `ColorPicker`
- Un composant par fichier

**Structure d'un composant :**

```tsx
// Imports
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

// Types (si complexes, extraire dans un fichier .types.ts)
interface ColorPickerProps {
  value: string;
  onChange: (value: string) => void;
}

// Composant
export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return <div className="...">{/* ... */}</div>;
}
```

### Styling avec Tailwind

**Classes utilitaires :**

```tsx
<div className="flex items-center gap-4 p-4 rounded-lg bg-primary-100">
```

**Classes conditionnelles avec `cn()` :**

```tsx
<button className={cn(
  "px-4 py-2 rounded",
  isActive && "bg-primary-600 text-white",
  isDisabled && "opacity-50 cursor-not-allowed"
)}>
```

**Variantes avec CVA :**

```tsx
import { cva } from "class-variance-authority";

const buttonVariants = cva("base-classes", {
  variants: {
    variant: {
      primary: "bg-primary-600 text-white",
      secondary: "bg-primary-100 text-primary-900",
    },
  },
  defaultVariants: {
    variant: "primary",
  },
});
```

## Thème OKLCH

Le thème est défini dans `src/styles/globals.css` en utilisant les variables CSS Tailwind v4 :

```css
@theme {
  --color-primary-500: oklch(58% 0.18 250);
  /* ... */
}
```

Les couleurs sont définies en OKLCH pour garantir une cohérence perceptuelle.

## Scripts

```bash
# Développement
pnpm dev              # Lance le serveur sur localhost:3000

# Build
pnpm build            # Build de production
pnpm preview          # Prévisualise le build

# Qualité
pnpm typecheck        # Vérifie les types
pnpm lint             # Lance ESLint
```

## Alias de chemins

Configurés dans `tsconfig.json` et `vite.config.ts` :

| Alias | Chemin    |
| ----- | --------- |
| `@/*` | `./src/*` |

## Fichiers de configuration

| Fichier            | Rôle                                |
| ------------------ | ----------------------------------- |
| `vite.config.ts`   | Configuration Vite (plugins, alias) |
| `tsconfig.json`    | Configuration TypeScript            |
| `eslint.config.js` | Configuration ESLint                |
| `index.html`       | Template HTML                       |
