# Sqale : sélection de couleurs sur une courbe OKLCH

> Document d'intégration, fonctionnel et technique.
> Il décrit comment Sqale produit une échelle de couleurs en échantillonnant trois courbes de Bézier (L, C, H) dans l'espace OKLCH, et ce qu'il faut porter pour reproduire ce comportement dans un autre logiciel.
>
> Source analysée : `apps/web/src/features/bezier-scale/` (React 19 + Zustand + culori + apca-w3).

---

## Sommaire

1. [Principe en bref](#1-principe-en-bref)
2. [Concepts](#2-concepts)
3. [Spécification fonctionnelle](#3-spécification-fonctionnelle)
4. [Spécification technique](#4-spécification-technique)
5. [Contraintes de contraste APCA](#5-contraintes-de-contraste-apca)
6. [Guide d'intégration](#6-guide-dintégration)
7. [Limites connues et points d'attention](#7-limites-connues-et-points-dattention)
8. [Annexes](#8-annexes)

---

## 1. Principe en bref

- Une **échelle** est une suite ordonnée de 2 à 32 couleurs.
- Chaque couleur a une **position `x` ∈ [0, 1]** le long de l'échelle.
- Trois **courbes de Bézier cubiques indépendantes** donnent, pour chaque `x`, une valeur de :
  - **L** (Lightness, 0 → 100),
  - **C** (Chroma, 0 → 0.4),
  - **H** (Hue, 0 → 360°).
- La couleur à la position `x` est donc `oklch(L(x), C(x), H(x))`. Elle est ensuite convertie en HEX sRGB, avec réduction du chroma si elle sort du gamut.
- L'utilisateur façonne les courbes en déplaçant des **points de contrôle** et leurs **poignées**. Les couleurs intermédiaires sont **échantillonnées** automatiquement.
- En option, une couleur peut être **contrainte par un contraste APCA** vis-à-vis d'une ou deux couleurs de référence : Sqale déplace alors son `x` sur la courbe jusqu'à atteindre le contraste demandé.

```mermaid
flowchart LR
    X["Position x ∈ [0,1]"] --> L["Courbe L : L(x)"]
    X --> C["Courbe C : C(x)"]
    X --> H["Courbe H : H(x)"]
    L --> O["OKLCH (L, C, H)"]
    C --> O
    H --> O
    O --> G{"Dans le gamut sRGB ?"}
    G -- oui --> HEX["HEX"]
    G -- non --> CL["clampChroma : C réduit, L et H conservés"] --> HEX
    HEX --> APCA["Contraste APCA vs référence(s)"]
```

---

## 2. Concepts

### 2.1 Espace OKLCH

| Composante | Sens                       | Plage dans Sqale | Précision affichée | Note                                  |
| ---------- | -------------------------- | ---------------- | ------------------ | ------------------------------------- |
| L          | Luminosité perçue          | 0 → 100          | 2 décimales        | culori attend 0 → 1 : diviser par 100 |
| C          | Chroma (saturation perçue) | 0 → 0.4          | 3 décimales        | sRGB dépasse rarement ~0.32           |
| H          | Teinte (angle)             | 0 → 360°         | 2 décimales        | Aucun bouclage 360 → 0 (voir §7)      |

OKLCH a été choisi parce qu'il est perceptuellement uniforme : à L égal, un jaune et un bleu paraissent aussi clairs. Manipuler L, C et H séparément par des courbes produit donc des résultats prévisibles (ADR : `docs/architecture/decisions/002-oklch-color-space.md`).

### 2.2 Le paramètre `x`

`x` est l'**abscisse commune aux trois courbes**. Ce n'est ni une distance perceptuelle ni une longueur d'arc : c'est un paramètre normalisé. La régularité visuelle de l'échelle dépend donc de la forme de la courbe L (et, dans une moindre mesure, de C).

### 2.3 Les trois types de points

| Type                                | Rôle                                                                   | `x`                                         | Peut être contraint (APCA) |
| ----------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------- | -------------------------- |
| **Point de contrôle** (`control`)   | Ancre les trois courbes. Ses valeurs L/C/H sont éditables directement. | `index / (n − 1)` (calculé, non déplaçable) | Non                        |
| **Point d'échantillon** (`sample`)  | Couleur lue sur les courbes                                            | Réparti uniformément entre les points fixes | Oui                        |
| **Point contraint** (`constrained`) | Échantillon dont le `x` est résolu par une contrainte APCA             | Calculé par l'algorithme APCA               | Oui (déjà)                 |

Un point de contrôle existe **simultanément dans les trois courbes**, à la même abscisse : le k-ième point de contrôle de L, de C et de H correspond à la k-ième couleur de type `control`. Seules ses ordonnées diffèrent d'une courbe à l'autre.

---

## 3. Spécification fonctionnelle

### 3.1 Interface

```
┌──────────────────────────────┬──────────────────────────────────────────┐
│ Sidebar (liste des couleurs) │  Canvas « Lightness »  (L de 0 à 100 %)  │
│  ┌────┐ 001          [📌][🗑] │  ■───────╮                               │
│  │    │ #E2F0FF               │           ╰──○──○──○───■                 │
│  └────┘ APCA 7.4 L C H        ├──────────────────────────────────────────┤
│  …                            │  Canvas « Chroma »     (C de 0 à 0.4)    │
│  [+ APCA] colonnes de         ├──────────────────────────────────────────┤
│  contraintes (0 à 2)          │  Canvas « Hue »        (H de 0 à 360°)   │
│  Couleur de référence APCA    │                                          │
└──────────────────────────────┴──────────────────────────────────────────┘
■ point de contrôle (carré blanc, bordure bleue si sélectionné)
○ échantillon (cercle vide)   ● échantillon contraint (cercle plein noir)
```

- Axe horizontal de chaque canvas : `x` de 0 (gauche) à 1 (droite).
- Axe vertical : la valeur de la composante, max en haut, avec une grille à 0, 20, 40, 60, 80 et 100 % de la plage.
- Chaque couleur de la sidebar affiche : un swatch (ou une icône d'alerte si hors gamut), son nom, son HEX, son |APCA| vs la couleur de référence globale, et ses valeurs L, C, H.

### 3.2 Actions utilisateur

| Action                                 | Où                        | Effet                                                                                                                                                                                             |
| -------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cliquer sur un point de contrôle       | Canvas                    | Le sélectionne et affiche ses poignées dans les trois canvas.                                                                                                                                     |
| Glisser un point de contrôle           | Canvas                    | Déplacement **vertical uniquement** (Y = valeur de la composante), borné à la plage. Les poignées du point sont raccourcies automatiquement si la courbe sortait des limites.                     |
| Glisser une poignée (cercle ou ligne)  | Canvas, point sélectionné | Modifie la tangente. Pour un point intermédiaire, la poignée opposée prend la direction opposée en gardant sa longueur. Les poignées voisines sont poussées si nécessaire pour éviter une boucle. |
| Cliquer sur un échantillon             | Canvas                    | Sélection uniquement. Un échantillon ne se déplace pas à la main.                                                                                                                                 |
| Éditer le HEX d'un point de contrôle   | Sidebar                   | Convertit le HEX en OKLCH et règle L, C et H du point dans les trois courbes.                                                                                                                     |
| « Ajouter » entre deux couleurs        | Sidebar (au survol)       | Insère un échantillon. Les positions `x` de toutes les couleurs sont recalculées, y compris celles des points de contrôle intermédiaires.                                                         |
| Supprimer (🗑)                         | Sidebar                   | Retire la couleur. Interdit pour le premier et le dernier point de contrôle, et sous 2 couleurs.                                                                                                  |
| Épingler (📌) / désépingler            | Sidebar                   | Transforme un échantillon en point de contrôle (max 3), ou l'inverse (sauf extrémités).                                                                                                           |
| Renommer                               | Sidebar                   | Nom libre, unique. Un nom vide revient au nom par défaut (`001`, `002`…).                                                                                                                         |
| « + APCA »                             | En-tête sidebar           | Ajoute une colonne de contraintes (max 2) avec une référence par défaut `#FFFFFF`.                                                                                                                |
| Saisir une cible dans une cellule APCA | Colonne APCA              | Contraint la couleur (0 à 108). Le point devient `constrained` et son `x` est recalculé. Une saisie vide supprime la contrainte.                                                                  |
| Basculer `+` / `−`                     | Colonne APCA              | Change le sens du contraste : `+` = couleur plus sombre que la référence (texte foncé sur fond clair), `−` = plus claire.                                                                         |
| Modifier la référence d'une colonne    | En-tête de colonne        | Recalcule toutes les contraintes de la colonne.                                                                                                                                                   |

### 3.3 Édition HEX d'un point de contrôle

- Au clic, le champ s'ouvre vide, avec la valeur actuelle en placeholder.
- Seuls les caractères hexadécimaux sont acceptés. La validation est automatique au 6ᵉ caractère, ou manuelle avec Enter ou à la perte de focus. Escape annule.
- Formats courts acceptés :

  | Saisie   | Résultat  |
  | -------- | --------- |
  | `F`      | `#FFFFFF` |
  | `6E`     | `#6E6E6E` |
  | `F6C`    | `#FF66CC` |
  | `FF6B2C` | `#FF6B2C` |

- La couleur obtenue doit tenir dans L ∈ [0, 100], C ∈ [0, 0.4], H ∈ [0, 360]. Sinon, la saisie est ignorée sans message.
- Les valeurs sont arrondies à 2, 3 et 2 décimales pour L, C et H.
- **Couleurs achromatiques** (C < 0.001) : la teinte n'a pas de sens pour un gris, donc **la teinte actuelle du point est conservée**. Cela évite un saut de la courbe H.

### 3.4 Règles métier

| Règle                                    | Valeur                                                          |
| ---------------------------------------- | --------------------------------------------------------------- |
| Nombre de couleurs                       | 2 à 32                                                          |
| Points de contrôle par courbe            | 2 à 3 (donc 1 ou 2 segments de Bézier)                          |
| Extrémités                               | Première couleur à `x = 0`, dernière à `x = 1`, toujours        |
| Contrainte APCA sur un point de contrôle | Interdite                                                       |
| Colonnes de contraintes                  | 0 à 2, une contrainte par couleur et par colonne                |
| Plage d'une cible APCA                   | 0 à 108 (valeur absolue, le signe vient du toggle)              |
| Tolérance « contrainte satisfaite »      | 0.5 Lc                                                          |
| Courbe                                   | Doit rester monotone en X (pas de boucle) et dans ses limites Y |

### 3.5 Retours visuels

- **Hors gamut** : la couleur reste calculée (HEX à chroma réduit), mais la sidebar affiche une icône d'alerte rouge au lieu du swatch.
- **Contrainte non satisfaite** : la cible s'affiche en rouge gras et l'APCA réellement atteint en rouge.
- **Contrainte satisfaite** : la cible s'affiche, avec l'APCA réel en gris dessous, par exemple `(+60.3)`.
- **Cellule APCA sans contrainte** : affiche l'APCA signé actuel de la couleur vs la référence de la colonne.

---

## 4. Spécification technique

### 4.1 Modèle de données

```ts
interface Point2D {
  x: number;
  y: number;
} // x ∈ [0,1] ; y en unités de la composante

interface ControlPoint {
  type: "control";
  position: Point2D;
  handleIn: { x: number; y: number }; // offset RELATIF à position, x ≤ 0
  handleOut: { x: number; y: number }; // offset RELATIF à position, x ≥ 0
}

interface BezierCurve {
  component: "L" | "C" | "H";
  controlPoints: ControlPoint[];
} // triés par x
interface CurveSet {
  L: BezierCurve;
  C: BezierCurve;
  H: BezierCurve;
}

interface ApcaConstraint {
  columnId: 0 | 1;
  targetApca: number;
  isPositive: boolean;
}
interface ApcaConstraintColumn {
  id: 0 | 1;
  referenceColor: string; /* #RRGGBB */
}

interface ColorDefinition {
  // ce que l'utilisateur a défini
  id: string;
  name: string;
  pointType: "control" | "sample" | "constrained";
  apcaConstraints?: ApcaConstraint[]; // max 2
}

interface BezierScaleState {
  // état complet (store Zustand)
  curves: CurveSet;
  colorDefinitions: ColorDefinition[]; // ordre = ordre de l'échelle
  referenceColor: string; // référence APCA « globale » (affichage)
  apcaConstraintColumns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null];
  selectedPointIndex: number | null;
}

interface GeneratedColor {
  // ce qui est calculé (dérivé, jamais stocké)
  id: string;
  name: string;
  index: number;
  pointType: "control" | "sample" | "constrained";
  x: number;
  oklch: { l: number; c: number; h: number };
  hex: string;
  apca: number; // |APCA| vs referenceColor
  isOutOfGamut: boolean;
  constraintStatuses?: {
    columnId;
    targetApca;
    actualApca;
    isPositive;
    isSatisfied;
    errorMessage?;
  }[];
  allConstraintsSatisfied?: boolean;
  validSegments?: { start: number; end: number }[];
}
```

**Principe clé :** l'état ne contient que les **courbes** et les **définitions** de couleurs. Les couleurs (`GeneratedColor[]`) sont **toujours recalculées** à partir de l'état par une fonction pure (`computeGeneratedColors`), mémoïsée côté React.

### 4.2 Évaluation d'une courbe : `getYAtX(curve, x)`

Une courbe à `k` points de contrôle est une suite de `k − 1` **segments de Bézier cubiques**. Pour le segment entre `A` et `B` :

```
P0 = A.position
C0 = A.position + A.handleOut
C1 = B.position + B.handleIn
P1 = B.position

B(t) = (1−t)³·P0 + 3(1−t)²t·C0 + 3(1−t)t²·C1 + t³·P1        t ∈ [0,1]
```

Une Bézier est paramétrée par `t`, pas par `x`. Pour obtenir `y` à une abscisse donnée :

1. Borner `x` à [0, 1].
2. Trouver le segment `[A, B]` tel que `A.x ≤ x ≤ B.x`.
3. Si `A.x == B.x`, renvoyer `A.y`.
4. **Résoudre `Bx(t) = x`** par Newton-Raphson (20 itérations max, tolérance 1e-4 en `x` local normalisé), en partant de `t = (x − A.x)/(B.x − A.x)`. Repli sur une **bissection** si la dérivée s'annule.
5. Renvoyer `By(t)`.

```
dBx/dt = 3(1−t)²(C0x−P0x) + 6(1−t)t(C1x−C0x) + 3t²(P1x−C1x)
```

> ⚠️ Cette inversion n'est valide que si chaque segment est **monotone croissant en X**. L'éditeur garantit cet invariant (§4.6). Si vous importez des courbes d'ailleurs, vérifiez-le.

Le rendu SVG utilise directement les commandes `C` : `M P0 C C0, C1, P1 …`.

### 4.3 Position `x` des couleurs

**Base uniforme :**

```
x_i = i / (n − 1)        pour i = 0 … n−1
```

**Les points de contrôle suivent cette grille.** Après chaque ajout, suppression, promotion ou réordonnancement, la fonction `syncControlPointPositions` réécrit `position.x` de chaque point de contrôle dans les trois courbes, à partir de l'index de sa couleur.

> Conséquence fonctionnelle : ajouter une couleur avant un point de contrôle intermédiaire **décale ce point en X**, et donc modifie la forme de la courbe.

**Promotion d'un échantillon en point de contrôle :** un point est inséré dans chacune des trois courbes à `x = i/(n−1)`. Sa valeur `y` est celle de la courbe en ce point, avec des poignées horizontales de longueur 0.2 (`handleIn = (−0.2, 0)`, `handleOut = (0.2, 0)`). La courbe garde donc sa valeur en ce point, mais sa tangente devient horizontale.

**Redistribution entre points fixes (quand il y a des contraintes) :** les points de contrôle et les points contraints sont « fixes ». Les échantillons situés entre deux points fixes (selon leur index d'origine) sont répartis uniformément entre les `x` résolus de ces deux points :

```
step = (xEnd − xStart) / (nbSamples + 1)
x_j  = xStart + step · (j + 1)
```

### 4.4 Pipeline de génération : `computeGeneratedColors`

```mermaid
flowchart TD
    A["1 · x de base uniformes : i/(n−1)"] --> B["2 · Résolution APCA des points contraints → x résolu, point fixe"]
    B --> C["3 · Redistribution des échantillons entre points fixes"]
    C --> D["4 · Tri par x croissant (swap éventuel)"]
    D --> E{"Un point de contrôle a changé de rang ?"}
    E -- oui --> F["x des points de contrôle = nouvel index/(n−1), puis re-tri et re-redistribution"]
    E -- non --> G
    F --> G["5 · Pour chaque couleur : L,C,H = courbes(x) → HEX, gamut, APCA, statut des contraintes"]
```

Après le calcul, si l'ordre des couleurs a changé (un point contraint en a dépassé un autre), le composant racine appelle `applyColorOrderSwap(ids)`. Le store est alors réordonné, les noms par défaut renumérotés et les `x` des points de contrôle resynchronisés.

### 4.5 Conversion de couleur

```ts
// OKLCH (L 0-100) → HEX, avec gamut mapping
const color = { mode: "oklch", l: L / 100, c: C, h: H };
const hex = formatHex(clampChroma(color, "oklch")); // culori

// Détection hors gamut (pour l'alerte UI)
const isOutOfGamut = !displayable(color); // culori

// HEX → OKLCH
const o = oklch(parse(hex)); // { l: 0-1, c, h? }
const result = { l: o.l * 100, c: o.c ?? 0, h: o.h ?? 0 };
```

- `clampChroma(…, "oklch")` **réduit uniquement le chroma** (par recherche dichotomique) jusqu'à ce que la couleur soit affichable en sRGB. L et H sont conservés.
- Le HEX produit et l'APCA calculé portent sur la couleur **après** réduction du chroma. Les valeurs OKLCH affichées sont celles **d'avant** (celles des courbes).

### 4.6 Invariants d'édition des courbes

Ces règles garantissent que `getYAtX` reste bien défini et que les valeurs restent valides.

**Validité d'une courbe** (`isCurveWithinLimits`) :

1. Chaque segment est **monotone en X** : `C0x ≥ P0x`, `C1x ≤ P1x`, et `dBx/dt ≥ −1e-4` sur 21 échantillons de `t`.
2. La courbe reste dans `x ∈ [0, 1]` (31 échantillons par segment).
3. La courbe reste dans les limites Y de la composante (51 échantillons en `x`).

**Déplacement d'un point de contrôle** (`setControlPointY` puis `adjustHandlesForPointMove`) :

- `y` est borné à la plage de la composante.
- Si la courbe devient invalide, chaque poignée (`in`, puis `out`) est **raccourcie indépendamment** par un facteur trouvé par dichotomie (15 itérations), en gardant sa direction. Si même des poignées nulles ne suffisent pas, rien n'est modifié.

**Déplacement d'une poignée** (`useDragHandle`) :

1. Nouvel offset = offset initial + delta du curseur, en unités courbe (`x` normalisé, `y` en unités de la composante).
2. Contrainte de sens : `handleIn.x ≤ 0`, `handleOut.x ≥ 0`. Le X est bloqué à 0, mais le Y continue de suivre le curseur.
3. **Push de monotonie** (`calculateHandlePushForMonotonicity`) : si le segment adjacent devient non monotone, la poignée du point voisin est raccourcie en X par dichotomie (20 itérations). Pas de push si les deux points ont le même X.
4. **Bornage** (`constrainHandleToLimits`) : si la courbe sort des limites, la longueur de la poignée est réduite par dichotomie (15 itérations). Si aucune longueur n'est valide, la poignée précédente est conservée.
5. **Symétrie de direction** (`setHandle`) : pour un point intermédiaire, la poignée opposée prend la **direction opposée** mais garde **sa propre longueur**. Le calcul se fait dans un espace normalisé où `y` est divisé par l'étendue de la composante (100, 0.4 ou 360). Ainsi la symétrie est **visuelle** et non numérique, ce qui est indispensable puisque X ∈ [0, 1] et Y ∈ [0, 360].

```
dir      = normalize(offset.x, offset.y / yRange)
lenOther = |(other.x, other.y / yRange)|
other    = (−dir.x · lenOther, −dir.y · lenOther · yRange)
```

Les poignées `in` du premier point et `out` du dernier point ne sont ni affichées ni utilisées.

### 4.7 Mapping écran ↔ courbe

```
plotArea = canvas moins un padding (haut 20, droite 20, bas 20, gauche 50 px)
scaleX(x)   = plot.x + x · plot.width
scaleY(v)   = plot.y + plot.height · (1 − (v − min)/(max − min))     // Y inversé
unscaleX(px)= (px − plot.x) / plot.width
unscaleY(py)= min + (1 − (py − plot.y)/plot.height) · (max − min)
```

Les interactions utilisent Pointer Events avec `setPointerCapture` et des listeners `pointermove` et `pointerup` sur `document`. Les lignes de poignée ont une zone de clic invisible de 12 px.

---

## 5. Contraintes de contraste APCA

### 5.1 Calcul

```ts
import { calcAPCA } from "apca-w3";
const lc = Number(calcAPCA(colorHex, referenceHex)); // couleur = « texte », référence = « fond »
```

- Résultat **signé** (Lc) : **positif** si la couleur est plus sombre que la référence (texte foncé sur fond clair), **négatif** dans le cas inverse.
- Dans la sidebar, l'APCA de chaque couleur est affiché en **valeur absolue** par rapport à la référence globale (`referenceColor`, `#FFFFFF` par défaut).

### 5.2 Idée centrale : on déplace `x`, pas `L`

Une couleur contrainte **reste sur les courbes**. Sqale cherche la position `x` où la couleur « naturelle » `(L(x), C(x), H(x))` satisfait le contraste. L, C et H restent donc cohérents avec le reste de l'échelle.

La contrainte est une **inégalité** :

```
isPositive : APCA(x) ≥  target
sinon      : APCA(x) ≤ −target
```

Parmi les zones qui la satisfont, Sqale se place au **bord**, c'est-à-dire là où le contraste vaut exactement la cible. C'est la couleur la moins contrastée qui respecte encore le seuil.

### 5.3 Segments valides : `findValidSegments`

1. Échantillonner `x = i/512` pour `i = 0 … 512` (513 évaluations : courbes → HEX → APCA).
2. Regrouper les échantillons consécutifs qui satisfont la contrainte en segments `[start, end]`.
3. Affiner chaque borne intérieure (`≠ 0` et `≠ 1`) par **dichotomie** dans un rayon de ±0.01 autour de la borne approchée (20 itérations max, arrêt à 1e-4).
4. Écarter les segments dégénérés (`start ≥ end`).

### 5.4 Choix de la position

```mermaid
flowchart TD
    S{"Nombre de contraintes actives"} -- 0 --> Z["x = x de base"]
    S -- 1 --> O1["Segments valides de la contrainte"]
    O1 --> O1a{"Aucun segment ?"}
    O1a -- oui --> E1["Erreur « hors plage [min, max] », x = x de base"]
    O1a -- non --> O1b["Segment dont le centre est le plus proche du x de base, puis sa borne la plus proche du x de base"]
    S -- 2 --> T["Intersection des segments des deux colonnes"]
    T --> Ta{"Intersection vide ?"}
    Ta -- oui --> E2["Erreur « contraintes incompatibles », x = x de base"]
    Ta -- non --> Tb{"Même signe ?"}
    Tb -- "oui (cas A)" --> A["Bornes des segments où l'APCA de la contrainte la plus exigeante = sa cible (± 0.5). Si plusieurs : la plus proche du x de base. Si aucune : erreur, meilleur candidat retenu."]
    Tb -- "non (cas B)" --> B["Centre du segment le plus proche du x de base"]
```

- **Le `x` de base** sert de départage : c'est la position uniforme de la couleur, `i/(n−1)`. Il oriente la recherche vers la zone de la courbe où la couleur se trouvait.
- **Cas A, même signe** (ex. ≥ 45 sur blanc et ≥ 60 sur gris clair) : la contrainte la plus exigeante (cible la plus haute) détermine la position. Sqale se place à la borne où elle est tout juste atteinte.
- **Cas B, signes opposés** (ex. ≥ 45 sur blanc **et** ≤ −30 sur noir) : la zone valide est une « fenêtre » entre deux seuils, et Sqale se place au centre.
- **Statut final** : pour chaque contrainte, l'APCA réel au `x` retenu est comparé à la cible, avec une tolérance de 0.5 : `actual ≥ target − 0.5` (positif) ou `actual ≤ −target + 0.5` (négatif).

### 5.5 Coût

Une contrainte coûte environ 513 évaluations, plus environ 40 par borne affinée. Une évaluation comprend 3 inversions de Bézier, une conversion culori avec clampChroma et un calcul APCA. Tout est recalculé **à chaque modification des courbes**, y compris à chaque `pointermove` pendant un drag, et pour chaque couleur contrainte. C'est acceptable pour 32 couleurs dans un navigateur, mais à optimiser pour une intégration (§6.4).

### 5.6 Ancien système (déconseillé)

Le code contient encore un mécanisme antérieur : `ColorDefinition.targetApca` et `findLForApca`. Il **ajustait L** par dichotomie à C et H fixés pour atteindre un APCA cible. Il reste dans le store (`setApcaConstraint`), mais **n'est branché à aucune interface**. À ne pas porter : il fait sortir la couleur de la courbe L.

---

## 6. Guide d'intégration

### 6.1 Ce qu'il faut porter

| Niveau                | Contenu                                                                     | Fichiers source                                                                                      |
| --------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Minimal** (lecture) | Modèle de courbes, `getYAtX`, conversion OKLCH → HEX, échelle uniforme      | `utils/bezier.ts` (début), `utils/color.ts`, `constants.ts`                                          |
| **Éditeur**           | Invariants de courbe, push et bornage des poignées, symétrie, mapping écran | `utils/bezier.ts`, `store/…store.ts`, `hooks/use-drag-*.ts`                                          |
| **Accessibilité**     | Contraintes APCA par `x`, redistribution, swap                              | `utils/apca-x-constraint.ts`, `computeGeneratedColors`                                               |
| **Confort**           | Saisie HEX étendue, préservation de la teinte des gris                      | `utils/color.ts` (`normalizeExtendedHex`, `validateHexForControlPoint`), `components/color-item.tsx` |

Dépendances JS : `culori@^4` (conversions, `clampChroma`, `displayable`) et `apca-w3@^0.1.9`. Dans un autre langage, les formules d'OKLab (Björn Ottosson) et d'APCA (dépôt `apca-w3`) sont publiques et courtes.

### 6.2 Implémentation de référence (TypeScript, sans framework)

Ce noyau reproduit le calcul des couleurs et la résolution d'une contrainte APCA unique. Il a été exécuté sur les courbes par défaut et donne les mêmes résultats que Sqale (voir §6.3).

```ts
import { formatHex, displayable, clampChroma } from "culori";
import { calcAPCA } from "apca-w3";

// ---------------------------------------------------------------- Types
export interface Point2D {
  x: number;
  y: number;
}
export interface ControlPoint {
  position: Point2D;
  handleIn: Point2D;
  handleOut: Point2D;
}
export interface BezierCurve {
  controlPoints: ControlPoint[];
} // triés par x, 2..3 points
export interface CurveSet {
  L: BezierCurve;
  C: BezierCurve;
  H: BezierCurve;
}
export interface Oklch {
  l: number;
  c: number;
  h: number;
} // l 0-100, c 0-0.4, h 0-360

// ---------------------------------------------------------------- Bézier
function cubic(t: number, p0: number, c0: number, c1: number, p1: number): number {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * c0 + 3 * mt * t * t * c1 + t * t * t * p1;
}
function cubicDerivative(t: number, p0: number, c0: number, c1: number, p1: number): number {
  const mt = 1 - t;
  return 3 * mt * mt * (c0 - p0) + 6 * mt * t * (c1 - c0) + 3 * t * t * (p1 - c1);
}

/** Trouve t tel que Bx(t) = x (Newton-Raphson puis bissection). Segment monotone en X requis. */
function solveTForX(x: number, p0: number, c0: number, c1: number, p1: number): number {
  const EPS = 1e-4;
  let t = (x - p0) / (p1 - p0);
  for (let i = 0; i < 20; i++) {
    const err = cubic(t, p0, c0, c1, p1) - x;
    if (Math.abs(err) < EPS * (p1 - p0)) return t;
    const d = cubicDerivative(t, p0, c0, c1, p1);
    if (Math.abs(d) < 1e-4) break;
    t = Math.min(1, Math.max(0, t - err / d));
  }
  let lo = 0,
    hi = 1;
  while (hi - lo > EPS) {
    const mid = (lo + hi) / 2;
    if (cubic(mid, p0, c0, c1, p1) < x) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Valeur de la composante à la position x ∈ [0,1]. */
export function getYAtX(curve: BezierCurve, x: number): number {
  const cps = curve.controlPoints;
  const cx = Math.min(1, Math.max(0, x));
  let i = 0;
  while (i < cps.length - 2 && cx > cps[i + 1]!.position.x) i++;
  const a = cps[i]!,
    b = cps[i + 1]!;
  if (b.position.x === a.position.x) return a.position.y;
  const p0 = a.position,
    p1 = b.position;
  const c0 = { x: p0.x + a.handleOut.x, y: p0.y + a.handleOut.y };
  const c1 = { x: p1.x + b.handleIn.x, y: p1.y + b.handleIn.y };
  const t = solveTForX(cx, p0.x, c0.x, c1.x, p1.x);
  return cubic(t, p0.y, c0.y, c1.y, p1.y);
}

export function getOklchAtX(curves: CurveSet, x: number): Oklch {
  return { l: getYAtX(curves.L, x), c: getYAtX(curves.C, x), h: getYAtX(curves.H, x) };
}

// ---------------------------------------------------------------- Couleur
export function oklchToHex({ l, c, h }: Oklch): string {
  return formatHex(clampChroma({ mode: "oklch", l: l / 100, c, h }, "oklch")) ?? "#000000";
}
export function isInGamut({ l, c, h }: Oklch): boolean {
  return displayable({ mode: "oklch", l: l / 100, c, h });
}
/** APCA signé : > 0 = couleur plus sombre que la référence. */
export function apca(colorHex: string, referenceHex: string): number {
  return Number(calcAPCA(colorHex, referenceHex));
}

// ---------------------------------------------------------------- Échelle
export interface ScaleColor {
  x: number;
  oklch: Oklch;
  hex: string;
  isOutOfGamut: boolean;
}

export function colorAtX(curves: CurveSet, x: number): ScaleColor {
  const o = getOklchAtX(curves, x);
  return { x, oklch: o, hex: oklchToHex(o), isOutOfGamut: !isInGamut(o) };
}
/** Échelle de n couleurs réparties uniformément en X. */
export function generateScale(curves: CurveSet, n: number): ScaleColor[] {
  return Array.from({ length: n }, (_, i) => colorAtX(curves, n === 1 ? 0 : i / (n - 1)));
}

// ---------------------------------------------------------------- Contrainte APCA
export interface Segment {
  start: number;
  end: number;
}

export function findValidSegments(
  curves: CurveSet,
  referenceHex: string,
  target: number,
  positive: boolean,
  samples = 512
): Segment[] {
  const ok = (x: number) => {
    const v = apca(colorAtX(curves, x).hex, referenceHex);
    return positive ? v >= target : v <= -target;
  };
  const raw: Segment[] = [];
  let start: number | null = null;
  for (let i = 0; i <= samples; i++) {
    const x = i / samples;
    if (ok(x)) {
      if (start === null) start = x;
    } else if (start !== null) {
      raw.push({ start, end: (i - 1) / samples });
      start = null;
    }
  }
  if (start !== null) raw.push({ start, end: 1 });

  const refine = (approx: number, side: "left" | "right") => {
    let lo = Math.max(0, approx - 0.01),
      hi = Math.min(1, approx + 0.01);
    for (let i = 0; i < 20 && hi - lo >= 1e-4; i++) {
      const mid = (lo + hi) / 2;
      const sat = ok(mid);
      if (side === "left") {
        if (sat) hi = mid;
        else lo = mid;
      } else {
        if (sat) lo = mid;
        else hi = mid;
      }
    }
    return side === "left" ? hi : lo;
  };
  return raw
    .map((s) => ({
      start: s.start > 0 ? refine(s.start, "left") : 0,
      end: s.end < 1 ? refine(s.end, "right") : 1,
    }))
    .filter((s) => s.start < s.end);
}

/** Contrainte unique : borne la plus proche de initialX, dans le segment dont le centre est le plus proche. */
export function resolveSingleConstraint(
  curves: CurveSet,
  referenceHex: string,
  target: number,
  positive: boolean,
  initialX: number
): { x: number; satisfied: boolean; segments: Segment[] } {
  const segments = findValidSegments(curves, referenceHex, target, positive);
  if (segments.length === 0) return { x: initialX, satisfied: false, segments };
  const center = (s: Segment) => (s.start + s.end) / 2;
  const seg = segments.reduce((best, s) =>
    Math.abs(center(s) - initialX) < Math.abs(center(best) - initialX) ? s : best
  );
  const x = Math.abs(seg.start - initialX) <= Math.abs(seg.end - initialX) ? seg.start : seg.end;
  return { x, satisfied: true, segments };
}
```

Pour les cas à deux contraintes, voir `positionForSameSignConstraints` et `positionForOppositeSignConstraints` dans `utils/apca-x-constraint.ts`. Ces fonctions s'appuient sur `intersectSegments`, qui fait l'intersection deux à deux des segments puis fusionne les chevauchements.

### 6.3 Jeu de test de référence

Courbes par défaut de Sqale (`DEFAULT_CURVES`) : L de 95 à 15, C de 0.05 à 0.15, H constant à 250. Toutes les poignées sont horizontales, de longueur 0.2.

| x    | HEX       | L     | C     | H   | Hors gamut | APCA vs `#FFFFFF` |
| ---- | --------- | ----- | ----- | --- | ---------- | ----------------- |
| 0.00 | `#e2f0ff` | 95.00 | 0.050 | 250 | oui        | 7.4               |
| 0.25 | `#9abfe7` | 79.21 | 0.070 | 250 | non        | 36.5              |
| 0.50 | `#4075aa` | 55.00 | 0.100 | 250 | non        | 73.3              |
| 0.75 | `#003159` | 30.79 | 0.130 | 250 | oui        | 99.2              |
| 1.00 | `#000c1c` | 15.00 | 0.150 | 250 | oui        | 105.7             |

Contrainte `+60` vs `#FFFFFF` depuis `x = 0.5` : segment valide `[0.4053, 1]`, `x = 0.4053`, `#6391c1`, APCA 60.35.

Courbe L à 3 points `(0, 95)`, `(0.5, 60)`, `(1, 15)` avec poignées horizontales ±0.2 : `L(0, 0.25, 0.5, 0.75, 1) = 95, 77.5, 60, 37.5, 15`.

### 6.4 Recommandations pour l'intégration

1. **Séparer le calcul de l'UI.** Le noyau ci-dessus est pur et ne dépend que des courbes. Gardez l'état sous la forme « courbes + définitions » et dérivez les couleurs. Ne stockez jamais les couleurs calculées comme source de vérité.
2. **Mettre en cache l'échantillonnage APCA.** Les 513 échantillons dépendent seulement des courbes et de la couleur de référence. Calculez-les une fois par couple (courbes, référence) au lieu d'une fois par couleur contrainte. Pendant un drag, limitez le recalcul à un par frame (`requestAnimationFrame`).
3. **Conserver l'invariant de monotonie en X** dès qu'un utilisateur ou un import peut modifier les poignées. Sinon `getYAtX` renvoie des valeurs incohérentes.
4. **Préserver la teinte des gris** lors de toute conversion HEX → OKLCH (C < 0.001 ⇒ garder H actuel).
5. **Prévoir un format d'échange.** Sqale n'a **ni export ni persistance** : l'état vit en mémoire et se réinitialise au rechargement. Un JSON qui reprend directement `BezierScaleState` suffit, par exemple :

   ```json
   {
     "version": 1,
     "curves": {
       "L": {
         "controlPoints": [
           {
             "position": { "x": 0, "y": 95 },
             "handleIn": { "x": 0, "y": 0 },
             "handleOut": { "x": 0.2, "y": 0 }
           },
           {
             "position": { "x": 1, "y": 15 },
             "handleIn": { "x": -0.2, "y": 0 },
             "handleOut": { "x": 0, "y": 0 }
           }
         ]
       },
       "C": { "controlPoints": ["…"] },
       "H": { "controlPoints": ["…"] }
     },
     "colors": [
       { "id": "color-001", "name": "001", "pointType": "control" },
       {
         "id": "color-002",
         "name": "002",
         "pointType": "constrained",
         "apcaConstraints": [{ "columnId": 0, "targetApca": 60, "isPositive": true }]
       }
     ],
     "apcaColumns": [{ "id": 0, "referenceColor": "#FFFFFF" }, null]
   }
   ```

   Ce format est une **proposition** : il n'existe pas dans Sqale aujourd'hui.

---

## 7. Limites connues et points d'attention

| Sujet                                | Comportement actuel                                                                                                             | Impact / piste                                                                                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Teinte sans bouclage**             | H est une courbe linéaire bornée à [0, 360]. Aller de 350° à 10° fait passer par toutes les teintes (~340°).                    | Pour des dégradés de rouges, dérouler H (autoriser > 360 ou < 0, puis appliquer `mod 360` à la conversion). `interpolateOklch` gère le plus court chemin, mais n'est pas utilisé. |
| **Espacement en X, pas perceptuel**  | Les échantillons sont uniformes en `x`, pas en ΔE.                                                                              | La régularité dépend de la forme de la courbe L. Un mode « répartition à ΔE constant » serait une évolution.                                                                      |
| **X des points de contrôle imposé**  | Un point de contrôle est à `index/(n−1)` et ne se déplace pas horizontalement. Ajouter une couleur le décale.                   | Si l'autre logiciel veut des points de contrôle libres en X, il faut découpler l'index de couleur et l'abscisse.                                                                  |
| **Gamut**                            | Chroma jusqu'à 0.4, puis réduction vers sRGB. Les courbes par défaut produisent déjà 3 couleurs hors gamut sur 5.               | Prévoir un mode Display P3 (`clampChroma(color, "oklch", "p3")` et `inGamut("p3")` de culori) si la cible le permet.                                                              |
| **Valeurs affichées vs HEX**         | L/C/H affichés = valeurs des courbes. HEX et APCA = couleur à chroma réduit.                                                    | Pour un export OKLCH, décider si l'on exporte la valeur voulue ou la valeur affichable.                                                                                           |
| **Deux références APCA**             | Une référence globale (affichage seul) et une référence par colonne (contraintes). Les deux valent `#FFFFFF` par défaut.        | Source de confusion : n'en garder qu'une notion côté intégration.                                                                                                                 |
| **Nouvelle contrainte toujours `+`** | Le toggle `+/−` n'agit qu'une fois la contrainte créée.                                                                         | Ajouter un choix de signe à la création si besoin.                                                                                                                                |
| **Renommage**                        | À l'ajout ou au swap, les noms numériques sont renumérotés. Les points de contrôle sont renommés même avec un nom personnalisé. | Quirk du code (`addColor`, `applyColorOrderSwap`).                                                                                                                                |
| **Coût du recalcul APCA**            | Recalcul complet à chaque mouvement.                                                                                            | Voir §6.4, point 2.                                                                                                                                                               |
| **Ancien système `targetApca`**      | Présent dans le store, non branché.                                                                                             | Ne pas porter.                                                                                                                                                                    |

---

## 8. Annexes

### 8.1 Constantes

| Constante                     | Valeur                                     |
| ----------------------------- | ------------------------------------------ |
| `MIN_COLORS` / `MAX_COLORS`   | 2 / 32                                     |
| `MIN_CONTROL_POINTS` / `MAX_` | 2 / 3                                      |
| `LIGHTNESS_LIMITS`            | 0 → 100, précision 2                       |
| `CHROMA_LIMITS`               | 0 → 0.4, précision 3                       |
| `HUE_LIMITS`                  | 0 → 360, précision 2                       |
| `APCA_RANGE`                  | 0 → 108                                    |
| `APCA_X_RESOLUTION_SAMPLES`   | 512                                        |
| `APCA_CONSTRAINT_TOLERANCE`   | 0.5                                        |
| `DEFAULT_HANDLE_LENGTH`       | 0.2 (unités de `x`)                        |
| `DEFAULT_REFERENCE_COLOR`     | `#FFFFFF`                                  |
| `CANVAS_PADDING`              | haut 20, droite 20, bas 20, gauche 50 (px) |
| `CANVAS_MIN_HEIGHT`           | 320 px                                     |

### 8.2 État par défaut

- **Courbes** : L de 95 à 15, C de 0.05 à 0.15, H constant à 250 (bleu). Deux points de contrôle par courbe, poignées horizontales de 0.2.
- **Couleurs** : 5 couleurs, `001` (contrôle), `002` à `004` (échantillons), `005` (contrôle).
- **Colonnes APCA** : aucune.

### 8.3 Carte des fichiers source

| Fichier (`apps/web/src/features/bezier-scale/…`)                     | Rôle                                                                                        |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `types.ts`                                                           | Tous les types du domaine                                                                   |
| `constants.ts`                                                       | Limites, valeurs par défaut, styles                                                         |
| `utils/bezier.ts`                                                    | Évaluation, inversion t(x), path SVG, invariants, push et bornage des poignées, positions X |
| `utils/color.ts`                                                     | OKLCH ↔ HEX, gamut, APCA, normalisation HEX étendue                                         |
| `utils/apca-x-constraint.ts`                                         | Résolution des contraintes APCA par position X (segments, cas A/B)                          |
| `utils/apca-constraint.ts`                                           | Ancien système (ajuste L), non utilisé par l'UI                                             |
| `store/bezier-scale.store.ts`                                        | État Zustand, actions, `computeGeneratedColors`                                             |
| `hooks/use-drag-point.ts`, `use-drag-handle.ts`                      | Interactions pointer sur points et poignées                                                 |
| `components/bezier-canvas.tsx`                                       | Canvas SVG, grille, `createScalers`                                                         |
| `components/color-sidebar.tsx`, `color-item.tsx`, `editable-hex.tsx` | Sidebar, édition HEX                                                                        |
| `components/apca-constraint-column.tsx`, `apca-constraint-cell.tsx`  | Colonnes et cellules de contraintes                                                         |

### 8.4 Références

- [OKLab / OKLCH, Björn Ottosson](https://bottosson.github.io/posts/oklab/)
- [culori, documentation API](https://culorijs.org/api/)
- [APCA (Accessible Perceptual Contrast Algorithm)](https://github.com/Myndex/apca-w3)
- [A Primer on Bézier Curves](https://pomax.github.io/bezierinfo/)
