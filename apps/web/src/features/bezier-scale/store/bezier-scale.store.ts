/**
 * Store Zustand pour l'éditeur de courbes Bézier
 */

import { useMemo } from "react";
import { create } from "zustand";
import type {
  BezierScaleState,
  ColorComponent,
  HandleType,
  ControlPoint,
  ColorDefinition,
  GeneratedColor,
  CurveSet,
  BezierHandle,
  ApcaColumnId,
  ApcaConstraintColumn,
  ApcaConstraint,
} from "../types";
import {
  DEFAULT_CURVES,
  DEFAULT_COLOR_DEFINITIONS,
  DEFAULT_REFERENCE_COLOR,
  DEFAULT_APCA_CONSTRAINT_COLUMNS,
  COMPONENT_LIMITS,
  MIN_COLORS,
  MAX_COLORS,
  MAX_CONTROL_POINTS,
  MAX_CONSTRAINTS_PER_COLOR,
  APCA_RANGE,
  DEFAULT_HANDLE_LENGTH,
} from "../constants";
import {
  getYAtX,
  calculateColorPositions,
  clampToLimits,
  adjustHandlesForPointMove,
} from "../utils/bezier";
import { generateColorAtX, calculateApcaFromOklch, oklchToHex, isInGamut } from "../utils/color";
import { findLForApca } from "../utils/apca-constraint";
import { resolveXConstraintsWithSegments, getApcaAtX } from "../utils/apca-x-constraint";
import { APCA_CONSTRAINT_TOLERANCE } from "../constants";
import type { ColorConstraintStatus, XConstraintResult } from "../types";

// =============================================================================
// Helpers
// =============================================================================

/**
 * Structure intermédiaire pour la résolution des contraintes
 */
interface ResolvedColorInfo {
  colorDef: ColorDefinition;
  originalIndex: number;
  resolvedX: number;
  isFixed: boolean; // true si control ou contraint
  constraintResult?: XConstraintResult;
}

/**
 * Redistribue les samples entre les points fixes
 * Les points fixes sont les points de contrôle et les points contraints avec X résolu
 */
function redistributeSamples(colors: ResolvedColorInfo[]): void {
  // Identifier les points fixes (triés par X)
  const fixedPoints = colors.filter((c) => c.isFixed).sort((a, b) => a.resolvedX - b.resolvedX);

  if (fixedPoints.length < 2) return;

  // Pour chaque segment entre deux points fixes
  for (let i = 0; i < fixedPoints.length - 1; i++) {
    const startFixed = fixedPoints[i]!;
    const endFixed = fixedPoints[i + 1]!;

    // Trouver les samples entre ces deux points (par index original)
    const samplesInSegment = colors.filter(
      (c) =>
        !c.isFixed &&
        c.originalIndex > startFixed.originalIndex &&
        c.originalIndex < endFixed.originalIndex
    );

    if (samplesInSegment.length === 0) continue;

    // Redistribuer uniformément
    const startX = startFixed.resolvedX;
    const endX = endFixed.resolvedX;
    const step = (endX - startX) / (samplesInSegment.length + 1);

    // Trier les samples par index original pour préserver l'ordre
    samplesInSegment.sort((a, b) => a.originalIndex - b.originalIndex);

    for (let j = 0; j < samplesInSegment.length; j++) {
      samplesInSegment[j]!.resolvedX = startX + step * (j + 1);
    }
  }
}

/**
 * Recalcule les X des points de contrôle intermédiaires après un swap
 * Les points de contrôle aux extrémités (premier et dernier) gardent X=0 et X=1
 * Les points de contrôle intermédiaires ont leur X recalculé selon leur nouvel index
 *
 * @param sortedColors - Les couleurs triées par X croissant
 * @returns true si des points de contrôle ont été ajustés
 */
function adjustIntermediateControlPointsAfterSwap(sortedColors: ResolvedColorInfo[]): boolean {
  const totalColors = sortedColors.length;
  let hasAdjustments = false;

  // Identifier les points de contrôle et leurs positions dans la liste triée
  for (let newIndex = 0; newIndex < sortedColors.length; newIndex++) {
    const color = sortedColors[newIndex]!;

    // Ne traiter que les points de contrôle
    if (color.colorDef.pointType !== "control") continue;

    // Point de contrôle (extrémité ou intermédiaire) : calculer le X uniforme selon le nouvel index
    const uniformX = newIndex / (totalColors - 1);

    // Toujours ajuster si la position actuelle diffère de la position uniforme théorique
    if (Math.abs(color.resolvedX - uniformX) > 0.0001) {
      color.resolvedX = uniformX;
      hasAdjustments = true;
    }
  }

  return hasAdjustments;
}

