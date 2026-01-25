# Feature : Contraintes APCA Multi-Colonnes

> **Branche** : `feature/001-apca-clamping`
> **Branche parente** : `feature/001`
> **Priorité** : Haute
> **Complexité** : Élevée
> **Statut** : ✅ Complet (Toutes les phases implémentées)

---

## Implémentation Actuelle

### Changement Fondamental vs Spécification Initiale

| Aspect              | Ancien système (spec initiale) | Nouveau système (implémenté) |
| ------------------- | ------------------------------ | ---------------------------- |
| Variable ajustée    | L (lightness)                  | X (position sur courbe)      |
| X                   | Fixe (uniforme)                | Variable (résolu)            |
| L, C, H             | L ajusté, C/H de la courbe     | Tous de la courbe à X        |
| Référence           | 1 couleur                      | Jusqu'à 2 colonnes           |
| Contraintes/couleur | 1 max                          | 2 max (1 par colonne)        |

### Fichiers Implémentés

| Fichier                                      | Statut | Description                                                                                                  |
| -------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| `types.ts`                                   | ✅     | Types `ApcaColumnId`, `ApcaConstraintColumn`, `ApcaConstraint`, `XConstraintResult`, `ColorConstraintStatus` |
| `constants.ts`                               | ✅     | Constantes pour colonnes APCA                                                                                |
| `utils/apca-x-constraint.ts`                 | ✅     | Algorithme de résolution X (512 échantillons + dichotomie)                                                   |
| `utils/apca-x-constraint.test.ts`            | ✅     | 27 tests unitaires                                                                                           |
| `store/bezier-scale.store.ts`                | ✅     | Actions et état pour colonnes/contraintes                                                                    |
| `components/apca-constraint-cell.tsx`        | ✅     | Cellule avec toggle +/- et input                                                                             |
| `components/apca-constraint-cell.test.tsx`   | ✅     | 16 tests unitaires                                                                                           |
| `components/apca-constraint-column.tsx`      | ✅     | Colonne avec header et liste                                                                                 |
| `components/apca-constraint-column.test.tsx` | ✅     | 9 tests unitaires                                                                                            |
| `components/color-sidebar.tsx`               | ✅     | Intégration des colonnes                                                                                     |
| `index.ts`                                   | ✅     | Exports publics                                                                                              |

### Tests

- **342 tests passent** (tous les tests du package web)
- **51 tests APCA** (24 anciens + 27 nouveaux pour X constraint)
- **47 tests store** (incluant les nouvelles actions)
- **16 tests ApcaConstraintCell** (interactions et validation)
- **9 tests ApcaConstraintColumn** (rendu et callbacks)

---

## Contexte

Dans le Bezier Scale Creator, les points d'échantillonnage sont actuellement positionnés uniformément en X entre les points de contrôle. Cette feature permet de **contraindre certains points d'échantillonnage** par leur contraste APCA par rapport à une ou plusieurs couleurs de référence.

