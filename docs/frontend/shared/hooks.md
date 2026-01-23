# Hooks Partagés

Documentation des hooks React personnalisés du projet Sqale.

## Principes

1. **Type-safety** : Tous les hooks sont entièrement typés avec TypeScript
2. **Composition** : Les hooks sont conçus pour être composables
3. **Performances** : Utilisation appropriée de `useCallback`, `useMemo` et `useRef`
4. **Testabilité** : Les hooks sont testables de manière isolée

---

## Hooks de l'éditeur Bezier Scale

### `useDragPoint`

Hook pour gérer le drag des points de contrôle sur les courbes de Bézier.

**Fichier :** `src/features/bezier-scale/hooks/use-drag-point.ts`

#### Interface

```typescript
interface UseDragPointOptions {
  /** Composante de couleur (L, C ou H) */
  component: ColorComponent;
  /** Dimensions du canvas */
  dimensions: CanvasDimensions;
  /** Référence vers le container SVG pour calculer les coordonnées */
  svgRef?: React.RefObject<SVGSVGElement | null>;
  /** Callback appelé pendant le drag */
  onDrag?: (pointIndex: number, newY: number) => void;
  /** Callback appelé à la fin du drag */
  onDragEnd?: (pointIndex: number) => void;
}

interface UseDragPointReturn {
  /** Démarre le drag d'un point */
  startDrag: (pointIndex: number, event: React.PointerEvent) => void;
  /** État du drag en cours */
  isDragging: boolean;
}
```

#### Usage

```tsx
import { useDragPoint } from "@/features/bezier-scale/hooks";

function BezierCurve({ component, dimensions }) {
  const svgRef = useRef<SVGSVGElement>(null);

  const { startDrag, isDragging } = useDragPoint({
    component,
    dimensions,
    svgRef,
    onDrag: (pointIndex, newY) => {
      console.log(`Point ${pointIndex} moved to Y=${newY}`);
    },
  });

  return (
    <svg ref={svgRef}>
      {controlPoints.map((point, index) => (
        <circle
          key={index}
          onPointerDown={(e) => startDrag(index, e)}
          // ...
        />
      ))}
    </svg>
  );
}
```

#### Comportement

- Capture le pointeur pour permettre le drag hors de l'élément
- Calcule la position Y en coordonnées normalisées
- Clamp automatiquement la valeur dans les limites de la composante
- Met à jour le store Zustand automatiquement

---

### `useDragHandle`

Hook pour gérer le drag des poignées de Bézier avec symétrie automatique.

**Fichier :** `src/features/bezier-scale/hooks/use-drag-handle.ts`

#### Interface

```typescript
interface UseDragHandleOptions {
  /** Composante de couleur */
  component: ColorComponent;
  /** Dimensions du canvas */
  dimensions: CanvasDimensions;
  /** Référence vers le container SVG */
  svgRef?: React.RefObject<SVGSVGElement | null>;
  /** Callback appelé pendant le drag */
  onDrag?: (pointIndex: number, handleType: HandleType, offset: BezierHandle) => void;
  /** Callback appelé à la fin du drag */
  onDragEnd?: (pointIndex: number, handleType: HandleType) => void;
}

interface UseDragHandleReturn {
  /** Démarre le drag d'une poignée */
  startDrag: (pointIndex: number, handleType: HandleType, event: React.PointerEvent) => void;
  /** État du drag en cours */
  isDragging: boolean;
}
```

#### Usage

```tsx
import { useDragHandle } from "@/features/bezier-scale/hooks";

function ControlPointWithHandles({ point, index, component, dimensions }) {
  const svgRef = useRef<SVGSVGElement>(null);

  const { startDrag } = useDragHandle({
    component,
    dimensions,
    svgRef,
  });

  return (
    <>
      {/* Poignée entrante */}
      <circle
        onPointerDown={(e) => startDrag(index, "in", e)}
        // ...
      />
      {/* Poignée sortante */}
      <circle
        onPointerDown={(e) => startDrag(index, "out", e)}
        // ...
      />
    </>
  );
}
```

#### Comportement

- Gère la symétrie des poignées (direction opposée)
- Contraint les poignées pour que la courbe reste dans les limites
- Pousse automatiquement les poignées voisines si nécessaire
- Met à jour le store Zustand automatiquement

---

### `useCanvasInteractions`