/**
 * Génère les couleurs à partir de l'état du store
 * Fonction pure extraite pour éviter la duplication entre getGeneratedColors et useGeneratedColors
 *
 * Gère deux systèmes de contraintes :
 * 1. Ancien système (targetApca) : ajuste L pour atteindre l'APCA cible
 * 2. Nouveau système (apcaConstraints) : ajuste X pour trouver où la couleur naturelle donne l'APCA cible
 *
 * Fonctionnalités :
 * - Résolution des contraintes X
 * - Swap automatique (tri par X croissant)
 * - Redistribution des samples entre les points fixes
 * - Stockage du statut des contraintes (satisfait/erreur)
 */
function computeGeneratedColors(
  curves: CurveSet,
  colorDefinitions: ColorDefinition[],
  referenceColor: string,
  apcaConstraintColumns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [null, null]
): GeneratedColor[] {
  const basePositions = calculateColorPositions(colorDefinitions);

  // Phase 1: Résoudre les contraintes X et collecter les informations
  const resolvedColors: ResolvedColorInfo[] = [];

  for (let index = 0; index < colorDefinitions.length; index++) {
    const colorDef = colorDefinitions[index];
    if (!colorDef) continue;

    const baseX = basePositions[index] ?? 0;
    let resolvedX = baseX;
    let isFixed = colorDef.pointType === "control";
    let constraintResult: XConstraintResult | undefined;

    // Si le point a des contraintes X (nouveau système)
    if (
      colorDef.apcaConstraints &&
      colorDef.apcaConstraints.length > 0 &&
      colorDef.pointType !== "control"
    ) {
      constraintResult = resolveXConstraintsWithSegments(
        curves,
        colorDef.apcaConstraints,
        apcaConstraintColumns,
        baseX
      );
      resolvedX = constraintResult.x;
      isFixed = true; // Les points contraints deviennent fixes
    }

    resolvedColors.push({
      colorDef,
      originalIndex: index,
      resolvedX,
      isFixed,
      constraintResult,
    });
  }

  // Phase 2: Redistribuer les samples entre les points fixes
  redistributeSamples(resolvedColors);

  // Phase 3: Trier par X croissant (swap)
  resolvedColors.sort((a, b) => a.resolvedX - b.resolvedX);

  // Phase 4: Ajuster les X des points de contrôle intermédiaires après le swap
  // Si un point contraint a croisé un point de contrôle intermédiaire,
  // ce dernier doit avoir son X recalculé selon son nouvel index
  const hasControlPointAdjustments = adjustIntermediateControlPointsAfterSwap(resolvedColors);

  // Si des points de contrôle ont été ajustés, re-trier et re-redistribuer
  if (hasControlPointAdjustments) {
    resolvedColors.sort((a, b) => a.resolvedX - b.resolvedX);
    redistributeSamples(resolvedColors);
  }

  // Phase 5: Générer les couleurs avec leur nouvel index
  return resolvedColors.map((resolved, newIndex): GeneratedColor => {
    const { colorDef, resolvedX: x, constraintResult } = resolved;

    // Obtenir les valeurs C et H depuis les courbes
    const c = getYAtX(curves.C, x);
    const h = getYAtX(curves.H, x);

    // Calculer le statut des contraintes
    let constraintStatuses: ColorConstraintStatus[] | undefined;
    let allConstraintsSatisfied: boolean | undefined;

    if (colorDef.apcaConstraints && colorDef.apcaConstraints.length > 0 && constraintResult) {
      constraintStatuses = colorDef.apcaConstraints.map((constraint) => {
        const column = apcaConstraintColumns[constraint.columnId];
        const actualApca = column ? getApcaAtX(curves, x, column.referenceColor) : 0;

        // Nouvelle logique basée sur les segments (inégalité, pas égalité)
        // Pour une contrainte positive (+20) : satisfaite si actualApca >= 20
        // Pour une contrainte négative (-20) : satisfaite si actualApca <= -20
        const isSatisfied = constraint.isPositive
          ? actualApca >= constraint.targetApca - APCA_CONSTRAINT_TOLERANCE
          : actualApca <= -constraint.targetApca + APCA_CONSTRAINT_TOLERANCE;

        // Calcul de l'erreur pour l'affichage
        const targetWithSign = constraint.isPositive
          ? `+${constraint.targetApca}`
          : `-${constraint.targetApca}`;
        const comparison = constraint.isPositive ? "≥" : "≤";

        return {
          columnId: constraint.columnId,
          targetApca: constraint.targetApca,
          actualApca,
          isPositive: constraint.isPositive,
          isSatisfied,
          errorMessage: isSatisfied
            ? undefined
            : `APCA ${actualApca.toFixed(1)} doit être ${comparison} ${targetWithSign}`,
        };
      });

      allConstraintsSatisfied = constraintStatuses.every((s) => s.isSatisfied);
    }

    // Ancien système : Si le point est contraint par targetApca, calculer le L
    if (
      colorDef.pointType === "constrained" &&
      colorDef.targetApca !== undefined &&
      (!colorDef.apcaConstraints || colorDef.apcaConstraints.length === 0)
    ) {
      const legacyConstraintResult = findLForApca({
        targetApca: colorDef.targetApca,
        c,
        h,
        referenceColor,
      });

      const constrainedL = legacyConstraintResult.l;
      const constrainedOklch = { l: constrainedL, c, h };
      const constrainedHex = oklchToHex(constrainedL, c, h) ?? "#000000";
      // Pour l'affichage, on utilise la valeur absolue
      const constrainedApca = Math.abs(calculateApcaFromOklch(constrainedOklch, referenceColor));

      return {
        id: colorDef.id,
        name: colorDef.name,
        index: newIndex,
        pointType: colorDef.pointType,
        x,
        oklch: constrainedOklch,
        hex: constrainedHex,
        apca: constrainedApca,
        targetApca: colorDef.targetApca,
        isOutOfGamut: !isInGamut(constrainedL, c, h),
      };
    }

    // Pour les autres points (sample, control, ou nouveau système contraint)
    // Utiliser la valeur L de la courbe à la position X résolue
    const colorData = generateColorAtX(
      x,
      (xVal) => getYAtX(curves.L, xVal),
      (xVal) => getYAtX(curves.C, xVal),
      (xVal) => getYAtX(curves.H, xVal)
    );

    // Pour l'affichage, on utilise la valeur absolue
    const apca = Math.abs(calculateApcaFromOklch(colorData.oklch, referenceColor));

    return {
      id: colorDef.id,
      name: colorDef.name,
      index: newIndex,
      pointType: colorDef.pointType,
      x,
      oklch: colorData.oklch,
      hex: colorData.hex,
      apca,
      targetApca: colorDef.targetApca,
      isOutOfGamut: colorData.isOutOfGamut,
      constraintStatuses,
      allConstraintsSatisfied,
      validSegments: constraintResult?.validSegments,
    };
  });
}