Un point contraint voit son **position X automatiquement ajustée** pour satisfaire un contraste APCA cible (≥ cible, en s'en rapprochant le plus possible). On peut définir **jusqu'à 2 colonnes de contraintes**, chacune avec sa propre couleur de référence, permettant des scénarios complexes (ex: contraste sur fond clair ET fond sombre).

---

## Spécifications Fonctionnelles

### 1. Structure de la Sidebar

#### 1.1 Layout avec Colonnes APCA

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Échelle de couleurs                                                     │
│ 5 couleurs                                                              │
├─────────────────────────────────────────────────────────────────────────┤
│ ┌──────┐                                                               │
│ │      │  001              [pin] [trash]                               │
│ │swatch│  #1A2B3C                                                      │
│ │      │  APCA: 45.2  L: 23.45  C: 0.1234  H: 180                     │
│ └──────┘                                                               │
│ ...                                                                    │
├─────────────────────────────────────────────────────────────────────────┤
│ Couleur de référence APCA                                              │
│ ┌────┐ #FFFFFF                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

**Avec colonnes APCA** :

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Échelle de couleurs  │  APCA 1  │  APCA 2  │                           │
│ 5 couleurs            │ #FFFFFF  │ #F7F7F7  │                           │
├─────────────────────────────────────────────────────────────────────────┤
│ ┌──────┐              │  +/- 45  │  +/- 60  │                           │
│ │      │  001         │          │          │                           │
│ │swatch│  #1A2B3C     │          │          │                           │
│ │      │  APCA: 45.2  │          │          │                           │
│ └──────┘              │          │          │                           │
│ ...                   │  +/- 30  │  +/- 50  │                           │
└─────────────────────────────────────────────────────────────────────────┘
```

#### 1.2 Colonnes APCA

- **Nombre maximum** : 2 colonnes
- **Position** : À droite de la liste des couleurs
- **Largeur** : 120px par colonne
- **Header** : Input HEX pour la couleur de référence (défaut colonne 1 = `#FFFFFF`, colonne 2 = `#F7F7F7`)
- **Cellules** : Une cellule par couleur, contenant :
  - Toggle `+/-` pour choisir le sens du contraste
  - Input numérique pour la valeur cible (0-108)
  - Placeholder : valeur APCA actuelle de la couleur (si cellule vide)

### 2. Types de Points

| Type                                  | Description                                  | Contrainte possible ?             |
| ------------------------------------- | -------------------------------------------- | --------------------------------- |
| **Point de contrôle** (extrémités)    | Points fixes aux extrémités (X=0 et X=1)     | ❌ Non                            |
| **Point de contrôle** (intermédiaire) | Point de contrôle au milieu (X variable)     | ❌ Non                            |
| **Point d'échantillonnage**           | Point normal, X calculé uniformément         | ✅ Oui                            |
| **Point contraint**                   | Point d'échantillonnage avec contrainte APCA | ✅ Oui (peut avoir 2 contraintes) |

### 3. Comportement des Cellules de Contrainte

#### 3.1 État Initial (Cellule Vide)

- **Placeholder** : Affiche la valeur APCA actuelle de la couleur (valeur absolue)
- **Toggle +/-** : Visible mais inactif
- **Comportement** : Le point reste un point d'échantillonnage normal, X calculé uniformément

#### 3.2 Ajout d'une Contrainte

1. **Clic sur la cellule** → Input actif
2. **Toggle +/-** : Choisir le sens du contraste
   - `+` : Contraste positif (texte sombre sur fond clair)
   - `-` : Contraste négatif (texte clair sur fond sombre)
3. **Saisie valeur** : 0-108 (valeur absolue)
4. **Validation** (Enter/Blur) :
   - Vérification de compatibilité avec les autres contraintes de la même couleur
   - Si compatible → Résolution de la contrainte (recherche X optimal)
   - Si incompatible → Affichage en rouge, point non déplacé

#### 3.3 Modification d'une Contrainte

- **Changement de valeur** : Recalcul du X à la validation
- **Changement de toggle** : Recalcul du X à la validation
- **Changement de référence** : Re-résolution automatique de toutes les contraintes de la colonne

#### 3.4 Suppression d'une Contrainte

- **Vider la cellule** → Le point redevient un point d'échantillonnage normal
- **X recalculé** : Répartition uniforme entre les points adjacents

### 4. Algorithme de Résolution des Contraintes

#### 4.1 Échantillonnage Initial

1. **512 points** répartis uniformément sur [0, 1]
2. **6 points supplémentaires** : Les X où se trouvent le minimum et le maximum de chaque courbe (L, C, H)
3. **Calcul APCA** : Pour chaque point, calculer L/C/H depuis les courbes, convertir en couleur, calculer APCA vs référence(s)

#### 4.2 Recherche de la Fourchette

- Si plusieurs endroits sur la courbe ont des valeurs de contraste englobant la cible :
  - Prendre la **fourchette la plus proche de la position initiale** du point
- Si aucune fourchette ne contient la cible :
  - Marquer la contrainte comme impossible (affichage rouge)

#### 4.3 Affinement par Dichotomie

- Entre les 2 points qui entourent la valeur de contraste cible
- Recherche jusqu'à trouver une valeur de contraste ≥ cible (la plus élevée s'il y en a 2)
- **Tolérance** : 0.001 APCA
- **Résultat** : X optimal qui satisfait la contrainte

