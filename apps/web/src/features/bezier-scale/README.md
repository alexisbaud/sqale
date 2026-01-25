# Feature: Bezier Scale

Éditeur d'échelles de couleurs basé sur des courbes de Bézier. Permet de générer des palettes de couleurs harmonieuses avec contrôle précis des valeurs OKLCH.

## Documentation complète

- [FEAT-HEX-EDIT.md](../../../../../docs/features/FEAT-HEX-EDIT.md) — Édition des couleurs via code HEX
- [FEAT-APCA-CONSTRAINTS.md](../../../../../docs/features/FEAT-APCA-CONSTRAINTS.md) — Contraintes de contraste APCA

## Structure

```
bezier-scale/
├── components/     # Composants React (éditeur, sidebar, courbes)
├── hooks/          # Hooks personnalisés (drag, resize, etc.)
├── schemas/        # Schémas de validation Zod
├── store/          # Store Zustand (état de l'échelle)
├── utils/          # Utilitaires (calculs Bézier, couleurs, APCA)
├── constants.ts    # Constantes (limites, valeurs par défaut)
├── types.ts        # Types TypeScript
└── index.ts        # Exports publics
```

## Quick Start

```tsx
import { BezierScaleEditor } from "@/features/bezier-scale";

function App() {
  return <BezierScaleEditor />;
}
```

## Store

L'état est géré par Zustand via `useBezierScaleStore`. Principales actions :

- `addColor(afterIndex)` — Ajouter une couleur
- `removeColor(index)` — Supprimer une couleur
- `promoteToControlPoint(index)` — Transformer en point de contrôle
- `setControlPointY(curve, index, value)` — Modifier une courbe

## Points clés

- **Points de contrôle** : Couleurs définies explicitement qui ancrent les courbes de Bézier
- **Points d'échantillon** : Couleurs interpolées automatiquement
- **Contraintes APCA** : Permettent de fixer un contraste cible sur une couleur
- **OKLCH** : Espace colorimétrique utilisé pour les interpolations (L, C, H)
