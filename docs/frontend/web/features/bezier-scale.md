# Feature : Bezier Scale Editor

Éditeur de courbes de Bézier pour la création d'échelles de couleurs OKLCH.

## Vue d'ensemble

Le Bezier Scale Editor permet de créer des échelles de couleurs harmonieuses en manipulant des courbes de Bézier pour les composantes L (Lightness), C (Chroma) et H (Hue) de l'espace colorimétrique OKLCH.

### Fonctionnalités principales

- **Édition visuelle** : Manipulation directe des points de contrôle et poignées
- **Contraintes APCA** : Verrouillage du contraste pour l'accessibilité
- **Prévisualisation temps réel** : Les couleurs sont recalculées instantanément
- **Validation gamut** : Indication visuelle des couleurs hors gamut sRGB

---

## Architecture

### Structure des fichiers

```
src/features/bezier-scale/
├── components/           # Composants React
│   ├── bezier-canvas.tsx       # Canvas SVG pour les courbes
│   ├── bezier-curve-path.tsx   # Rendu du path SVG de la courbe
│   ├── bezier-scale-editor.tsx # Composant principal de l'éditeur
│   ├── color-item.tsx          # Item de couleur dans la sidebar
│   ├── color-sidebar.tsx       # Sidebar avec la liste des couleurs
│   ├── control-point.tsx       # Point de contrôle avec poignées
│   ├── editable-value.tsx      # Champ éditable inline
│   ├── sample-point.tsx        # Point d'échantillonnage
│   └── sidebar.tsx             # Conteneur de la sidebar
├── hooks/                # Hooks React personnalisés
│   ├── use-canvas-interactions.ts  # Interactions combinées
│   ├── use-drag-handle.ts          # Drag des poignées
│   └── use-drag-point.ts           # Drag des points
├── schemas/              # Schémas de validation Zod
│   └── color.schema.ts   # Validation des couleurs et APCA
├── store/                # État global Zustand
│   └── bezier-scale.store.ts
├── utils/                # Utilitaires
│   ├── apca-constraint.ts  # Calcul des contraintes APCA
│   ├── bezier.ts           # Calculs mathématiques Bézier
│   ├── color.ts            # Conversions de couleurs
│   └── dom.ts              # Utilitaires DOM avec type guards
├── constants.ts          # Constantes de configuration
├── types.ts              # Types TypeScript
└── index.ts              # Barrel exports
```

### Flux de données

```mermaid
flowchart TD
    UI[User Interaction] --> Hooks[Hooks useDrag*]
    Hooks --> Store[Zustand Store]
    Store --> Selectors[useGeneratedColors]
    Selectors --> Utils[Utils bezier/color]
    Utils --> Colors[GeneratedColor[]]
    Colors --> Components[React Components]
    Components --> UI
```

---

## Modèle de données

### Types principaux

```typescript
/** Composante de couleur OKLCH */
type ColorComponent = "L" | "C" | "H";

/** Point de contrôle avec poignées */
interface ControlPoint {
  type: "control";
  position: Point2D; // { x: 0-1, y: valeur }
  handleIn: BezierHandle; // Offset relatif
  handleOut: BezierHandle; // Offset relatif
}

/** Couleur générée */
interface GeneratedColor {
  id: string;
  name: string;
  index: number;
  pointType: "control" | "sample" | "constrained";
  x: number; // Position sur la courbe
  oklch: OklchColor; // { l, c, h }
  hex: string; // Code HEX
  apca: number; // Contraste APCA calculé
  targetApca?: number; // APCA cible si contraint
  isOutOfGamut: boolean;
}
```

### État du store

```typescript
interface BezierScaleState {
  curves: CurveSet; // 3 courbes (L, C, H)
  colorDefinitions: ColorDefinition[];
  referenceColor: string; // HEX pour calcul APCA
  selectedPointIndex: number | null;
}
```

---

## Composants

### `BezierScaleEditor`

Composant principal qui orchestre l'éditeur complet.

**Fichier :** `components/bezier-scale-editor.tsx`

**Props :**

| Prop        | Type      | Default | Description                |
| ----------- | --------- | ------- | -------------------------- |
| `className` | `string?` | —       | Classes CSS additionnelles |

**Usage :**

```tsx
import { BezierScaleEditor } from "@/features/bezier-scale";

function App() {
  return <BezierScaleEditor className="h-screen" />;
}
```

---

### `BezierCanvas`

Canvas SVG pour afficher et manipuler une courbe de Bézier.

**Fichier :** `components/bezier-canvas.tsx`

**Props :**

