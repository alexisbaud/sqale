/**
 * Utilitaire pour les contraintes APCA
 * Calcule la luminosité L nécessaire pour atteindre une valeur APCA cible
 */

import type { OklchColor as _OklchColor } from "../types";
import { COMPONENT_LIMITS } from "../constants";
import { calculateApcaFromOklch, hexToOklch } from "./color";

// =============================================================================
// Types
// =============================================================================

export interface ApcaConstraintResult {
  /** Luminosité L trouvée */
  l: number;
  /** APCA réellement atteint (peut différer légèrement de la cible) */
  actualApca: number;
  /** Indique si la contrainte est satisfaite (tolérance < 0.5) */
  isSatisfied: boolean;
  /** Indique si la solution est aux limites du gamut */
  isAtLimit: boolean;
}

export interface FindLForApcaOptions {
  /** Valeur APCA cible (0-108) */
  targetApca: number;
  /** Chroma de la couleur */
  c: number;
  /** Teinte de la couleur */
  h: number;
  /** Couleur de référence en hexadécimal */
  referenceColor: string;
  /** Tolérance pour considérer la contrainte satisfaite (défaut: 0.5) */
  tolerance?: number;
  /** Nombre maximum d'itérations (défaut: 50) */
  maxIterations?: number;
}

// =============================================================================
// Constantes
// =============================================================================

const DEFAULT_TOLERANCE = 0.5;
const DEFAULT_MAX_ITERATIONS = 50;
const L_MIN = COMPONENT_LIMITS.L.min;
const L_MAX = COMPONENT_LIMITS.L.max;

// =============================================================================
// Fonctions principales
// =============================================================================

/**
 * Trouve la luminosité L qui produit une valeur APCA cible
 * Utilise une recherche binaire car l'APCA est monotone par rapport à L
 */
export function findLForApca(options: FindLForApcaOptions): ApcaConstraintResult {
  const {
    targetApca,
    c,
    h,
    referenceColor,
    tolerance = DEFAULT_TOLERANCE,
    maxIterations = DEFAULT_MAX_ITERATIONS,
  } = options;

  // Valider les entrées
  if (targetApca < 0 || targetApca > 108) {
    throw new Error(`Target APCA must be between 0 and 108, got ${targetApca}`);
  }

  // Déterminer si la référence est claire ou sombre
  const refOklch = hexToOklch(referenceColor);
  const _isLightReference = refOklch ? refOklch.l > 50 : true;

  // Pour une référence claire (ex: blanc), les couleurs sombres ont un APCA élevé
  // Pour une référence sombre (ex: noir), les couleurs claires ont un APCA élevé
  // L'APCA est monotone décroissant par rapport à L pour une référence claire
  // L'APCA est monotone croissant par rapport à L pour une référence sombre

  // Calculer l'APCA aux limites (valeur absolue car l'ancien système ne gère que les cibles positives)
  const apcaAtLMin = Math.abs(calculateApcaFromOklch({ l: L_MIN, c, h }, referenceColor));
  const apcaAtLMax = Math.abs(calculateApcaFromOklch({ l: L_MAX, c, h }, referenceColor));

  // Vérifier si la cible est atteignable
  const minApca = Math.min(apcaAtLMin, apcaAtLMax);
  const maxApca = Math.max(apcaAtLMin, apcaAtLMax);

  if (targetApca < minApca) {
    // La cible est trop basse, retourner le L qui donne le minimum
    const l = apcaAtLMin < apcaAtLMax ? L_MIN : L_MAX;
    return {
      l,
      actualApca: Math.min(apcaAtLMin, apcaAtLMax),
      isSatisfied: false,
      isAtLimit: true,
    };
  }

  if (targetApca > maxApca) {
    // La cible est trop haute, retourner le L qui donne le maximum
    const l = apcaAtLMin > apcaAtLMax ? L_MIN : L_MAX;
    return {
      l,
      actualApca: Math.max(apcaAtLMin, apcaAtLMax),
      isSatisfied: false,
      isAtLimit: true,
    };
  }

  // Recherche binaire
  let low = L_MIN;
  let high = L_MAX;
  let bestL = (low + high) / 2;
  let bestApca = Math.abs(calculateApcaFromOklch({ l: bestL, c, h }, referenceColor));
  let bestDiff = Math.abs(bestApca - targetApca);

  // Déterminer la direction de la monotonie
  const isIncreasing = apcaAtLMax > apcaAtLMin;

  for (let i = 0; i < maxIterations; i++) {
    const mid = (low + high) / 2;
    const apca = Math.abs(calculateApcaFromOklch({ l: mid, c, h }, referenceColor));
    const diff = Math.abs(apca - targetApca);

    if (diff < bestDiff) {
      bestL = mid;
      bestApca = apca;
      bestDiff = diff;
    }

    if (diff < tolerance) {
      return {
        l: mid,
        actualApca: apca,
        isSatisfied: true,
        isAtLimit: false,
      };
    }

    // Ajuster les bornes selon la direction de la monotonie
    if (isIncreasing) {
      // APCA croît avec L
      if (apca < targetApca) {
        low = mid;
      } else {
        high = mid;
      }
    } else {
      // APCA décroît avec L
      if (apca > targetApca) {
        low = mid;
      } else {
        high = mid;
      }
    }

    // Vérifier la convergence
    if (high - low < 0.001) {
      break;
    }
  }

  return {
    l: bestL,
    actualApca: bestApca,
    isSatisfied: bestDiff < tolerance,
    isAtLimit: bestL <= L_MIN + 0.1 || bestL >= L_MAX - 0.1,
  };
}

