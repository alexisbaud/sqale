# Feature : Édition HEX des Points de Contrôle

> **Branche** : `feature/001-hex-edit`
> **Branche parente** : `feature/001`
> **Priorité** : Haute
> **Complexité** : Moyenne
> **Statut** : ✅ Implémentée

---

## Contexte

Dans le Bezier Scale Creator, les points de contrôle définissent les couleurs aux extrémités (et potentiellement au milieu) des courbes L, C et H. Actuellement, on ne peut modifier ces points qu'en les déplaçant sur le canvas.

Cette feature permet d'éditer directement le code HEX d'une couleur liée à un point de contrôle, ce qui repositionnera automatiquement ce point sur les 3 courbes (L, C, H) pour correspondre à la couleur saisie.

---

## Spécifications Fonctionnelles

### Déclencheur

- **Clic** sur le code HEX d'une couleur correspondant à un **point de contrôle uniquement**
- Les points d'échantillonnage (sample) et contraints ne sont pas éditables (leur couleur est dérivée de la courbe)

### Distinction Visuelle

- Le code HEX des **points de contrôle** est affiché en **bold**
- Le code HEX des points d'échantillonnage reste en regular

### Comportement de l'Input

| Aspect                  | Comportement                                                       |
| ----------------------- | ------------------------------------------------------------------ |
| **État initial**        | Input **vide**, valeur actuelle affichée en **placeholder**        |
| **Validation auto**     | Dès que 6 caractères HEX valides sont saisis (sans compter le `#`) |
| **Validation manuelle** | Clic en dehors (blur) ou touche `Enter`                            |
| **Annulation**          | Touche `Escape` uniquement (remet la valeur d'origine)             |
| **Erreur de saisie**    | Ignorée silencieusement (pas de toast, pas de message)             |

### Formats HEX Acceptés

| Input          | Résultat      | Exemple               |
| -------------- | ------------- | --------------------- |
| `#RRGGBB`      | Tel quel      | `#FF6B2C` → `#FF6B2C` |
| `RRGGBB`       | Ajout de `#`  | `FF6B2C` → `#FF6B2C`  |
| `RGB`          | Expansion     | `F6C` → `#FF66CC`     |
| `X` (1 char)   | Répétition ×6 | `F` → `#FFFFFF`       |
| `Xx` (2 chars) | Répétition ×3 | `6E` → `#6E6E6E`      |

**Formats NON acceptés** : `rgb()`, `hsl()`, noms de couleurs CSS

### Validation de la Couleur

Une couleur est **refusée** si ses valeurs OKLCH sont hors des limites du canvas :

- **L** (Lightness) : 0 - 100
- **C** (Chroma) : 0 - 0.4
- **H** (Hue) : 0 - 360

Si la couleur est hors limites → l'input est ignoré (comme si rien n'avait été saisi).

### Comportement Après Validation

1. **Conversion** : HEX → OKLCH (via `culori`)
2. **Arrondi** : L à 2 décimales, C à 3 décimales, H à 2 décimales
3. **Mise à jour** : Le point de contrôle est repositionné sur Y dans les 3 courbes L, C, H
4. **Poignées** : Gardent leur **offset relatif** par rapport au point
5. **Ajustement** : Si la courbe sort du canvas après le déplacement, les poignées sont **ajustées automatiquement** pour que la courbe reste dans les limites

### Cas Particuliers