#### 4.4 Multi-Contraintes (2 Colonnes)

Si une couleur a des contraintes dans les 2 colonnes :

1. **Vérification de compatibilité préalable** :
   - Calculer si les contrastes demandés sont compatibles
   - Exemple : contraste +30 avec #444444 serait impossible avec un second contraste -10 avec #3F3F3F
   - Si incompatible → Marquer les contraintes en rouge, point non déplacé

2. **Résolution simultanée** :
   - Chercher un X qui satisfait **les deux contraintes simultanément** (intersection)
   - Si impossible → Garder le X d'avant l'ajout de la deuxième contrainte, marquer la deuxième en rouge

#### 4.5 Gestion des Croisements

- Si un point contraint croise un point de contrôle ou un autre point contraint :
  - **Swap des index** dans la liste des couleurs
  - Le point de contrôle voit son **X changer selon son nouvel index** (Y inchangé)
  - La position dans la sidebar change également selon le nouvel index

- Si plusieurs points se croisent simultanément :
  - Recalculer tous les X, puis **trier par X croissant** (swap global)

#### 4.6 Points aux Extrémités

- Si un point contraint doit être placé à X=0 ou X=1 (extrémités) :
  - **Décalage** : 0.1X sur la droite si contraste positif, 0.1X sur la gauche si contraste négatif
  - Si le décalage place le point en dehors du contraste souhaité → Annuler et garder le point d'échantillonnage normal

### 5. Répartition des Points d'Échantillonnage

Les points d'échantillonnage normaux se répartissent uniformément entre les points qui les entourent :

- **Avant un point contraint** : Entre le point précédent et le point contraint
- **Après un point contraint** : Entre le point contraint et le point suivant
- **Entre deux points contraints** : Uniformément entre les deux

**Exemple** : Si j'ai un point de contrôle à X=0, un point contraint à X=0.3, et un point de contrôle à X=1 :

- Points indexés avant le contraint → Répartis entre 0 et 0.3
- Points indexés après le contraint → Répartis entre 0.3 et 1

### 6. Affichage et Feedback Visuel

#### 6.1 Points sur le Canvas

| Type                     | Style                                     | Description                  |
| ------------------------ | ----------------------------------------- | ---------------------------- |
| Point d'échantillonnage  | Cercle, stroke 2px noir, fond transparent | Point normal                 |
| Point contraint          | Cercle, fond plein noir                   | Point avec contrainte active |
| Point contraint (erreur) | Cercle, fond rouge                        | Contrainte impossible        |

#### 6.2 Cellules dans la Sidebar

| État                  | Apparence                         | Description                    |
| --------------------- | --------------------------------- | ------------------------------ |
| Vide (normal)         | Placeholder gris avec valeur APCA | Point d'échantillonnage normal |
| Contrainte valide     | Toggle + valeur noire             | Contrainte satisfaite          |
| Contrainte impossible | Toggle + valeur rouge             | Contrainte non satisfaite      |

### 7. Règles Métier

| ID         | Règle                                 | Description                                                                                          |
| ---------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| RG-APCA-01 | Points de contrôle non contraignables | Les extrémités (première et dernière couleur) ne peuvent pas être contraintes                        |
| RG-APCA-02 | Maximum 2 colonnes                    | On ne peut pas ajouter plus de 2 colonnes APCA                                                       |
| RG-APCA-03 | Répartition uniforme                  | Les points d'échantillonnage normaux se répartissent uniformément entre les points qui les entourent |
| RG-APCA-04 | Vérification de compatibilité         | Avant de résoudre, vérifier si les contraintes d'une même couleur sont compatibles                   |
| RG-APCA-05 | Swap automatique                      | Si des points se croisent, swap automatique des index                                                |
| RG-APCA-06 | Recalcul à la validation              | Les contraintes sont résolues uniquement à la validation (Enter/Blur)                                |
| RG-APCA-07 | Recalcul automatique référence        | Changer la référence d'une colonne re-résout toutes les contraintes de cette colonne                 |
| RG-APCA-08 | Suppression = retour normal           | Vider une cellule fait revenir le point à l'état d'échantillonnage normal                            |
| RG-APCA-09 | Échantillonnage à chaque modification | L'échantillonnage initial (512+6 points) est recalculé à chaque modification de courbe               |
| RG-APCA-10 | Valeurs absolues affichées            | Les valeurs APCA sont affichées en valeur absolue, avec toggle +/- séparé                            |