| Prop                 | Type                                   | Default | Description                             |
| -------------------- | -------------------------------------- | ------- | --------------------------------------- |
| `component`          | `"L" \| "C" \| "H"`                    | —       | Composante de couleur à afficher        |
| `children`           | `ReactNode?`                           | —       | Contenu SVG à afficher (courbe, points) |
| `onDimensionsChange` | `(dims: CanvasDimensions) => void`     | —       | Callback quand les dimensions changent  |
| `onSvgRef`           | `(ref: SVGSVGElement \| null) => void` | —       | Callback pour obtenir la référence SVG  |

**Usage :**

```tsx
import { BezierCanvas } from "@/features/bezier-scale/components";

<BezierCanvas component="L" onDimensionsChange={setDimensions} onSvgRef={handleSvgRef}>
  <BezierCurvePath curve={curve} dimensions={dimensions} />
</BezierCanvas>;
```

---

### `BezierCurvePath`

Rendu SVG du path d'une courbe de Bézier.

**Fichier :** `components/bezier-curve-path.tsx`

**Props :**

| Prop         | Type               | Description                  |
| ------------ | ------------------ | ---------------------------- |
| `curve`      | `BezierCurve`      | Courbe à afficher            |
| `component`  | `ColorComponent`   | Composante (pour le scaling) |
| `dimensions` | `CanvasDimensions` | Dimensions du canvas         |

---

### `ControlPointDisplay`

Affiche un point de contrôle avec ses poignées de Bézier.

**Fichier :** `components/control-point.tsx`

**Props :**

| Prop                 | Type                                                            | Description                        |
| -------------------- | --------------------------------------------------------------- | ---------------------------------- |
| `point`              | `ControlPoint`                                                  | Point de contrôle à afficher       |
| `component`          | `ColorComponent`                                                | Composante (pour le scaling)       |
| `dimensions`         | `CanvasDimensions`                                              | Dimensions du canvas               |
| `index`              | `number`                                                        | Index du point                     |
| `totalControlPoints` | `number`                                                        | Nombre total de points de contrôle |
| `isSelected`         | `boolean?`                                                      | Si le point est sélectionné        |
| `onPointClick`       | `(index: number) => void`                                       | Callback au clic                   |
| `onPointDragStart`   | `(index: number, e: PointerEvent) => void`                      | Callback au début du drag          |
| `onHandleDragStart`  | `(index: number, type: "in" \| "out", e: PointerEvent) => void` | Callback au drag d'une poignée     |

**Comportement des poignées :**

Les poignées de Bézier peuvent être déplacées librement avec les contraintes suivantes :

- **Symétrie de direction** : Pour les points intermédiaires, les poignées `handleIn` et `handleOut` sont symétriques en direction (mais pas en longueur).
- **Contraintes de base** :
  - `handleIn.x <= 0` (pointe vers la gauche)
  - `handleOut.x >= 0` (pointe vers la droite)
- **Croisement autorisé** : Les poignées peuvent se croiser en X et plusieurs points peuvent avoir le même X sans restriction.
- **Push automatique** : Le système applique un ajustement automatique des poignées voisines **uniquement** pour :
  - Éviter les boucles (non-monotonie en X)
  - Maintenir la courbe dans les limites Y (L, C, H)
  - Maintenir la courbe dans les limites X [0, 1]
- **Pas de push pour le même X** : Si deux points de contrôle ont le même X, aucune poignée n'est poussée automatiquement.

Le push est calculé via `calculateHandlePushForMonotonicity` qui vérifie la monotonie de chaque segment affecté et ajuste uniquement les poignées nécessaires pour restaurer la monotonie.

---

### `SamplePointDisplay`

Affiche un point d'échantillonnage sur la courbe.

**Fichier :** `components/sample-point.tsx`

**Props :**

| Prop            | Type                      | Description                          |
| --------------- | ------------------------- | ------------------------------------ |
| `x`             | `number`                  | Position X normalisée (0-1)          |
| `y`             | `number`                  | Position Y (valeur de la composante) |
| `component`     | `ColorComponent`          | Composante (pour le scaling)         |
| `dimensions`    | `CanvasDimensions`        | Dimensions du canvas                 |
| `index`         | `number`                  | Index du point                       |
| `isConstrained` | `boolean?`                | Si le point a une contrainte APCA    |
| `onPointClick`  | `(index: number) => void` | Callback au clic                     |

---

### `ColorSidebar`

Sidebar affichant la liste des couleurs avec contrôles.

**Fichier :** `components/color-sidebar.tsx`

**Props :**

| Prop        | Type      | Default | Description                |
| ----------- | --------- | ------- | -------------------------- |
| `className` | `string?` | —       | Classes CSS additionnelles |

