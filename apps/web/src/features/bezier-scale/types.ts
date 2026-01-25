/**
 * Types pour le Bezier Scale Editor
 * Gestion des courbes de Bézier et des couleurs OKLCH
 */

// =============================================================================
// Types géométriques de base
// =============================================================================

/** Point 2D avec coordonnées normalisées */
export interface Point2D {
  /** Position X normalisée (0-1) */
  x: number;
  /** Position Y (valeur dans les limites du canvas) */
  y: number;
}

/** Offset d'une poignée de Bézier par rapport à son point de contrôle */
export interface BezierHandle {
  /** Offset X relatif au point de contrôle */
  x: number;
  /** Offset Y relatif au point de contrôle */
  y: number;
}

// =============================================================================
// Types de points sur la courbe
// =============================================================================

/** Point de contrôle avec poignées de Bézier */
export interface ControlPoint {
  type: "control";
  /** Position du point de contrôle */
  position: Point2D;
  /** Poignée entrante (gauche) */
  handleIn: BezierHandle;
  /** Poignée sortante (droite) - symétrique de handleIn */
  handleOut: BezierHandle;
}

/** Point d'échantillonnage simple (position calculée sur la courbe) */
export interface SamplePoint {
  type: "sample";
  /** Position X normalisée (0-1), Y calculé depuis la courbe */
  x: number;
}

/** Point d'échantillonnage contraint par une valeur APCA cible */
export interface ConstrainedPoint {
  type: "constrained";
  /** Contraste APCA cible (0-108) */
  targetApca: number;
  /** Position X calculée pour satisfaire la contrainte */
  x: number;
}

/** Union des types de points possibles */
export type CurvePoint = ControlPoint | SamplePoint | ConstrainedPoint;

// =============================================================================
// Types de courbes
// =============================================================================

/** Composante de couleur OKLCH */
export type ColorComponent = "L" | "C" | "H";

/** Courbe de Bézier pour une composante de couleur */
export interface BezierCurve {
  /** Composante de couleur (L, C ou H) */
  component: ColorComponent;
  /** Points de contrôle de la courbe (2 ou 3) */
  controlPoints: ControlPoint[];
}

/** Ensemble des 3 courbes pour L, C, H */
export interface CurveSet {
  L: BezierCurve;
  C: BezierCurve;
  H: BezierCurve;
}

// =============================================================================
// Types de couleurs
// =============================================================================

/** Valeurs OKLCH d'une couleur */
export interface OklchColor {
  /** Luminosité (0-100) */
  l: number;
  /** Chroma (0-0.4) */
  c: number;
  /** Teinte (0-360) */
  h: number;
}

/** Résultat d'une contrainte APCA pour une couleur */
export interface ColorConstraintStatus {
  /** ID de la colonne */
  columnId: ApcaColumnId;
  /** Valeur APCA cible */
  targetApca: number;
  /** Valeur APCA réellement atteinte */
  actualApca: number;
  /** Direction du contraste */
  isPositive: boolean;
  /** Indique si la contrainte est satisfaite */
  isSatisfied: boolean;
  /** Message d'erreur si la contrainte est impossible */
  errorMessage?: string;
}

/** Couleur générée avec toutes ses métadonnées */
export interface GeneratedColor {
  /** Identifiant unique */
  id: string;
  /** Nom de la couleur ("001", "002" ou personnalisé) */
  name: string;
  /** Index dans la liste des couleurs */
  index: number;
  /** Type de point associé */
  pointType: "control" | "sample" | "constrained";
  /** Position X normalisée sur la courbe */
  x: number;
  /** Valeurs OKLCH */
  oklch: OklchColor;
  /** Code hexadécimal */
  hex: string;
  /** Contraste APCA calculé par rapport à la couleur de référence */
  apca: number;
  /** Contraste APCA cible (si contraint, ancien système) */
  targetApca?: number;
  /** Indique si la couleur est hors du gamut sRGB */
  isOutOfGamut: boolean;
  /** Statut des contraintes APCA (nouveau système) */
  constraintStatuses?: ColorConstraintStatus[];
  /** Indique si toutes les contraintes sont satisfaites */
  allConstraintsSatisfied?: boolean;
  /** Segments valides pour la visualisation (où les contraintes sont satisfaites) */
  validSegments?: ValidSegment[];
}

// =============================================================================
// Types de contraintes APCA
// =============================================================================

/** Identifiant de colonne de contrainte (0 ou 1, max 2 colonnes) */
export type ApcaColumnId = 0 | 1;

/** Colonne de contrainte APCA avec sa couleur de référence */
export interface ApcaConstraintColumn {
  /** Identifiant de la colonne (0 ou 1) */
  id: ApcaColumnId;
  /** Couleur de référence HEX pour le calcul APCA */
  referenceColor: string;
}

/** Contrainte APCA associée à une colonne */
export interface ApcaConstraint {
  /** ID de la colonne de référence */
  columnId: ApcaColumnId;
  /** Valeur APCA cible (0-108) */
  targetApca: number;
  /** Direction du contraste (true = positif, false = négatif) */
  isPositive: boolean;
}

/** Segment de courbe où une contrainte APCA est satisfaite */
export interface ValidSegment {
  /** Position X de début du segment (0-1) */
  start: number;
  /** Position X de fin du segment (0-1) */
  end: number;
}

/** Résultat de la résolution d'une contrainte X */
export interface XConstraintResult {
  /** Position X résolue (0-1) */
  x: number;
  /** APCA réellement atteint pour chaque colonne */
  actualApca: [number | null, number | null];
  /** Indique si la contrainte est satisfaite */
  isSatisfied: boolean;
  /** Message d'erreur si la contrainte est impossible */
  errorMessage?: string;
  /** Segments valides pour la visualisation (où les contraintes sont satisfaites) */
  validSegments?: ValidSegment[];
}

// =============================================================================
// Types d'état
// =============================================================================

/** Définition d'une couleur dans l'état (avant calcul) */
export interface ColorDefinition {
  /** Identifiant unique */
  id: string;
  /** Nom de la couleur */
  name: string;
  /** Type de point */
  pointType: "control" | "sample" | "constrained";
  /** Contraste APCA cible (ancien système, déprécié) */
  targetApca?: number;
  /** Contraintes APCA par colonne (nouveau système, max 2) */
  apcaConstraints?: ApcaConstraint[];
}

/** État global de l'éditeur de courbes */
export interface BezierScaleState {
  /** Ensemble des 3 courbes (L, C, H) */
  curves: CurveSet;
  /** Définitions des couleurs */
  colorDefinitions: ColorDefinition[];
  /** Couleur de référence HEX pour le calcul APCA (ancien système) */
  referenceColor: string;
  /** Index du point sélectionné (null si aucun) */
  selectedPointIndex: number | null;
  /** Colonnes de contraintes APCA (max 2) */
  apcaConstraintColumns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null];
}

// =============================================================================
// Types d'actions
// =============================================================================

/** Type de poignée de Bézier */
export type HandleType = "in" | "out";

/** Limites d'une composante de couleur */
export interface ComponentLimits {
  min: number;
  max: number;
  precision: number;
}

// =============================================================================
// Types Canvas
// =============================================================================

/** Dimensions du canvas SVG */
export interface CanvasDimensions {
  /** Largeur totale du SVG */
  width: number;
  /** Hauteur totale du SVG */
  height: number;
  /** Zone de dessin (sans padding) */
  plotArea: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}