---

## Architecture Technique

### 1. Modèle de Données

#### 1.1 Extension du Store

```typescript
interface ApcaConstraintColumn {
  id: string;
  referenceColor: string; // HEX
  constraints: Map<number, ApcaConstraint>; // colorIndex → constraint
}

interface ApcaConstraint {
  targetApca: number; // 0-108 (valeur absolue)
  sign: "+" | "-"; // Sens du contraste
  columnId: string;
  colorIndex: number;
  isSatisfied: boolean; // true si contrainte satisfaite
  resolvedX?: number; // X calculé pour satisfaire la contrainte
}

interface BezierScaleState {
  // ... état existant
  apcaConstraints: ApcaConstraintColumn[];
  maxApcaColumns: 2;
}
```

#### 1.2 Extension de ColorDefinition

```typescript
interface ColorDefinition {
  id: string;
  name: string;
  pointType: "control" | "sample" | "constrained";
  x: number; // Position X normalisée (0-1)
  constraints?: string[]; // IDs des colonnes qui contraignent ce point
}
```

### 2. Composants à Créer/Modifier

| Composant              | Type    | Description                                      |
| ---------------------- | ------- | ------------------------------------------------ |
| `ApcaConstraintColumn` | Feature | Colonne de contraintes APCA                      |
| `ApcaConstraintCell`   | Feature | Cellule de contrainte (toggle + input)           |
| `ColorSidebar`         | Feature | Modifié pour intégrer les colonnes               |
| `ColorItem`            | Feature | Modifié pour afficher les cellules de contrainte |

### 3. Utilitaires à Créer

| Fichier                         | Fonctions                                                                | Description                |
| ------------------------------- | ------------------------------------------------------------------------ | -------------------------- |
| `utils/apca-constraint.ts`      | `resolveApcaConstraint`, `checkConstraintsCompatibility`, `findOptimalX` | Résolution des contraintes |
| `utils/apca-constraint.test.ts` | Tests unitaires                                                          | Tests de l'algorithme      |

### 4. Bibliothèques

| Bibliothèque | Usage                             |
| ------------ | --------------------------------- |
| `apca-w3`    | Calcul APCA (valeurs signées)     |
| `culori`     | Conversion couleurs (OKLCH ↔ RGB) |
| `bezier-js`  | Évaluation des courbes de Bézier  |

---

## Plan de Développement (10 Phases)

### Phase 1 : Extension du Modèle de Données

**Objectif** : Ajouter les types et structures pour les contraintes APCA.

**Fichiers** :

- `apps/web/src/features/bezier-scale/types.ts` (extension)
- `apps/web/src/features/bezier-scale/store/bezier-scale.store.ts` (extension)

**À créer** :

- Types `ApcaConstraintColumn`, `ApcaConstraint`
- Extension de `BezierScaleState` avec `apcaConstraints`
- Actions de base : `addApcaColumn`, `removeApcaColumn`, `setConstraintValue`

**Validation** : `pnpm typecheck`

---

### Phase 2 : Utilitaires de Calcul APCA

**Objectif** : Fonctions pour calculer APCA et vérifier la compatibilité.

**Fichiers** :

- `apps/web/src/features/bezier-scale/utils/apca-constraint.ts`
- `apps/web/src/features/bezier-scale/utils/apca-constraint.test.ts`

**À créer** :