**Fonctionnalités :**

- Ajout/suppression de couleurs
- Renommage des couleurs
- Promotion/rétrogradation en point de contrôle
- Configuration de la couleur de référence APCA

---

### `ColorItem`

Affiche une couleur dans la sidebar avec ses contrôles.

**Fichier :** `components/color-item.tsx`

**Props :**

| Prop                  | Type                     | Description                          |
| --------------------- | ------------------------ | ------------------------------------ |
| `color`               | `GeneratedColor`         | Couleur à afficher                   |
| `canPromote`          | `boolean`                | Peut être promu en point de contrôle |
| `canDemote`           | `boolean`                | Peut être rétrogradé                 |
| `canDelete`           | `boolean`                | Peut être supprimé                   |
| `onRename`            | `(name: string) => void` | Callback pour renommer               |
| `onPromote`           | `() => void`             | Callback pour promouvoir             |
| `onDemote`            | `() => void`             | Callback pour rétrograder            |
| `onDelete`            | `() => void`             | Callback pour supprimer              |
| `onValuesChange`      | `(l, c, h) => void`      | Callback pour modifier les valeurs   |
| `onSetApcaConstraint` | `(apca: number) => void` | Callback pour définir une contrainte |

---

### `EditableValue`

Champ éditable inline (clic pour éditer).

**Fichier :** `components/editable-value.tsx`

**Props :**

| Prop            | Type                         | Default  | Description                     |
| --------------- | ---------------------------- | -------- | ------------------------------- |
| `value`         | `string`                     | —        | Valeur affichée                 |
| `onValueChange` | `(value: string) => void`    | —        | Callback quand la valeur change |
| `validate`      | `(value: string) => boolean` | —        | Fonction de validation          |
| `placeholder`   | `string?`                    | `""`     | Placeholder quand vide          |
| `className`     | `string?`                    | —        | Classes CSS additionnelles      |
| `disabled`      | `boolean?`                   | `false`  | Désactive l'édition             |
| `inputType`     | `"text" \| "number"`         | `"text"` | Type d'input                    |
| `prefix`        | `string?`                    | —        | Préfixe affiché (ex: "#")       |
| `suffix`        | `string?`                    | —        | Suffixe affiché (ex: "%")       |

**Usage :**

```tsx
<EditableValue
  value={color.name}
  onValueChange={handleRename}
  validate={(v) => v.length > 0}
  className="font-medium"
/>
```

---

### `EditableHex`

Input spécialisé pour l'édition de codes HEX avec auto-submit.

**Fichier :** `components/editable-hex.tsx`

**Props :**

| Prop            | Type                       | Default | Description                     |
| --------------- | -------------------------- | ------- | ------------------------------- |
| `value`         | `string`                   | —       | Code HEX actuel (ex: "#FF6B2C") |
| `onValueChange` | `(hex: string) => void`    | —       | Callback avec le HEX normalisé  |
| `validate`      | `(hex: string) => boolean` | —       | Validation externe optionnelle  |
| `className`     | `string?`                  | —       | Classes CSS additionnelles      |
| `disabled`      | `boolean?`                 | `false` | Désactive l'édition             |

**Comportement :**

- **Au clic** : Input vide avec valeur actuelle en placeholder
- **Saisie** : Filtre automatique des caractères non-HEX
- **Auto-submit** : Validation automatique après 6 caractères HEX
- **Enter/Blur** : Validation manuelle (formats courts acceptés)
- **Escape** : Annulation et retour à la valeur précédente
- **Erreur** : Ignorée silencieusement (pas de message)

**Formats acceptés :**

| Input     | Résultat  |
| --------- | --------- |
| `F`       | `#FFFFFF` |
| `6E`      | `#6E6E6E` |
| `F6C`     | `#FF66CC` |
| `FF6B2C`  | `#FF6B2C` |
| `#ff6b2c` | `#FF6B2C` |

**Usage :**

```tsx
import { EditableHex } from "@/features/bezier-scale/components";
import { validateHexForControlPoint } from "@/features/bezier-scale/utils";

<EditableHex
  value={color.hex}
  onValueChange={(hex) => {
    const result = validateHexForControlPoint(hex);
    if (result) {
      updateColor(result.oklch.l, result.oklch.c, result.oklch.h);
    }
  }}
  validate={(input) => validateHexForControlPoint(input) !== null}
/>;
```

---

## Validation avec Zod

Les inputs utilisateur sont validés avec des schémas Zod.

### Schémas disponibles