/**
 * Résout les contraintes APCA pour une liste de points
 * Les points sont résolus dans l'ordre de leur position X (du plus proche à 0 ou 1)
 */
export function resolveApcaConstraints(
  constrainedPoints: Array<{
    index: number;
    x: number;
    targetApca: number;
    c: number;
    h: number;
  }>,
  referenceColor: string
): Map<number, ApcaConstraintResult> {
  const results = new Map<number, ApcaConstraintResult>();

  // Trier par distance au bord le plus proche (priorité aux extrêmes)
  const sortedPoints = [...constrainedPoints].sort((a, b) => {
    const distA = Math.min(a.x, 1 - a.x);
    const distB = Math.min(b.x, 1 - b.x);
    return distA - distB;
  });

  for (const point of sortedPoints) {
    const result = findLForApca({
      targetApca: point.targetApca,
      c: point.c,
      h: point.h,
      referenceColor,
    });

    results.set(point.index, result);
  }

  return results;
}

/**
 * Vérifie si une valeur APCA est atteignable pour une combinaison C/H donnée
 */
export function isApcaReachable(
  targetApca: number,
  c: number,
  h: number,
  referenceColor: string
): boolean {
  const apcaAtLMin = Math.abs(calculateApcaFromOklch({ l: L_MIN, c, h }, referenceColor));
  const apcaAtLMax = Math.abs(calculateApcaFromOklch({ l: L_MAX, c, h }, referenceColor));

  const minApca = Math.min(apcaAtLMin, apcaAtLMax);
  const maxApca = Math.max(apcaAtLMin, apcaAtLMax);

  return targetApca >= minApca && targetApca <= maxApca;
}

/**
 * Calcule la plage APCA atteignable pour une combinaison C/H donnée
 */
export function getApcaRange(
  c: number,
  h: number,
  referenceColor: string
): { min: number; max: number } {
  const apcaAtLMin = Math.abs(calculateApcaFromOklch({ l: L_MIN, c, h }, referenceColor));
  const apcaAtLMax = Math.abs(calculateApcaFromOklch({ l: L_MAX, c, h }, referenceColor));

  return {
    min: Math.min(apcaAtLMin, apcaAtLMax),
    max: Math.max(apcaAtLMin, apcaAtLMax),
  };
}