```typescript
/**
 * Calcule le contraste APCA entre deux couleurs
 * @returns Valeur signée (-108 à +108)
 */
calculateApca(foreground: string, background: string): number;

/**
 * Vérifie si deux contraintes APCA sont compatibles
 * @returns true si un X peut satisfaire les deux contraintes
 */
checkConstraintsCompatibility(
  constraint1: ApcaConstraint,
  constraint2: ApcaConstraint,
  curves: CurveSet
): boolean;

/**
 * Échantillonne la courbe pour trouver les valeurs APCA
 * @returns Array de { x, apca } pour 512+6 points
 */
sampleCurveForApca(
  curves: CurveSet,
  referenceColor: string,
  sign: '+' | '-'
): Array<{ x: number; apca: number }>;
```

**Tests** : Unit tests pour chaque fonction

**Validation** : `pnpm typecheck && pnpm test`

---

### Phase 3 : Algorithme de Résolution Simple (1 Colonne)

**Objectif** : Implémenter la résolution d'une contrainte unique.

**Fichiers** :

- `apps/web/src/features/bezier-scale/utils/apca-constraint.ts` (extension)

**À créer** :

```typescript
/**
 * Résout une contrainte APCA unique
 * @returns X optimal ou null si impossible
 */
resolveSingleConstraint(
  constraint: ApcaConstraint,
  curves: CurveSet,
  initialX: number
): number | null;
```

**Algorithme** :

1. Échantillonnage initial (512+6 points)
2. Recherche de la fourchette la plus proche
3. Dichotomie pour affiner (tolérance 0.001)

**Tests** : Tests avec différents cas (possible, impossible, aux limites)

**Validation** : `pnpm typecheck && pnpm test`

---

### Phase 4 : Algorithme de Résolution Multi-Contraintes

**Objectif** : Résoudre 2 contraintes simultanées pour une même couleur.

**Fichiers** :

- `apps/web/src/features/bezier-scale/utils/apca-constraint.ts` (extension)

**À créer** :

```typescript
/**
 * Résout plusieurs contraintes pour une même couleur
 * @returns X optimal ou null si impossible
 */
resolveMultipleConstraints(
  constraints: ApcaConstraint[],
  curves: CurveSet,
  initialX: number
): { x: number | null; satisfied: boolean[] };
```

**Algorithme** :

1. Vérification de compatibilité préalable
2. Si compatible → Recherche X qui satisfait toutes les contraintes
3. Si incompatible → Retourner X initial + tableau de satisfaction

**Tests** : Tests avec 2 contraintes compatibles/incompatibles

**Validation** : `pnpm typecheck && pnpm test`

---

### Phase 5 : Gestion des Croisements et Swap

**Objectif** : Détecter et gérer les croisements de points.

**Fichiers** :

- `apps/web/src/features/bezier-scale/store/bezier-scale.store.ts` (extension)

**À créer** :

```typescript
/**
 * Détecte les croisements et swap les index si nécessaire
 */
detectAndSwapCrossedPoints(): void;
```

**Logique** :

- Après résolution d'une contrainte, vérifier si X < X du point précédent
- Si oui → Swap des index dans `colorDefinitions`
- Recalculer les X des points de contrôle selon leur nouvel index

**Tests** : Tests de swap avec différents scénarios

**Validation** : `pnpm typecheck && pnpm test`

---

### Phase 6 : Composant ApcaConstraintCell

**Objectif** : Cellule d'édition d'une contrainte (toggle + input).

**Fichiers** :

- `apps/web/src/features/bezier-scale/components/apca-constraint-cell.tsx`
- `apps/web/src/features/bezier-scale/components/apca-constraint-cell.test.tsx`

**Props** :

```typescript
interface ApcaConstraintCellProps {
  colorIndex: number;
  columnId: string;
  currentApca: number; // Valeur APCA actuelle (pour placeholder)
  constraint?: ApcaConstraint;
  onConstraintChange: (constraint: ApcaConstraint | null) => void;
  disabled?: boolean; // true si point de contrôle
}
```

**Comportement** :

- Toggle +/- pour choisir le sens
- Input numérique (0-108)
- Validation à Enter/Blur
- Affichage rouge si contrainte impossible

**Tests** : Tests de rendu et interactions

**Validation** : `pnpm typecheck && pnpm test`

---

### Phase 7 : Composant ApcaConstraintColumn

**Objectif** : Colonne complète avec header (référence) et cellules.

**Fichiers** :

