# Design System — Composants UI

Documentation des composants du Design System Sqale.

## Principes

1. **Accessibilité** : Tous les composants respectent les standards WCAG
2. **Composabilité** : Composants primitifs combinables
3. **Type-safety** : Props entièrement typées avec TypeScript
4. **Variantes** : Gérées avec CVA (Class Variance Authority)

## Utilitaire `cn()`

Fonction pour fusionner les classes Tailwind de manière intelligente.

**Fichier :** `src/lib/utils.ts`

```tsx
import { cn } from "@/lib/utils";

// Usage
<div
  className={cn(
    "base-class",
    isActive && "active-class",
    className // props className
  )}
/>;
```

**Fonctionnalités :**

- Fusionne les classes avec `clsx`
- Résout les conflits Tailwind avec `tailwind-merge`

---

## Button

Bouton avec plusieurs variantes et tailles.

**Fichier :** `src/components/ui/button.tsx`

### Props

| Prop        | Type                                               | Default     | Description            |
| ----------- | -------------------------------------------------- | ----------- | ---------------------- |
| `variant`   | `"primary" \| "secondary" \| "outline" \| "ghost"` | `"primary"` | Style visuel           |
| `size`      | `"sm" \| "md" \| "lg"`                             | `"md"`      | Taille                 |
| `className` | `string`                                           | —           | Classes additionnelles |
| `...props`  | `ButtonHTMLAttributes`                             | —           | Props HTML standard    |

### Variantes

#### `variant`

| Valeur      | Description                    | Aperçu                          |
| ----------- | ------------------------------ | ------------------------------- |
| `primary`   | Action principale, fond coloré | Fond bleu, texte blanc          |
| `secondary` | Action secondaire, fond léger  | Fond bleu clair, texte foncé    |
| `outline`   | Bordure uniquement             | Bordure bleue, fond transparent |
| `ghost`     | Minimal, hover uniquement      | Transparent, hover gris         |

#### `size`

| Valeur | Hauteur | Padding | Taille texte |
| ------ | ------- | ------- | ------------ |
| `sm`   | 32px    | 12px    | 14px         |
| `md`   | 40px    | 16px    | 16px         |
| `lg`   | 48px    | 24px    | 18px         |

### Exemples

```tsx
import { Button } from "@/components/ui";

// Basique
<Button>Cliquer</Button>

// Variantes
<Button variant="primary">Confirmer</Button>
<Button variant="secondary">Annuler</Button>
<Button variant="outline">Options</Button>
<Button variant="ghost">Fermer</Button>

// Tailles
<Button size="sm">Petit</Button>
<Button size="md">Moyen</Button>
<Button size="lg">Grand</Button>

// Combiné
<Button variant="outline" size="lg">
  Grande action secondaire
</Button>

// Désactivé
<Button disabled>Indisponible</Button>

// Avec className custom
<Button className="w-full">Pleine largeur</Button>
```

### Code source

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary-600 text-white hover:bg-primary-700",
        secondary: "bg-primary-100 text-primary-900 hover:bg-primary-200",
        outline: "border border-primary-300 bg-transparent hover:bg-primary-50",
        ghost: "hover:bg-primary-100",
      },
      size: {
        sm: "h-8 px-3 text-sm",
        md: "h-10 px-4 text-base",
        lg: "h-12 px-6 text-lg",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
```

---

## Composants à venir

Les composants suivants seront ajoutés au fur et à mesure du développement :

| Composant     | Description            | Priorité |
| ------------- | ---------------------- | -------- |
| `Input`       | Champ de saisie texte  | Haute    |
| `Slider`      | Curseur de valeur      | Haute    |
| `ColorSwatch` | Aperçu d'une couleur   | Haute    |
| `Card`        | Conteneur avec bordure | Moyenne  |
| `Tooltip`     | Info-bulle             | Moyenne  |
| `Select`      | Liste déroulante       | Moyenne  |
| `Dialog`      | Modal                  | Basse    |

---

## Ajouter un composant

1. Créer le fichier dans `src/components/ui/`
2. Utiliser CVA pour les variantes
3. Exporter depuis `src/components/ui/index.ts`
4. Documenter dans ce fichier

**Template :**

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const componentVariants = cva("base-classes", {
  variants: {
    variant: {
      default: "...",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

interface ComponentProps extends VariantProps<typeof componentVariants> {
  className?: string;
}

export function Component({ className, variant, ...props }: ComponentProps) {
  return <div className={cn(componentVariants({ variant, className }))} {...props} />;
}
```
