# Conventions de code

Ce document décrit les conventions de code à suivre pour contribuer au projet Sqale.

## TypeScript

### Nommage

| Élément               | Convention                 | Exemple                               |
| --------------------- | -------------------------- | ------------------------------------- |
| Fichiers              | kebab-case                 | `color-picker.tsx`, `bezier-utils.ts` |
| Classes               | PascalCase                 | `ColorScale`, `BezierCurve`           |
| Fonctions / Variables | camelCase                  | `calculateLuminance`, `curvePoints`   |
| Constantes            | SCREAMING_SNAKE_CASE       | `MAX_CHROMA`, `DEFAULT_HUE`           |
| Types / Interfaces    | PascalCase                 | `ColorValue`, `CurvePoint`            |
| Enums                 | PascalCase (membres aussi) | `ExportFormat.CSS`                    |

### Typage strict

```typescript
// ✅ Types explicites sur les fonctions exportées
export function interpolate(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

// ✅ Type guards plutôt que `as`
function isColorValue(value: unknown): value is ColorValue {
  return typeof value === "object" && value !== null && "l" in value;
}

// ❌ Jamais de `any`
function process(data: any) {} // INTERDIT

// ❌ Éviter les assertions de type
const color = data as ColorValue; // ÉVITER
```

### Imports

```typescript
// ✅ Imports de types explicites
import type { ColorValue, CurveConfig } from "@/types";
import { calculateColor } from "@/lib/color-utils";

// ✅ Ordre des imports
// 1. Modules externes (react, etc.)
// 2. Alias internes (@/)
// 3. Imports relatifs (./)
import { useState } from "react";
import { cn } from "@/lib/utils";
import { localHelper } from "./helpers";
```

### Gestion des erreurs

```typescript
// ✅ Erreurs typées
export class InvalidColorError extends Error {
  constructor(value: string) {
    super(`Invalid color value: ${value}`);
    this.name = "InvalidColorError";
  }
}

// ✅ Try-catch avec gestion
try {
  const color = parseColor(input);
} catch (error) {
  if (error instanceof InvalidColorError) {
    // Gestion spécifique
  }
  throw error; // Re-throw si non géré
}

// ❌ Catch vide
try {
  await operation();
} catch (error) {
  // Silence... INTERDIT
}
```

## React

### Structure des composants

```typescript
// 1. Imports
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

// 2. Types
interface ColorPickerProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

// 3. Composant (export nommé)
export function ColorPicker({ value, onChange, className }: ColorPickerProps) {
  // Hooks en premier
  const [isOpen, setIsOpen] = useState(false);

  // Handlers
  const handleSelect = (color: string) => {
    onChange(color);
    setIsOpen(false);
  };

  // Render
  return (
    <div className={cn("relative", className)}>
      {/* ... */}
    </div>
  );
}
```

### Conventions React

```typescript
// ✅ Export nommé (pas default)
export function Button() { }

// ✅ Props destructurées
function Card({ title, children }: CardProps) { }

// ✅ Fragments explicites si nécessaire
return (
  <>
    <Header />
    <Content />
  </>
);

// ✅ Callbacks mémoïsés si passés en props
const handleClick = useCallback(() => {
  // ...
}, [dependency]);

// ❌ Pas d'index comme key (sauf liste statique)
{items.map((item, index) => (
  <Item key={index} /> // ÉVITER
))}

// ✅ Utiliser un ID unique
{items.map((item) => (
  <Item key={item.id} />
))}
```

## Tailwind CSS

### Classes utilitaires

```tsx
// ✅ Ordre logique des classes
<div className="flex items-center gap-4 p-4 rounded-lg bg-primary-100 hover:bg-primary-200">

// Ordre recommandé :
// 1. Layout (flex, grid, block)
// 2. Positionnement (relative, absolute)
// 3. Dimensions (w-, h-, min-, max-)
// 4. Spacing (p-, m-, gap-)
// 5. Typographie (text-, font-)
// 6. Couleurs (bg-, text-, border-)
// 7. Effets (shadow, opacity)
// 8. États (hover:, focus:)
// 9. Responsive (sm:, md:, lg:)
```

### Classes conditionnelles

```tsx
// ✅ Utiliser cn() pour les conditions
<button className={cn(
  "px-4 py-2 rounded",
  variant === "primary" && "bg-primary-600 text-white",
  disabled && "opacity-50 cursor-not-allowed"
)}>

// ✅ CVA pour les variantes complexes
const buttonVariants = cva("base-classes", {
  variants: {
    variant: { primary: "...", secondary: "..." },
    size: { sm: "...", md: "..." },
  },
});
```

## Commentaires

```typescript
// ✅ Commentaires pour expliquer le "pourquoi", pas le "quoi"
// Gamut mapping nécessaire car OKLCH peut produire des couleurs hors sRGB
const clampedColor = mapToSrgb(color);

// ❌ Commentaires redondants
// Incrémente le compteur
counter++;

// ✅ JSDoc pour les fonctions publiques complexes
/**
 * Interpole une couleur le long d'une courbe de Bézier.
 * @param curve - Points de contrôle de la courbe
 * @param t - Position sur la courbe (0-1)
 * @returns Valeur interpolée
 */
export function interpolateCurve(curve: CurvePoint[], t: number): number {
  // ...
}
```

## Tests

```typescript
// ✅ Structure describe/it en français
describe("ColorUtils", () => {
  describe("parseOklch", () => {
    it("parse une couleur OKLCH valide", () => {
      const result = parseOklch("oklch(50% 0.2 250)");
      expect(result).toEqual({ l: 0.5, c: 0.2, h: 250 });
    });

    it("échoue sur une valeur invalide", () => {
      expect(() => parseOklch("invalid")).toThrow(InvalidColorError);
    });
  });
});

// ✅ Pattern AAA (Arrange, Act, Assert)
it("calcule la luminance correctement", () => {
  // Arrange
  const color = { l: 0.5, c: 0.2, h: 250 };

  // Act
  const luminance = calculateLuminance(color);

  // Assert
  expect(luminance).toBeCloseTo(0.5, 2);
});
```

## Fichiers et dossiers

```
src/
├── components/
│   ├── ui/                    # Composants primitifs
│   │   ├── button.tsx
│   │   └── index.ts           # Barrel export
│   └── features/              # Composants métier
│       └── color-scale/
│           ├── curve-editor.tsx
│           ├── color-preview.tsx
│           ├── hooks/
│           │   └── use-curve.ts
│           └── index.ts
├── lib/                       # Utilitaires purs
│   ├── utils.ts
│   └── color/
│       ├── oklch.ts
│       └── bezier.ts
├── types/                     # Types partagés
│   └── color.types.ts
└── styles/
    └── globals.css
```

## Checklist avant commit

- [ ] Pas de `any` dans le code
- [ ] Pas de `console.log` (utiliser un logger si nécessaire)
- [ ] Types explicites sur les exports
- [ ] Tests pour les nouvelles fonctions
- [ ] Pas de warnings TypeScript
- [ ] Code formaté (`pnpm format`)