- `apps/web/src/features/bezier-scale/components/apca-constraint-column.tsx`
- `apps/web/src/features/bezier-scale/components/apca-constraint-column.test.tsx`

**Props** :

```typescript
interface ApcaConstraintColumnProps {
  column: ApcaConstraintColumn;
  colors: GeneratedColor[];
  onReferenceChange: (hex: string) => void;
  onConstraintChange: (colorIndex: number, constraint: ApcaConstraint | null) => void;
  onRemove: () => void;
}
```

**Comportement** :

- Header avec input HEX pour la référence
- Liste de cellules (une par couleur)
- Bouton "Supprimer colonne" si > 1 colonne

**Tests** : Tests de rendu et interactions

**Validation** : `pnpm typecheck && pnpm test`

---

### Phase 8 : Intégration dans ColorSidebar

**Objectif** : Ajouter les colonnes APCA à droite de la liste.

**Fichiers** :

- `apps/web/src/features/bezier-scale/components/color-sidebar.tsx` (modification)

**Modifications** :

- Layout flex avec colonnes APCA à droite
- Bouton "Ajouter colonne APCA" (max 2)
- Intégration des composants `ApcaConstraintColumn`

**Tests** : Tests de rendu et interactions

**Validation** : `pnpm typecheck && pnpm test`

---

### Phase 9 : Actions Store et Recalcul Automatique

**Objectif** : Connecter les actions du store avec la résolution des contraintes.

**Fichiers** :

- `apps/web/src/features/bezier-scale/store/bezier-scale.store.ts` (extension)

**Actions à ajouter** :

```typescript
setApcaConstraint: (columnId: string, colorIndex: number, constraint: ApcaConstraint | null) => void;
setApcaReferenceColor: (columnId: string, hex: string) => void;
addApcaColumn: () => void;
removeApcaColumn: (columnId: string) => void;
```

**Logique** :

- À chaque modification de courbe → Recalculer l'échantillonnage et ré-résoudre les contraintes
- À chaque changement de référence → Ré-résoudre toutes les contraintes de la colonne
- À chaque ajout/modification de contrainte → Résoudre et détecter les croisements

**Tests** : Tests d'intégration du store

**Validation** : `pnpm typecheck && pnpm test`

---

### Phase 10 : Tests d'Intégration et Polish

**Objectif** : Tests E2E et finitions.

**Tests manuels** :

1. Ajouter une colonne APCA
2. Définir une contrainte sur un point d'échantillonnage
3. Vérifier que le X se déplace
4. Ajouter une deuxième colonne avec contrainte sur la même couleur
5. Vérifier la résolution simultanée
6. Tester les cas impossibles (affichage rouge)
7. Tester les croisements (swap automatique)
8. Tester la suppression de contrainte (retour à normal)

**Edge cases** :

- Point contraint aux limites (X=0 ou X=1)
- Point contraint qui croise un point de contrôle
- Deux contraintes incompatibles
- Modification de référence avec contraintes actives

**Cleanup** :

- Supprimer les `console.log`
- Vérifier les lint warnings
- Optimiser les performances (memoization si nécessaire)

---

## Gestion des Erreurs et Edge Cases

| Cas                                   | Comportement                                                        |
| ------------------------------------- | ------------------------------------------------------------------- |
| **Contrainte impossible**             | Affichage rouge dans la cellule, point non déplacé, toast optionnel |
| **Deux contraintes incompatibles**    | Les deux en rouge, point garde son X initial                        |
| **Point contraint aux extrémités**    | Décalage de 0.1X, si impossible → annulation                        |
| **Croisement avec point de contrôle** | Swap automatique, X du contrôle recalculé selon nouvel index        |
| **Modification référence**            | Re-résolution automatique de toutes les contraintes de la colonne   |
| **Suppression colonne**               | Toutes les contraintes supprimées, points redeviennent normaux      |
| **Valeur APCA hors limites**          | Validation inline, pas de mise à jour                               |
| **Input invalide**                    | Ignoré silencieusement, valeur précédente restaurée                 |

---

## Performance

### Optimisations