Hook de haut niveau qui combine les interactions du canvas (points et poignées).

**Fichier :** `src/features/bezier-scale/hooks/use-canvas-interactions.ts`

#### Interface

```typescript
interface UseCanvasInteractionsOptions {
  /** Composante de couleur */
  component: ColorComponent;
  /** Dimensions du canvas */
  dimensions: CanvasDimensions;
  /** Référence vers le container SVG */
  svgRef: React.RefObject<SVGSVGElement | null>;
}

interface UseCanvasInteractionsReturn {
  /** Handlers pour les points de contrôle */
  handlePointClick: (pointIndex: number) => void;
  handlePointDragStart: (pointIndex: number, event: React.PointerEvent) => void;
  /** Handlers pour les poignées */
  handleHandleDragStart: (
    pointIndex: number,
    handleType: HandleType,
    event: React.PointerEvent
  ) => void;
  /** Handler pour le fond du canvas */
  handleBackgroundClick: () => void;
}
```

#### Usage

```tsx
import { useCanvasInteractions } from "@/features/bezier-scale/hooks";

function BezierCanvas({ component }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState(initialDimensions);

  const { handlePointClick, handlePointDragStart, handleHandleDragStart, handleBackgroundClick } =
    useCanvasInteractions({
      component,
      dimensions,
      svgRef,
    });

  return (
    <svg ref={svgRef} onClick={handleBackgroundClick}>
      {/* Points et poignées utilisent les handlers */}
    </svg>
  );
}
```

---

## Hooks du Store Bezier Scale

### `useGeneratedColors`

Hook mémoïsé pour obtenir les couleurs générées depuis les courbes.

**Fichier :** `src/features/bezier-scale/store/bezier-scale.store.ts`

#### Interface

```typescript
function useGeneratedColors(): GeneratedColor[];
```

#### Usage

```tsx
import { useGeneratedColors } from "@/features/bezier-scale/store/bezier-scale.store";

function ColorPalette() {
  const colors = useGeneratedColors();

  return (
    <div>
      {colors.map((color) => (
        <div key={color.id} style={{ backgroundColor: color.hex }}>
          {color.name}: {color.hex}
        </div>
      ))}
    </div>
  );
}
```

#### Comportement

- Mémoïse le calcul des couleurs pour éviter les re-renders inutiles
- Applique automatiquement les contraintes APCA pour les points contraints
- Retourne les valeurs OKLCH, HEX, et APCA pour chaque couleur

---

### `useCurves`

Sélecteur pour les courbes L, C, H.

```typescript
const useCurves = (): CurveSet => useBezierScaleStore((state) => state.curves);
```

### `useReferenceColor`

Sélecteur pour la couleur de référence APCA.

```typescript
const useReferenceColor = (): string => useBezierScaleStore((state) => state.referenceColor);
```

### `useSelectedPointIndex`

Sélecteur pour l'index du point sélectionné.

```typescript
const useSelectedPointIndex = (): number | null =>
  useBezierScaleStore((state) => state.selectedPointIndex);
```

---

## Bonnes Pratiques

### Utilisation des refs

Toujours passer une ref vers le SVG pour un calcul précis des coordonnées :

```tsx
const svgRef = useRef<SVGSVGElement>(null);
const { startDrag } = useDragPoint({ ..., svgRef });
```

### Gestion des dimensions

Recalculer les dimensions quand le container change de taille :

```tsx
useEffect(() => {
  const observer = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (entry) {
      setDimensions(calculateDimensions(entry.contentRect));
    }
  });

  if (containerRef.current) {
    observer.observe(containerRef.current);
  }

  return () => observer.disconnect();
}, []);
```

### Composition des hooks

Les hooks peuvent être composés pour des comportements plus complexes :

```tsx
function useAdvancedDrag(options) {
  const pointDrag = useDragPoint(options);
  const handleDrag = useDragHandle(options);

  return {
    ...pointDrag,
    ...handleDrag,
  };
}
```

---

## Ajouter un hook

1. Créer le fichier dans `src/features/[feature]/hooks/`
2. Nommer le fichier `use-[nom].ts` (kebab-case)
3. Exporter depuis `src/features/[feature]/hooks/index.ts`
4. Documenter dans ce fichier avec :
   - Interface TypeScript
   - Exemple d'usage
   - Description du comportement