| Cas                         | Comportement                           |
| --------------------------- | -------------------------------------- |
| HEX identique à l'actuel    | Aucune action (pas de recalcul)        |
| Input vide + validation     | Annulation (remet la valeur d'origine) |
| Couleur hors gamut sRGB     | Acceptée si dans les limites OKLCH     |
| Couleur achromatique (gris) | La teinte H est préservée (C < 0.001)  |

---

## Architecture Technique

### Fichiers Existants Pertinents

```
apps/web/src/features/bezier-scale/
├── components/
│   ├── color-item.tsx          # Affiche une couleur dans la sidebar
│   └── editable-value.tsx      # Composant d'édition générique (à forker)
├── store/
│   └── bezier-scale.store.ts   # Store Zustand avec setControlPointY
├── utils/
│   ├── color.ts                # hexToOklch, isValidHex, etc.
│   └── bezier.ts               # adjustHandlesForPointMove
├── schemas/
│   └── color.schema.ts         # Validation Zod (HexColorSchema)
└── constants.ts                # COMPONENT_LIMITS
```

### Fonctions Existantes à Réutiliser

- `hexToOklch(hex)` : Conversion HEX → OKLCH
- `isValidHex(hex)` : Validation format HEX standard
- `adjustHandlesForPointMove(curve, pointIndex, component)` : Ajustement des poignées
- `clampToLimits(value, limits)` : Clamp une valeur dans les limites

---

## Plan de Développement (6 Phases)

### Phase 1 : Utilitaire de Normalisation HEX Étendu

**Objectif** : Créer les fonctions pour gérer les formats HEX courts.

**Fichier** : `apps/web/src/features/bezier-scale/utils/color.ts`

**À créer** :

```typescript
/**
 * Normalise un input HEX étendu vers le format #RRGGBB
 *
 * @param input - Input utilisateur (F, 6E, RGB, RRGGBB, #RRGGBB)
 * @returns Code HEX normalisé (#RRGGBB) ou null si invalide
 *
 * @example
 * normalizeExtendedHex("F")     // "#FFFFFF"
 * normalizeExtendedHex("6E")    // "#6E6E6E"
 * normalizeExtendedHex("F6C")   // "#FF66CC"
 * normalizeExtendedHex("FF6B2C") // "#FF6B2C"
 */
export function normalizeExtendedHex(input: string): string | null;

/**
 * Vérifie si un input correspond à un format HEX étendu valide
 */
export function isValidExtendedHexInput(input: string): boolean;
```

**Tests** : `apps/web/src/features/bezier-scale/utils/color.test.ts`

- Tester tous les formats (1 char, 2 chars, 3 chars, 6 chars, avec/sans #)
- Tester les cas invalides (caractères non-hex, longueurs incorrectes)

**Validation** :

```bash
pnpm typecheck
pnpm test --filter=web -- color.test.ts
```

---

### Phase 2 : Validation Gamut pour HEX

**Objectif** : Vérifier qu'une couleur HEX est dans les limites OKLCH acceptées.

**Fichier** : `apps/web/src/features/bezier-scale/utils/color.ts`

**À créer** :

```typescript
/**
 * Vérifie si une couleur HEX produit des valeurs OKLCH dans les limites
 *
 * @param hex - Code HEX normalisé (#RRGGBB)
 * @returns true si L ∈ [0,100], C ∈ [0,0.4], H ∈ [0,360]
 */
export function isHexWithinOklchLimits(hex: string): boolean;

/**
 * Valide un input HEX pour utilisation dans un point de contrôle
 * Combine : normalisation + conversion + validation limites
 *
 * @returns Objet avec le HEX normalisé et les valeurs OKLCH, ou null si invalide
 */
export function validateHexForControlPoint(input: string): {
  hex: string;
  oklch: { l: number; c: number; h: number };
} | null;
```

**Tests** :

- Couleur dans le gamut sRGB et dans les limites OKLCH → valide
- Couleur hors gamut sRGB mais dans les limites OKLCH → valide
- Couleur avec C > 0.4 → invalide
- Couleur avec L > 100 (impossible en pratique) → invalide

**Validation** :

```bash
pnpm typecheck
pnpm test --filter=web -- color.test.ts
```

---

### Phase 3 : Composant EditableHex

**Objectif** : Créer un composant d'édition spécialisé pour le HEX.

**Fichier** : `apps/web/src/features/bezier-scale/components/editable-hex.tsx`

**Props** :

```typescript
interface EditableHexProps {
  /** Valeur HEX actuelle (ex: "#FF6B2C") */
  value: string;
  /** Callback quand une nouvelle valeur valide est soumise */
  onValueChange: (hex: string) => void;
  /** Fonction de validation externe (optionnelle) */
  validate?: (hex: string) => boolean;
  /** Classes CSS additionnelles */
  className?: string;
  /** Désactive l'édition */
  disabled?: boolean;
}
```

**Comportement spécifique** :

1. Au clic → input vide, `value` en placeholder
2. À chaque frappe → vérifier si 6 chars hex valides → auto-submit
3. Escape → annuler et fermer
4. Blur/Enter → valider et fermer
5. Si validation échoue → ignorer silencieusement, remettre l'ancienne valeur

**Tests** : `apps/web/src/features/bezier-scale/components/editable-hex.test.tsx`

- Test du rendu initial (affiche la valeur)
- Test du clic (ouvre l'input vide avec placeholder)
- Test de l'auto-submit après 6 chars
- Test de Escape (annulation)
- Test du blur (validation)

**Validation** :

```bash
pnpm typecheck
pnpm test --filter=web -- editable-hex.test.tsx
```

---

### Phase 4 : Intégration dans ColorItem

**Objectif** : Utiliser `EditableHex` dans la sidebar pour les points de contrôle.

**Fichier** : `apps/web/src/features/bezier-scale/components/color-item.tsx`

**Modifications** :

1. Importer `EditableHex` et `validateHexForControlPoint`

2. Remplacer le bloc HEX (lignes ~209-225) :

```tsx
{
  /* Ligne 2: Code HEX */
}
<div
  className={cn(
    "text-xs text-neutral-500 font-mono mt-0.5",
    isControlPoint && "font-bold" // <- AJOUT
  )}
>
  {isControlPoint && onValuesChange ? (
    <EditableHex
      value={color.hex.toUpperCase()}
      onValueChange={(hex) => {
        const result = validateHexForControlPoint(hex);
        if (result) {
          onValuesChange(result.oklch.l, result.oklch.c, result.oklch.h);
        }
      }}
      validate={(input) => validateHexForControlPoint(input) !== null}
    />
  ) : (
    <span>{color.hex.toUpperCase()}</span>
  )}
</div>;
```

**Tests** : Mettre à jour `apps/web/src/features/bezier-scale/components/color-item.test.tsx`

- Vérifier que le HEX des control points est en bold
- Vérifier que `EditableHex` est rendu pour les control points
- Vérifier que le span simple est rendu pour les sample points

**Validation** :

```bash
pnpm typecheck
pnpm test --filter=web -- color-item.test.tsx
```

---

### Phase 5 : Action Store pour Mise à Jour via HEX

**Objectif** : Créer une action qui met à jour un point de contrôle depuis un HEX.

**Fichier** : `apps/web/src/features/bezier-scale/store/bezier-scale.store.ts`

**À ajouter dans les actions** :

```typescript
/**
 * Met à jour un point de contrôle à partir d'une couleur HEX
 *
 * @param colorIndex - Index de la couleur dans colorDefinitions
 * @param l - Nouvelle valeur L (0-100)
 * @param c - Nouvelle valeur C (0-0.4)
 * @param h - Nouvelle valeur H (0-360)
 */
setControlPointFromOklch: (colorIndex: number, l: number, c: number, h: number) => void;
```

**Logique** :

1. Trouver l'index du point de contrôle dans les courbes
2. Pour chaque composante (L, C, H) :
   - Mettre à jour `position.y` avec la valeur correspondante
   - Appeler `adjustHandlesForPointMove` pour ajuster les poignées

**Note** : La fonction `onValuesChange` dans `color-sidebar.tsx` appelle déjà `setControlPointY` pour chaque composante. Vérifier si cette approche est suffisante ou si une action atomique est nécessaire.

**Tests** : `apps/web/src/features/bezier-scale/store/bezier-scale.store.test.ts`

- Vérifier que les 3 courbes sont mises à jour
- Vérifier que les poignées sont ajustées si nécessaire

**Validation** :

```bash
pnpm typecheck
pnpm test --filter=web -- bezier-scale.store.test.ts
```

---

### Phase 6 : Tests d'Intégration et Polish

**Objectif** : S'assurer que le flux complet fonctionne.

**Tests manuels** :

1. Cliquer sur le HEX d'un point de contrôle → input vide avec placeholder
2. Taper "F" puis Tab → devrait afficher #FFFFFF
3. Taper "6E" puis Enter → devrait afficher #6E6E6E
4. Taper "FF0000" (rouge vif) → auto-validation, point se déplace
5. Taper Escape → annulation, valeur d'origine restaurée
6. Taper une couleur avec C > 0.4 → ignoré
7. Vérifier que les poignées sont ajustées si la courbe sort du canvas

**Edge cases à vérifier** :

- Point de contrôle aux extrémités (X=0 et X=1)
- Point de contrôle intermédiaire (X entre 0 et 1)
- Couleurs très sombres (L proche de 0)
- Couleurs très claires (L proche de 100)
- Couleurs très saturées (C proche de 0.4)

**Cleanup** :

- Supprimer les `console.log` de debug
- Vérifier les lint warnings
- Mettre à jour la documentation si nécessaire

---

## Checklist de Validation Finale

- [x] `pnpm typecheck` passe sans erreur
- [x] `pnpm test --filter=web` passe sans erreur (285 tests)
- [x] Tests manuels validés
- [x] Code review des fichiers modifiés
- [ ] PR créée vers `feature/001` (pas vers `main`)

---

## Fichiers Modifiés (Résumé)

| Fichier                              | Type de modification                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `utils/color.ts`                     | +4 fonctions (`normalizeExtendedHex`, `isValidExtendedHexInput`, `isHexWithinOklchLimits`, `validateHexForControlPoint`) |
| `utils/color.test.ts`                | +17 tests pour les nouvelles fonctions                                                                                   |
| `utils/index.ts`                     | Export des nouvelles fonctions                                                                                           |
| `components/editable-hex.tsx`        | Nouveau composant                                                                                                        |
| `components/editable-hex.test.tsx`   | +24 tests pour le composant                                                                                              |
| `components/index.ts`                | Export de `EditableHex`                                                                                                  |
| `components/color-item.tsx`          | Intégration `EditableHex`, style bold, gestion achromatique                                                              |
| `components/color-sidebar.tsx`       | Passage de `onValuesChange` aux control points                                                                           |
| `components/bezier-scale-editor.tsx` | Sidebar élargie à 384px (`w-96`)                                                                                         |
| `constants.ts`                       | `CHROMA_LIMITS.precision` : 4 → 3                                                                                        |

---

## Implémentation Finale

### Fonctions ajoutées (`utils/color.ts`)

```typescript
// Normalise les formats HEX étendus (F, 6E, F6C, FF6B2C) → #RRGGBB
normalizeExtendedHex(input: string): string | null

// Vérifie si un input est un format HEX étendu valide
isValidExtendedHexInput(input: string): boolean

// Vérifie si un HEX est dans les limites OKLCH
isHexWithinOklchLimits(hex: string): boolean

// Valide et convertit un HEX pour un point de contrôle
validateHexForControlPoint(input: string): { hex: string; oklch: OklchColor } | null
```

### Composant `EditableHex`

Composant spécialisé pour l'édition de codes HEX avec :

- Input vide au clic, valeur actuelle en placeholder
- Auto-submit après 6 caractères HEX valides
- Support des formats étendus (1, 2, 3, 6 chars)
- Annulation avec Escape
- Validation silencieuse (pas d'erreur affichée)

### Précisions d'arrondi

| Composante    | Précision   | Exemple |
| ------------- | ----------- | ------- |
| L (Lightness) | 2 décimales | 72.35   |
| C (Chroma)    | 3 décimales | 0.189   |
| H (Hue)       | 2 décimales | 29.23   |

### Gestion des couleurs achromatiques

Quand une couleur grise est saisie (C < 0.001), la teinte H existante est préservée car elle n'est pas définie pour les couleurs sans saturation.