1. **Cache d'échantillonnage** : Mettre en cache l'échantillonnage initial (512+6 points) et l'invalider uniquement quand les courbes changent
2. **Recalcul incrémental** : Ne ré-résoudre que les contraintes affectées par un changement
3. **Debounce** : Debounce les recalculs lors de drag de points de contrôle (pas besoin de recalculer à chaque frame)

### Limites

- **Maximum 32 couleurs** : Limite déjà définie dans les constantes
- **Maximum 2 colonnes** : Limite fonctionnelle
- **Échantillonnage** : 512+6 points par résolution (acceptable pour temps réel)

---

## Checklist de Validation Finale

- [x] `pnpm typecheck` passe sans erreur
- [x] `pnpm test --filter=web` passe sans erreur (342 tests)
- [x] Swap d'index implémenté (tri par X croissant)
- [x] Redistribution des samples entre points fixes
- [x] Affichage rouge si contrainte impossible (via `ColorConstraintStatus`)
- [x] Tests composants UI (ApcaConstraintCell + ApcaConstraintColumn)
- [ ] Tests manuels validés (tous les scénarios)
- [ ] Performance acceptable (pas de lag lors du drag)
- [ ] Code review des fichiers modifiés
- [x] Documentation à jour

---

## Fichiers Créés/Modifiés

| Fichier                                      | Statut | Type de modification                       |
| -------------------------------------------- | ------ | ------------------------------------------ |
| `types.ts`                                   | ✅     | Extension avec types contraintes APCA      |
| `constants.ts`                               | ✅     | Extension (défauts colonnes APCA)          |
| `store/bezier-scale.store.ts`                | ✅     | Extension avec actions et état contraintes |
| `utils/apca-x-constraint.ts`                 | ✅     | Nouveau fichier (algorithme résolution X)  |
| `utils/apca-x-constraint.test.ts`            | ✅     | Nouveau fichier (27 tests)                 |
| `utils/index.ts`                             | ✅     | Exports des nouvelles fonctions            |
| `components/apca-constraint-cell.tsx`        | ✅     | Nouveau composant                          |
| `components/apca-constraint-cell.test.tsx`   | ✅     | Nouveau fichier (16 tests)                 |
| `components/apca-constraint-column.tsx`      | ✅     | Nouveau composant                          |
| `components/apca-constraint-column.test.tsx` | ✅     | Nouveau fichier (9 tests)                  |
| `components/color-sidebar.tsx`               | ✅     | Modification (intégration colonnes)        |
| `components/index.ts`                        | ✅     | Exports des nouveaux composants            |
| `index.ts`                                   | ✅     | Exports publics                            |

---

## Notes et Décisions

| Date       | Décision                              | Raison                                                                     |
| ---------- | ------------------------------------- | -------------------------------------------------------------------------- |
| 2026-01-23 | Maximum 2 colonnes                    | Simplicité, couvre 99% des cas d'usage (fond clair + fond sombre)          |
| 2026-01-23 | Échantillonnage 512+6 points          | Bon compromis précision/performance                                        |
| 2026-01-23 | Tolérance 0.001 APCA                  | Suffisant pour l'usage, évite les calculs infinis                          |
| 2026-01-23 | Toggle +/- séparé                     | Clarifie l'intention utilisateur (sens du contraste)                       |
| 2026-01-23 | Points de contrôle non contraignables | Cohérence : les extrémités définissent l'échelle                           |
| 2026-01-24 | Swap par tri X croissant              | Réordonner les couleurs après résolution des contraintes                   |
| 2026-01-24 | Redistribution uniforme               | Les samples se redistribuent entre les points fixes (control + contraints) |
| 2026-01-24 | ColorConstraintStatus                 | Type pour tracker la satisfaction de chaque contrainte par colonne         |

---

## Ressources

### Documentation de référence

- [APCA Contrast Algorithm](https://git.apcacontrast.com/)
- [APCA W3 Library](https://github.com/Myndex/apca-w3)
- [culori library](https://culorijs.org/) (conversion couleurs)

### Algorithmes

- **Recherche binaire** : Pour l'affinement par dichotomie
- **Échantillonnage adaptatif** : Pour trouver les fourchettes de contraste