// =============================================================================
// Types du store
// =============================================================================

interface BezierScaleActions {
  // Manipulation des points de contrôle
  setControlPointY: (component: ColorComponent, pointIndex: number, y: number) => void;
  setHandle: (
    component: ColorComponent,
    pointIndex: number,
    handleType: HandleType,
    offset: BezierHandle
  ) => void;
  // Modifie une poignée SANS appliquer la symétrie (pour les ajustements automatiques)
  setHandleDirectly: (
    component: ColorComponent,
    pointIndex: number,
    handleType: HandleType,
    offset: BezierHandle
  ) => void;

  // Gestion des couleurs
  addColor: (afterIndex: number) => void;
  removeColor: (index: number) => void;
  setColorName: (index: number, name: string) => void;

  // Couleur de référence APCA (ancien système)
  setReferenceColor: (hex: string) => void;

  // Contraintes APCA (ancien système - ajuste L)
  setApcaConstraint: (colorIndex: number, targetApca: number) => void;
  removeApcaConstraint: (colorIndex: number) => void;

  // Colonnes de contraintes APCA (nouveau système - ajuste X)
  addConstraintColumn: (referenceColor: string) => void;
  removeConstraintColumn: (columnId: ApcaColumnId) => void;
  setConstraintColumnReferenceColor: (columnId: ApcaColumnId, hex: string) => void;

  // Contraintes APCA par colonne (nouveau système)
  setApcaXConstraint: (
    colorId: string,
    columnId: ApcaColumnId,
    targetApca: number,
    isPositive: boolean
  ) => void;
  removeApcaXConstraint: (colorId: string, columnId: ApcaColumnId) => void;

  // Transformation en point de contrôle
  promoteToControlPoint: (colorIndex: number) => void;
  demoteFromControlPoint: (colorIndex: number) => void;

  // Synchronisation après swap
  applyColorOrderSwap: (newIds: string[]) => void;

  // Sélection
  setSelectedPoint: (index: number | null) => void;

  // Reset
  reset: () => void;
}

interface BezierScaleStore extends BezierScaleState, BezierScaleActions {
  // Sélecteurs calculés
  getGeneratedColors: () => GeneratedColor[];
  getControlPointIndices: () => number[];
}

// =============================================================================
// Helpers
// =============================================================================

/**
 * Génère un ID unique pour une couleur
 */
