import type { ComponentLimits, CurveSet, ColorDefinition, ApcaConstraintColumn } from "./types";

// =============================================================================
// Limites des composantes de couleur
// =============================================================================

/** Limites pour la composante Lightness (L) */
export const LIGHTNESS_LIMITS: ComponentLimits = {
  min: 0,
  max: 100,
  precision: 2,
};

/** Limites pour la composante Chroma (C) */
export const CHROMA_LIMITS: ComponentLimits = {
  min: 0,
  max: 0.4,
  precision: 3,
};

/** Limites pour la composante Hue (H) */
export const HUE_LIMITS: ComponentLimits = {
  min: 0,
  max: 360,
  precision: 2,
};

/** Limites indexées par composante */
export const COMPONENT_LIMITS: Record<"L" | "C" | "H", ComponentLimits> = {
  L: LIGHTNESS_LIMITS,
  C: CHROMA_LIMITS,
  H: HUE_LIMITS,
};

// =============================================================================
// Limites de l'éditeur
// =============================================================================

/** Nombre minimum de couleurs dans l'échelle */
export const MIN_COLORS = 2;

/** Nombre maximum de couleurs dans l'échelle */
export const MAX_COLORS = 32;

/** Nombre minimum de points de contrôle par courbe */
export const MIN_CONTROL_POINTS = 2;

/** Nombre maximum de points de contrôle par courbe */
export const MAX_CONTROL_POINTS = 3;

/** Plage de valeurs APCA valides */
export const APCA_RANGE = {
  min: 0,
  max: 108,
};

// =============================================================================
// Dimensions et styles du canvas
// =============================================================================

/** Hauteur minimum du canvas en pixels */
export const CANVAS_MIN_HEIGHT = 320;

/** Padding du canvas en pixels */
export const CANVAS_PADDING = {
  top: 20,
  right: 20,
  bottom: 20,
  left: 50, // Plus large pour les labels Y
};

/** Taille des points de contrôle en pixels */
export const CONTROL_POINT_SIZE = 12;

/** Taille des points d'échantillonnage en pixels */
export const SAMPLE_POINT_SIZE = 10;

/** Épaisseur du trait de la courbe */
export const CURVE_STROKE_WIDTH = 2;

/** Épaisseur du trait des poignées */
export const HANDLE_STROKE_WIDTH = 1;

/** Longueur des poignées par défaut (en unités normalisées) */
export const DEFAULT_HANDLE_LENGTH = 0.2;

// =============================================================================
// Couleurs de l'interface
// =============================================================================

/** Couleurs de l'éditeur */
export const EDITOR_COLORS = {
  /** Couleur de la grille */
  grid: "rgba(0, 0, 0, 0.1)",
  /** Couleur de la courbe */
  curve: "#000000",
  /** Couleur des poignées */
  handle: "#666666",
  /** Couleur de sélection */
  selection: "#3B82F6", // blue-500
  /** Bordure des points de contrôle */
  controlPointBorder: "#000000",
  /** Fond des points de contrôle */
  controlPointFill: "#FFFFFF",
  /** Bordure des points d'échantillonnage */
  samplePointBorder: "#000000",
  /** Fond des points contraints */
  constrainedPointFill: "#000000",
  /** Couleur d'erreur (hors gamut) */
  error: "#EF4444", // red-500
};

// =============================================================================
// Valeurs par défaut
// =============================================================================

/** Couleur de référence APCA par défaut (blanc) */
export const DEFAULT_REFERENCE_COLOR = "#FFFFFF";

/** Courbes par défaut (linéaires) */
export const DEFAULT_CURVES: CurveSet = {
  L: {
    component: "L",
    controlPoints: [
      {
        type: "control",
        position: { x: 0, y: 95 }, // Clair en début
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0.2, y: 0 },
      },
      {
        type: "control",
        position: { x: 1, y: 15 }, // Foncé en fin
        handleIn: { x: -0.2, y: 0 },
        handleOut: { x: 0, y: 0 },
      },
    ],
  },
  C: {
    component: "C",
    controlPoints: [
      {
        type: "control",
        position: { x: 0, y: 0.05 }, // Faible chroma
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0.2, y: 0 },
      },
      {
        type: "control",
        position: { x: 1, y: 0.15 }, // Chroma modéré
        handleIn: { x: -0.2, y: 0 },
        handleOut: { x: 0, y: 0 },
      },
    ],
  },
  H: {
    component: "H",
    controlPoints: [
      {
        type: "control",
        position: { x: 0, y: 250 }, // Teinte bleue
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0.2, y: 0 },
      },
      {
        type: "control",
        position: { x: 1, y: 250 }, // Même teinte (monochrome)
        handleIn: { x: -0.2, y: 0 },
        handleOut: { x: 0, y: 0 },
      },
    ],
  },
};

/** Couleurs par défaut (échelle de 5 couleurs) */
export const DEFAULT_COLOR_DEFINITIONS: ColorDefinition[] = [
  { id: "color-001", name: "001", pointType: "control" }, // CP0 à X=0
  { id: "color-002", name: "002", pointType: "sample" },
  { id: "color-003", name: "003", pointType: "sample" },
  { id: "color-004", name: "004", pointType: "sample" },
  { id: "color-005", name: "005", pointType: "control" }, // CP1 à X=1
];

// =============================================================================
// Labels et textes
// =============================================================================

/** Labels des composantes */
export const COMPONENT_LABELS: Record<"L" | "C" | "H", string> = {
  L: "Lightness",
  C: "Chroma",
  H: "Hue",
};

/** Unités des composantes */
export const COMPONENT_UNITS: Record<"L" | "C" | "H", string> = {
  L: "%",
  C: "",
  H: "°",
};

// =============================================================================
// Contraintes APCA
// =============================================================================

/** Nombre maximum de colonnes de contraintes APCA */
export const MAX_APCA_CONSTRAINT_COLUMNS = 2;

/** Nombre maximum de contraintes par couleur (1 par colonne) */
export const MAX_CONSTRAINTS_PER_COLOR = 2;

/** Nombre d'échantillons pour la résolution X */
export const APCA_X_RESOLUTION_SAMPLES = 512;

/** Tolérance pour considérer une contrainte APCA satisfaite */
export const APCA_CONSTRAINT_TOLERANCE = 0.5;

/** Colonnes de contraintes APCA par défaut (aucune) */
export const DEFAULT_APCA_CONSTRAINT_COLUMNS: [
  ApcaConstraintColumn | null,
  ApcaConstraintColumn | null,
] = [null, null];