```typescript
import {
  HexColorSchema,
  HexInputSchema,
  LightnessSchema,
  ChromaSchema,
  HueSchema,
  OklchColorSchema,
  ApcaValueSchema,
  ColorNameSchema,
} from "@/features/bezier-scale/schemas";
```

### Fonctions de validation

```typescript
import { validateHex, validateApca, validateColorName } from "@/features/bezier-scale/schemas";

const hexResult = validateHex("#FF5733");
if (hexResult.success) {
  console.log(hexResult.data); // "#FF5733" (normalisé)
} else {
  console.error(hexResult.error);
}
```

---

## Utilitaires

### Conversions de couleurs

```typescript
import { oklchToHex, hexToOklch, isInGamut } from "@/features/bezier-scale/utils";

// OKLCH → HEX
const hex = oklchToHex(70, 0.15, 250); // "#5B9BD5"

// HEX → OKLCH
const oklch = hexToOklch("#5B9BD5"); // { l: 70, c: 0.15, h: 250 }

// Vérifier le gamut
const inGamut = isInGamut(90, 0.3, 150); // false (probablement)
```

### Normalisation HEX étendue

```typescript
import {
  normalizeExtendedHex,
  isValidExtendedHexInput,
  isHexWithinOklchLimits,
  validateHexForControlPoint,
} from "@/features/bezier-scale/utils";

// Normaliser les formats courts
normalizeExtendedHex("F"); // "#FFFFFF"
normalizeExtendedHex("6E"); // "#6E6E6E"
normalizeExtendedHex("F6C"); // "#FF66CC"
normalizeExtendedHex("FF6B2C"); // "#FF6B2C"
normalizeExtendedHex("invalid"); // null

// Valider un input
isValidExtendedHexInput("F6C"); // true
isValidExtendedHexInput("XYZ"); // false

// Vérifier les limites OKLCH
isHexWithinOklchLimits("#FF0000"); // true (rouge dans les limites)

// Validation complète pour point de contrôle
const result = validateHexForControlPoint("F6C");
// { hex: "#FF66CC", oklch: { l: 72.35, c: 0.189, h: 0.57 } }
// ou null si invalide
```

### Calculs APCA

```typescript
import { calculateApca, calculateApcaFromOklch } from "@/features/bezier-scale/utils";

// Calcul direct
const contrast = calculateApca("#333333", "#FFFFFF"); // ~90

// Depuis OKLCH
const apca = calculateApcaFromOklch({ l: 30, c: 0.1, h: 250 }, "#FFFFFF");
```

### Contraintes APCA

```typescript
import { findLForApca } from "@/features/bezier-scale/utils";

// Trouver le L pour un APCA cible
const result = findLForApca({
  targetApca: 60,
  c: 0.15,
  h: 250,
  referenceColor: "#FFFFFF",
});

console.log(result.l); // Luminosité calculée
console.log(result.achievedApca); // APCA réellement atteint
```

---

## Tests

Les tests couvrent :

- **Utils** : Calculs mathématiques (Bézier, couleurs, APCA)
- **Store** : Actions et sélecteurs Zustand
- **Hooks** : Comportement des interactions
- **Components** : Rendu et interactions utilisateur

```bash
# Lancer les tests
pnpm test --filter @sqale/web

# Avec couverture
pnpm test:coverage --filter @sqale/web
```

---

## Constantes de configuration

```typescript
import {
  MIN_COLORS,
  MAX_COLORS,
  MAX_CONTROL_POINTS,
  COMPONENT_LIMITS,
  CANVAS_PADDING,
  EDITOR_COLORS,
} from "@/features/bezier-scale/constants";
```

| Constante            | Valeur | Description                       |
| -------------------- | ------ | --------------------------------- |
| `MIN_COLORS`         | 2      | Nombre minimum de couleurs        |
| `MAX_COLORS`         | 30     | Nombre maximum de couleurs        |
| `MAX_CONTROL_POINTS` | 3      | Points de contrôle max par courbe |
| `LIGHTNESS_LIMITS`   | 0-100  | Plage de luminosité               |
| `CHROMA_LIMITS`      | 0-0.4  | Plage de chroma                   |
| `HUE_LIMITS`         | 0-360  | Plage de teinte                   |

---

## Extensibilité

### Ajouter une nouvelle contrainte

1. Définir le type dans `types.ts`
2. Ajouter le schéma Zod dans `schemas/`
3. Implémenter la logique dans `utils/`
4. Ajouter l'action dans le store
5. Créer l'UI dans les composants

### Ajouter un nouveau type de courbe

1. Étendre `ColorComponent` dans `types.ts`
2. Ajouter les limites dans `constants.ts`
3. Mettre à jour `CurveSet` et le store
4. Adapter les composants de rendu