function generateColorId(): string {
  return `color-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Formate l'index en nom de couleur (001, 002, etc.)
 */
function formatColorName(index: number): string {
  return String(index + 1).padStart(3, "0");
}

/**
 * Clone profondément les courbes
 */
function cloneCurves(curves: CurveSet): CurveSet {
  return {
    L: {
      ...curves.L,
      controlPoints: curves.L.controlPoints.map((cp) => ({
        ...cp,
        position: { ...cp.position },
        handleIn: { ...cp.handleIn },
        handleOut: { ...cp.handleOut },
      })),
    },
    C: {
      ...curves.C,
      controlPoints: curves.C.controlPoints.map((cp) => ({
        ...cp,
        position: { ...cp.position },
        handleIn: { ...cp.handleIn },
        handleOut: { ...cp.handleOut },
      })),
    },
    H: {
      ...curves.H,
      controlPoints: curves.H.controlPoints.map((cp) => ({
        ...cp,
        position: { ...cp.position },
        handleIn: { ...cp.handleIn },
        handleOut: { ...cp.handleOut },
      })),
    },
  };
}

/**
 * Synchronise les positions X des points de contrôle dans les courbes
 * avec les positions calculées pour les couleurs.
 *
 * Cette fonction met à jour la position X des points de contrôle intermédiaires
 * quand le nombre de couleurs change (ajout/suppression).
 */
function syncControlPointPositions(
  curves: CurveSet,
  colorDefinitions: ColorDefinition[],
  positions: number[]
): CurveSet {
  const newCurves = cloneCurves(curves);

  // Trouver les indices des points de contrôle dans colorDefinitions
  let cpIndex = 0;
  for (let i = 0; i < colorDefinitions.length; i++) {
    if (colorDefinitions[i]?.pointType === "control") {
      const newX = positions[i] ?? 0;

      // Mettre à jour la position X dans les 3 courbes
      (["L", "C", "H"] as const).forEach((comp) => {
        const cp = newCurves[comp].controlPoints[cpIndex];
        if (cp) {
          cp.position.x = newX;
        }
      });

      cpIndex++;
    }
  }

  return newCurves;
}

// =============================================================================
// État initial
// =============================================================================

const initialState: BezierScaleState = {
  curves: cloneCurves(DEFAULT_CURVES),
  colorDefinitions: [...DEFAULT_COLOR_DEFINITIONS],
  referenceColor: DEFAULT_REFERENCE_COLOR,
  selectedPointIndex: null,
  apcaConstraintColumns: [...DEFAULT_APCA_CONSTRAINT_COLUMNS],
};

// =============================================================================
// Store
// =============================================================================

export const useBezierScaleStore = create<BezierScaleStore>((set, get) => ({
  // État initial
  ...initialState,

  // ===========================================================================
  // Actions: Manipulation des points de contrôle
  // ===========================================================================

  setControlPointY: (component, pointIndex, y) => {
    set((state) => {
      const curves = cloneCurves(state.curves);
      const curve = curves[component];
      const point = curve.controlPoints[pointIndex];

      if (!point) return state;

      const limits = COMPONENT_LIMITS[component];
      point.position.y = clampToLimits(y, limits);

      // Ajuster les poignées pour que la courbe reste dans les limites
      const adjustedHandles = adjustHandlesForPointMove(curve, pointIndex, component);
      if (adjustedHandles) {
        point.handleIn = adjustedHandles.handleIn;
        point.handleOut = adjustedHandles.handleOut;
      }

      return { curves };
    });
  },

  setHandle: (component, pointIndex, handleType, offset) => {
    set((state) => {
      const curves = cloneCurves(state.curves);
      const curve = curves[component];
      const point = curve.controlPoints[pointIndex];

      if (!point) return state;

      // Normaliser Y pour que la direction et la longueur soient calculées visuellement
      // X est en coordonnées 0-1, Y doit être normalisé par la plage de la composante
      const limits = COMPONENT_LIMITS[component];
      const yRange = limits.max - limits.min;
      const xRange = 1; // X est toujours normalisé 0-1

      // Normaliser les coordonnées pour le calcul de direction
      const normalizedX = offset.x / xRange;
      const normalizedY = offset.y / yRange;
      const normalizedLength = Math.sqrt(normalizedX * normalizedX + normalizedY * normalizedY);

      // Éviter la division par zéro
      if (normalizedLength === 0) {
        if (handleType === "in") {
          point.handleIn = { x: 0, y: 0 };
          point.handleOut = { x: 0, y: 0 };
        } else {
          point.handleOut = { x: 0, y: 0 };
          point.handleIn = { x: 0, y: 0 };
        }
        return { curves };
      }

      // Direction unitaire normalisée
      const dirX = normalizedX / normalizedLength;
      const dirY = normalizedY / normalizedLength;

      // Symétrie en DIRECTION seulement (pas en longueur)
      // L'autre poignée garde sa longueur VISUELLE mais prend la direction opposée
      if (handleType === "in") {
        point.handleIn = { ...offset };

        // Calculer la longueur NORMALISÉE actuelle de handleOut
        const outNormY = point.handleOut.y / yRange;
        const outNormalizedLength = Math.sqrt(
          point.handleOut.x * point.handleOut.x + outNormY * outNormY
        );
        // Appliquer la direction opposée avec la longueur normalisée existante
        // puis dé-normaliser Y
        point.handleOut = {
          x: -dirX * outNormalizedLength,
          y: -dirY * outNormalizedLength * yRange,
        };
      } else {
        point.handleOut = { ...offset };

        // Calculer la longueur NORMALISÉE actuelle de handleIn
        const inNormY = point.handleIn.y / yRange;
        const inNormalizedLength = Math.sqrt(
          point.handleIn.x * point.handleIn.x + inNormY * inNormY
        );
        // Appliquer la direction opposée avec la longueur normalisée existante
        // puis dé-normaliser Y
        point.handleIn = {
          x: -dirX * inNormalizedLength,
          y: -dirY * inNormalizedLength * yRange,
        };
      }

      return { curves };
    });
  },

  setHandleDirectly: (component, pointIndex, handleType, offset) => {
    // Modifie une poignée en gardant la symétrie en DIRECTION
    // mais SANS modifier la LONGUEUR VISUELLE de l'autre poignée
    // Utilisé pour les ajustements automatiques (push)
    set((state) => {
      const curves = cloneCurves(state.curves);
      const curve = curves[component];
      const point = curve.controlPoints[pointIndex];

      if (!point) return state;

      const isFirstPoint = pointIndex === 0;
      const isLastPoint = pointIndex === curve.controlPoints.length - 1;

      // Pour les points aux extrémités, pas de symétrie nécessaire
      if (isFirstPoint || isLastPoint) {
        if (handleType === "in") {
          point.handleIn = { ...offset };
        } else {
          point.handleOut = { ...offset };
        }
        return { curves };
      }

      // Normaliser Y pour que la direction soit calculée visuellement
      const limits = COMPONENT_LIMITS[component];
      const yRange = limits.max - limits.min;

      const normalizedX = offset.x;
      const normalizedY = offset.y / yRange;
      const normalizedLength = Math.sqrt(normalizedX * normalizedX + normalizedY * normalizedY);

      if (normalizedLength === 0) {
        if (handleType === "in") {
          point.handleIn = { x: 0, y: 0 };
        } else {
          point.handleOut = { x: 0, y: 0 };
        }
        return { curves };
      }

      // Direction unitaire normalisée
      const dirX = normalizedX / normalizedLength;
      const dirY = normalizedY / normalizedLength;

      if (handleType === "in") {
        point.handleIn = { ...offset };

        // Calculer la longueur NORMALISÉE actuelle de handleOut
        const outNormY = point.handleOut.y / yRange;
        const outNormalizedLength = Math.sqrt(
          point.handleOut.x * point.handleOut.x + outNormY * outNormY
        );
        point.handleOut = {
          x: -dirX * outNormalizedLength,
          y: -dirY * outNormalizedLength * yRange,
        };
      } else {
        point.handleOut = { ...offset };

        // Calculer la longueur NORMALISÉE actuelle de handleIn
        const inNormY = point.handleIn.y / yRange;
        const inNormalizedLength = Math.sqrt(
          point.handleIn.x * point.handleIn.x + inNormY * inNormY
        );
        point.handleIn = {
          x: -dirX * inNormalizedLength,
          y: -dirY * inNormalizedLength * yRange,
        };
      }

      return { curves };
    });
  },

  // ===========================================================================
  // Actions: Gestion des couleurs
  // ===========================================================================

  addColor: (afterIndex) => {
    set((state) => {
      if (state.colorDefinitions.length >= MAX_COLORS) {
        return state;
      }

      const newColor: ColorDefinition = {
        id: generateColorId(),
        name: formatColorName(state.colorDefinitions.length),
        pointType: "sample",
      };

      const colorDefinitions = [...state.colorDefinitions];
      colorDefinitions.splice(afterIndex + 1, 0, newColor);

      // Renommer les couleurs pour maintenir l'ordre
      colorDefinitions.forEach((color, index) => {
        if (color.pointType !== "control" && !color.name.match(/^[0-9]+$/)) {
          // Garder les noms personnalisés
        } else {
          color.name = formatColorName(index);
        }
      });

      // Recalculer les positions et synchroniser les CP intermédiaires
      const positions = calculateColorPositions(colorDefinitions);
      const curves = syncControlPointPositions(state.curves, colorDefinitions, positions);

      return { colorDefinitions, curves };
    });
  },

  removeColor: (index) => {
    set((state) => {
      if (state.colorDefinitions.length <= MIN_COLORS) {
        return state;
      }

      const colorToRemove = state.colorDefinitions[index];
      if (!colorToRemove) return state;

      // Ne pas supprimer un point de contrôle si c'est le premier ou dernier
      if (colorToRemove.pointType === "control") {
        const controlIndices = state.colorDefinitions
          .map((c, i) => (c.pointType === "control" ? i : -1))
          .filter((i) => i !== -1);

        if (controlIndices.length <= 2) {
          return state; // Garder au moins 2 points de contrôle
        }
      }

      const colorDefinitions = state.colorDefinitions.filter((_, i) => i !== index);

      // Si on supprime un point de contrôle, d'abord le retirer des courbes
      let curves = state.curves;
      if (colorToRemove.pointType === "control") {
        curves = cloneCurves(state.curves);
        const controlIndex = state.colorDefinitions
          .slice(0, index)
          .filter((c) => c.pointType === "control").length;

        // Supprimer le point de contrôle des 3 courbes
        (["L", "C", "H"] as const).forEach((comp) => {
          curves[comp].controlPoints.splice(controlIndex, 1);
        });
      }

      // Recalculer les positions et synchroniser les CP intermédiaires
      const positions = calculateColorPositions(colorDefinitions);
      curves = syncControlPointPositions(curves, colorDefinitions, positions);

      return { colorDefinitions, curves };
    });
  },

  setColorName: (index, name) => {
    set((state) => {
      const colorDefinitions = [...state.colorDefinitions];
      const color = colorDefinitions[index];

      if (!color) return state;

      // Si le nom est vide, remettre le nom par défaut
      const finalName = name.trim() || formatColorName(index);

      // Vérifier les doublons
      const isDuplicate = colorDefinitions.some((c, i) => i !== index && c.name === finalName);

      if (isDuplicate) {
        return state; // Ne pas permettre les doublons
      }

      colorDefinitions[index] = { ...color, name: finalName };

      return { colorDefinitions };
    });
  },

  // ===========================================================================
  // Actions: Couleur de référence
  // ===========================================================================

  setReferenceColor: (hex) => {
    set({ referenceColor: hex });
  },

  // ===========================================================================
  // Actions: Contraintes APCA
  // ===========================================================================

  setApcaConstraint: (colorIndex, targetApca) => {
    set((state) => {
      const color = state.colorDefinitions[colorIndex];
      if (!color) return state;

      // Un point de contrôle ne peut pas avoir de contrainte APCA
      if (color.pointType === "control") return state;

      // Valider la valeur APCA
      if (targetApca < 0 || targetApca > 108) return state;

      const colorDefinitions = [...state.colorDefinitions];
      colorDefinitions[colorIndex] = {
        ...color,
        pointType: "constrained",
        targetApca,
      };

      return { colorDefinitions };
    });
  },

  removeApcaConstraint: (colorIndex) => {
    set((state) => {
      const color = state.colorDefinitions[colorIndex];
      if (!color || color.pointType !== "constrained") return state;

      const colorDefinitions = [...state.colorDefinitions];
      const { targetApca: _, ...colorWithoutTarget } = color;
      colorDefinitions[colorIndex] = {
        ...colorWithoutTarget,
        pointType: "sample",
      };

      return { colorDefinitions };
    });
  },

  // ===========================================================================
  // Actions: Colonnes de contraintes APCA (nouveau système)
  // ===========================================================================

  addConstraintColumn: (referenceColor) => {
    set((state) => {
      const [col0, col1] = state.apcaConstraintColumns;

      // Trouver le premier slot disponible
      if (!col0) {
        return {
          apcaConstraintColumns: [{ id: 0, referenceColor }, col1] as [
            ApcaConstraintColumn | null,
            ApcaConstraintColumn | null,
          ],
        };
      }

      if (!col1) {
        return {
          apcaConstraintColumns: [col0, { id: 1, referenceColor }] as [
            ApcaConstraintColumn | null,
            ApcaConstraintColumn | null,
          ],
        };
      }

      // Toutes les colonnes sont utilisées
      return state;
    });
  },

  removeConstraintColumn: (columnId) => {
    set((state) => {
      const newColumns = [...state.apcaConstraintColumns] as [
        ApcaConstraintColumn | null,
        ApcaConstraintColumn | null,
      ];
      newColumns[columnId] = null;

      // Supprimer aussi les contraintes associées à cette colonne
      const colorDefinitions = state.colorDefinitions.map((colorDef) => {
        if (!colorDef.apcaConstraints) return colorDef;

        const filteredConstraints = colorDef.apcaConstraints.filter((c) => c.columnId !== columnId);

        if (filteredConstraints.length === 0) {
          const { apcaConstraints: _, ...rest } = colorDef;
          // Si plus de contraintes, redevenir sample (sauf si c'est un control)
          if (colorDef.pointType === "constrained") {
            return { ...rest, pointType: "sample" as const };
          }
          return rest;
        }

        return { ...colorDef, apcaConstraints: filteredConstraints };
      });

      return { apcaConstraintColumns: newColumns, colorDefinitions };
    });
  },

  setConstraintColumnReferenceColor: (columnId, hex) => {
    set((state) => {
      const column = state.apcaConstraintColumns[columnId];
      if (!column) return state;

      const newColumns = [...state.apcaConstraintColumns] as [
        ApcaConstraintColumn | null,
        ApcaConstraintColumn | null,
      ];
      newColumns[columnId] = { ...column, referenceColor: hex };

      return { apcaConstraintColumns: newColumns };
    });
  },

  // ===========================================================================
  // Actions: Contraintes APCA par colonne (nouveau système)
  // ===========================================================================

  setApcaXConstraint: (colorId, columnId, targetApca, isPositive) => {
    set((state) => {
      // Vérifier que la colonne existe
      if (!state.apcaConstraintColumns[columnId]) return state;

      // Valider la valeur APCA
      if (targetApca < APCA_RANGE.min || targetApca > APCA_RANGE.max) return state;

      const colorDefinitions = state.colorDefinitions.map((colorDef) => {
        if (colorDef.id !== colorId) return colorDef;

        // Un point de contrôle ne peut pas avoir de contrainte X
        if (colorDef.pointType === "control") return colorDef;

        // Créer ou mettre à jour les contraintes
        const existingConstraints = colorDef.apcaConstraints ?? [];

        // Vérifier si on a déjà une contrainte pour cette colonne
        const existingIndex = existingConstraints.findIndex((c) => c.columnId === columnId);

        const newConstraint: ApcaConstraint = {
          columnId,
          targetApca,
          isPositive,
        };

        let newConstraints: ApcaConstraint[];

        if (existingIndex >= 0) {
          // Mettre à jour la contrainte existante
          newConstraints = [...existingConstraints];
          newConstraints[existingIndex] = newConstraint;
        } else {
          // Ajouter une nouvelle contrainte (max 2)
          if (existingConstraints.length >= MAX_CONSTRAINTS_PER_COLOR) {
            return colorDef;
          }
          newConstraints = [...existingConstraints, newConstraint];
        }

        return {
          ...colorDef,
          pointType: "constrained" as const,
          apcaConstraints: newConstraints,
        };
      });

      return { colorDefinitions };
    });
  },

  removeApcaXConstraint: (colorId, columnId) => {
    set((state) => {
      const colorDefinitions = state.colorDefinitions.map((colorDef) => {
        if (colorDef.id !== colorId) return colorDef;
        if (!colorDef.apcaConstraints) return colorDef;

        const filteredConstraints = colorDef.apcaConstraints.filter((c) => c.columnId !== columnId);

        if (filteredConstraints.length === 0) {
          const { apcaConstraints: _, targetApca: __, ...rest } = colorDef;
          // Si plus de contraintes, redevenir sample (sauf si c'est un control)
          if (colorDef.pointType === "constrained") {
            return { ...rest, pointType: "sample" as const };
          }
          return rest;
        }

        return { ...colorDef, apcaConstraints: filteredConstraints };
      });

      return { colorDefinitions };
    });
  },

  // ===========================================================================
  // Actions: Transformation en point de contrôle
  // ===========================================================================

  promoteToControlPoint: (colorIndex) => {
    set((state) => {
      const color = state.colorDefinitions[colorIndex];
      if (!color || color.pointType === "control") return state;

      // Compter les points de contrôle existants
      const controlCount = state.colorDefinitions.filter((c) => c.pointType === "control").length;

      if (controlCount >= MAX_CONTROL_POINTS) {
        return state;
      }

      // Calculer la position X de ce point (distribution uniforme)
      const positions = calculateColorPositions(state.colorDefinitions);
      const x = positions[colorIndex] ?? 0.5;

      // Mettre à jour les courbes pour ajouter un point de contrôle
      let curves = cloneCurves(state.curves);

      (["L", "C", "H"] as const).forEach((comp) => {
        const curve = curves[comp];
        const y = getYAtX(curve, x);

        // Trouver où insérer le nouveau point de contrôle
        // (après le dernier CP dont la position X est inférieure)
        let insertIndex = 0;
        for (let i = 0; i < curve.controlPoints.length; i++) {
          const cp = curve.controlPoints[i];
          if (cp && cp.position.x < x) {
            insertIndex = i + 1;
          }
        }

        const newControlPoint: ControlPoint = {
          type: "control",
          position: { x, y },
          handleIn: { x: -DEFAULT_HANDLE_LENGTH, y: 0 },
          handleOut: { x: DEFAULT_HANDLE_LENGTH, y: 0 },
        };

        curve.controlPoints.splice(insertIndex, 0, newControlPoint);
      });

      // Mettre à jour les définitions de couleur
      const colorDefinitions = state.colorDefinitions.map((c, idx) => {
        if (idx === colorIndex) {
          return { ...c, pointType: "control" as const };
        }
        return c;
      });

      // Les positions ne changent pas (même nombre de couleurs),
      // mais on synchronise quand même les CP
      curves = syncControlPointPositions(curves, colorDefinitions, positions);

      return { curves, colorDefinitions };
    });
  },

  demoteFromControlPoint: (colorIndex) => {
    set((state) => {
      const color = state.colorDefinitions[colorIndex];
      if (!color || color.pointType !== "control") return state;

      // Ne pas dégrader le premier ou dernier point
      const controlIndices = state.colorDefinitions
        .map((c, i) => (c.pointType === "control" ? i : -1))
        .filter((i) => i !== -1);

      if (controlIndices.length <= 2) {
        return state;
      }

      const firstControl = controlIndices[0];
      const lastControl = controlIndices[controlIndices.length - 1];

      if (colorIndex === firstControl || colorIndex === lastControl) {
        return state;
      }

      // Trouver l'index du point de contrôle dans les courbes
      const controlPointIndex = controlIndices.indexOf(colorIndex);

      // Supprimer le point de contrôle des courbes
      let curves = cloneCurves(state.curves);

      (["L", "C", "H"] as const).forEach((comp) => {
        curves[comp].controlPoints.splice(controlPointIndex, 1);
      });

      // Mettre à jour les définitions de couleur (sample simple, sans segmentIndex)
      const colorDefinitions = state.colorDefinitions.map((c, idx) => {
        if (idx === colorIndex) {
          return { ...c, pointType: "sample" as const };
        }
        return c;
      });

      // Synchroniser les positions des CP restants
      const positions = calculateColorPositions(colorDefinitions);
      curves = syncControlPointPositions(curves, colorDefinitions, positions);

      return { curves, colorDefinitions };
    });
  },

  applyColorOrderSwap: (newIds) => {
    set((state) => {
      const currentIds = state.colorDefinitions.map((d) => d.id);
      if (JSON.stringify(currentIds) === JSON.stringify(newIds)) {
        return state;
      }

      // Réordonner colorDefinitions
      const newColorDefinitions = newIds
        .map((id) => state.colorDefinitions.find((d) => d.id === id))
        .filter((d): d is ColorDefinition => !!d);

      // Recalculer les noms pour correspondre au nouvel index (si c'est un nom par défaut)
      newColorDefinitions.forEach((color, index) => {
        if (color.pointType !== "control" && !color.name.match(/^[0-9]+$/)) {
          // Garder les noms personnalisés
        } else {
          color.name = formatColorName(index);
        }
      });

      // Synchroniser les positions X des points de contrôle dans les courbes
      const positions = calculateColorPositions(newColorDefinitions);
      const curves = syncControlPointPositions(state.curves, newColorDefinitions, positions);

      return { colorDefinitions: newColorDefinitions, curves };
    });
  },

  // ===========================================================================
  // Actions: Sélection
  // ===========================================================================

  setSelectedPoint: (index) => {
    set({ selectedPointIndex: index });
  },

  // ===========================================================================
  // Actions: Reset
  // ===========================================================================

  reset: () => {
    set({
      ...initialState,
      curves: cloneCurves(DEFAULT_CURVES),
      colorDefinitions: [...DEFAULT_COLOR_DEFINITIONS],
      apcaConstraintColumns: [...DEFAULT_APCA_CONSTRAINT_COLUMNS],
    });
  },

  // ===========================================================================
  // Sélecteurs
  // ===========================================================================

  getGeneratedColors: () => {
    const state = get();
    return computeGeneratedColors(
      state.curves,
      state.colorDefinitions,
      state.referenceColor,
      state.apcaConstraintColumns
    );
  },

  getControlPointIndices: () => {
    const state = get();
    return state.colorDefinitions
      .map((c, i) => (c.pointType === "control" ? i : -1))
      .filter((i) => i !== -1);
  },
}));

// =============================================================================
// Hooks sélecteurs pour éviter les re-renders
// =============================================================================

/**
 * Hook pour obtenir les couleurs générées avec mémoisation
 * Évite la boucle infinie en ne créant pas de nouvel array dans le sélecteur
 * Applique les contraintes APCA pour les points contraints
 */
export function useGeneratedColors(): GeneratedColor[] {
  const curves = useBezierScaleStore((state) => state.curves);
  const colorDefinitions = useBezierScaleStore((state) => state.colorDefinitions);
  const referenceColor = useBezierScaleStore((state) => state.referenceColor);
  const apcaConstraintColumns = useBezierScaleStore((state) => state.apcaConstraintColumns);

  return useMemo(
    () => computeGeneratedColors(curves, colorDefinitions, referenceColor, apcaConstraintColumns),
    [curves, colorDefinitions, referenceColor, apcaConstraintColumns]
  );
}

export const useCurves = (): CurveSet => useBezierScaleStore((state) => state.curves);

export const useReferenceColor = (): string => useBezierScaleStore((state) => state.referenceColor);

export const useSelectedPointIndex = (): number | null =>
  useBezierScaleStore((state) => state.selectedPointIndex);

export const useApcaConstraintColumns = (): [
  ApcaConstraintColumn | null,
  ApcaConstraintColumn | null,
] => useBezierScaleStore((state) => state.apcaConstraintColumns);
