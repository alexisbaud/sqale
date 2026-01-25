/**
 * Algorithme de résolution des contraintes APCA par position X
 *
 * Contrairement à l'ancien système qui ajustait L (lightness),
 * ce système ajuste la position X sur les courbes pour trouver
 * où la couleur naturelle produit le contraste souhaité.
 */

import type {
  CurveSet,
  ApcaConstraint,
  ApcaConstraintColumn,
  XConstraintResult,
  OklchColor,
  ValidSegment,
} from "../types";
import { APCA_X_RESOLUTION_SAMPLES, APCA_CONSTRAINT_TOLERANCE } from "../constants";
import { getYAtX } from "./bezier";
import { calculateApcaFromOklch } from "./color";

// =============================================================================
// Types internes
// =============================================================================

/** Point échantillonné avec valeur APCA */
interface ApcaSamplePoint {
  /** Position X (0-1) */
  x: number;
  /** Valeur APCA à cette position */
  apca: number;
  /** Couleur OKLCH à cette position */
  oklch: OklchColor;
}

/** Intervalle où l'APCA croise la cible */
interface CrossingInterval {
  /** Position X de début */
  xStart: number;
  /** Position X de fin */
  xEnd: number;
  /** APCA au début */
  apcaStart: number;
  /** APCA à la fin */
  apcaEnd: number;
}

// =============================================================================
// Échantillonnage de la courbe
// =============================================================================

/**
 * Obtient les valeurs OKLCH à une position X donnée
 */
export function getOklchAtX(curves: CurveSet, x: number): OklchColor {
  return {
    l: getYAtX(curves.L, x),
    c: getYAtX(curves.C, x),
    h: getYAtX(curves.H, x),
  };
}

/**
 * Calcule l'APCA à une position X donnée
 */
export function getApcaAtX(curves: CurveSet, x: number, referenceColor: string): number {
  const oklch = getOklchAtX(curves, x);
  return calculateApcaFromOklch(oklch, referenceColor);
}

/**
 * Échantillonne la courbe pour les valeurs APCA
 *
 * @param curves - Ensemble des courbes L, C, H
 * @param referenceColor - Couleur de référence HEX
 * @param numSamples - Nombre d'échantillons (défaut: 512)
 * @returns Tableau de points échantillonnés avec APCA
 */
export function sampleCurveForApca(
  curves: CurveSet,
  referenceColor: string,
  numSamples: number = APCA_X_RESOLUTION_SAMPLES
): ApcaSamplePoint[] {
  const samples: ApcaSamplePoint[] = [];

  for (let i = 0; i <= numSamples; i++) {
    const x = i / numSamples;
    const oklch = getOklchAtX(curves, x);
    const apca = calculateApcaFromOklch(oklch, referenceColor);

    samples.push({ x, apca, oklch });
  }

  return samples;
}

/**
 * Trouve la plage APCA atteignable sur la courbe
 *
 * @param samples - Points échantillonnés
 * @returns Plage {min, max} des valeurs APCA
 */
export function findValidApcaRange(samples: ApcaSamplePoint[]): {
  min: number;
  max: number;
  minX: number;
  maxX: number;
} {
  if (samples.length === 0) {
    return { min: 0, max: 0, minX: 0, maxX: 0 };
  }

  let min = Infinity;
  let max = -Infinity;
  let minX = 0;
  let maxX = 0;

  for (const sample of samples) {
    if (sample.apca < min) {
      min = sample.apca;
      minX = sample.x;
    }
    if (sample.apca > max) {
      max = sample.apca;
      maxX = sample.x;
    }
  }

  return { min, max, minX, maxX };
}

// =============================================================================
// Détection des intervalles de croisement
// =============================================================================

/**
 * Trouve les intervalles où l'APCA croise la valeur cible
 *
 * @param samples - Points échantillonnés
 * @param targetApca - Valeur APCA cible
 * @returns Liste des intervalles de croisement
 */
export function findCrossingIntervals(
  samples: ApcaSamplePoint[],
  targetApca: number
): CrossingInterval[] {
  const intervals: CrossingInterval[] = [];

  for (let i = 0; i < samples.length - 1; i++) {
    const current = samples[i];
    const next = samples[i + 1];

    if (!current || !next) continue;

    // Vérifier si la cible est entre les deux valeurs APCA
    const crossesFromBelow = current.apca <= targetApca && next.apca >= targetApca;
    const crossesFromAbove = current.apca >= targetApca && next.apca <= targetApca;

    if (crossesFromBelow || crossesFromAbove) {
      intervals.push({
        xStart: current.x,
        xEnd: next.x,
        apcaStart: current.apca,
        apcaEnd: next.apca,
      });
    }
  }

  return intervals;
}

// =============================================================================
// Détection des segments valides (nouvelle approche)
// =============================================================================

/**
 * Affine une borne de segment par dichotomie
 *
 * @param curves - Ensemble des courbes
 * @param referenceColor - Couleur de référence
 * @param approximateX - Position X approximative de la borne
 * @param targetApca - Valeur APCA cible
 * @param searchDirection - Direction de recherche ('left' pour trouver le début, 'right' pour la fin)
 * @param isPositive - Direction du contraste (true = positif, false = négatif)
 * @param maxIterations - Nombre max d'itérations (défaut: 20)
 * @returns Position X précise de la borne
 */
export function refineBoundary(
  curves: CurveSet,
  referenceColor: string,
  approximateX: number,
  targetApca: number,
  searchDirection: "left" | "right",
  isPositive: boolean,
  maxIterations: number = 20
): number {
  // Définir la zone de recherche autour de l'approximation
  const searchRadius = 0.01; // 1% du domaine
  let low = Math.max(0, approximateX - searchRadius);
  let high = Math.min(1, approximateX + searchRadius);

  // Fonction de condition : est-ce que l'APCA satisfait la contrainte ?
  const satisfiesConstraint = (x: number): boolean => {
    const apca = getApcaAtX(curves, x, referenceColor);
    return isPositive ? apca >= targetApca : apca <= -targetApca;
  };

  for (let i = 0; i < maxIterations; i++) {
    const mid = (low + high) / 2;
    const midSatisfies = satisfiesConstraint(mid);

    if (searchDirection === "left") {
      // Chercher le début du segment (première position satisfaisante)
      // On veut la position la plus à gauche qui satisfait
      if (midSatisfies) {
        high = mid; // Le segment commence à mid ou avant
      } else {
        low = mid; // Le segment commence après mid
      }
    } else {
      // Chercher la fin du segment (dernière position satisfaisante)
      // On veut la position la plus à droite qui satisfait
      if (midSatisfies) {
        low = mid; // Le segment continue jusqu'à mid ou après
      } else {
        high = mid; // Le segment se termine avant mid
      }
    }

    if (high - low < 0.0001) {
      break;
    }
  }

  return searchDirection === "left" ? high : low;
}

/**
 * Trouve les segments où la contrainte APCA est satisfaite
 *
 * @param curves - Ensemble des courbes L, C, H
 * @param referenceColor - Couleur de référence HEX
 * @param targetApca - Valeur APCA cible (valeur absolue)
 * @param isPositive - Direction du contraste (true = positif, false = négatif)
 * @param numSamples - Nombre d'échantillons (défaut: 512)
 * @returns Liste des segments valides
 */
export function findValidSegments(
  curves: CurveSet,
  referenceColor: string,
  targetApca: number,
  isPositive: boolean,
  numSamples: number = APCA_X_RESOLUTION_SAMPLES
): ValidSegment[] {
  const segments: ValidSegment[] = [];

  // Échantillonner la courbe
  const samples = sampleCurveForApca(curves, referenceColor, numSamples);

  // Fonction de condition : est-ce que l'APCA satisfait la contrainte ?
  const satisfiesConstraint = (apca: number): boolean => {
    return isPositive ? apca >= targetApca : apca <= -targetApca;
  };

  // Identifier les zones consécutives où la condition est satisfaite
  let segmentStart: number | null = null;

  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]!;
    const satisfies = satisfiesConstraint(sample.apca);

    if (satisfies && segmentStart === null) {
      // Début d'un nouveau segment
      segmentStart = sample.x;
    } else if (!satisfies && segmentStart !== null) {
      // Fin du segment (le point précédent était le dernier valide)
      const prevSample = samples[i - 1]!;
      segments.push({
        start: segmentStart,
        end: prevSample.x,
      });
      segmentStart = null;
    }
  }

  // Si on termine sur un segment valide
  if (segmentStart !== null) {
    const lastSample = samples[samples.length - 1]!;
    segments.push({
      start: segmentStart,
      end: lastSample.x,
    });
  }

  // Affiner les bornes par dichotomie
  const refinedSegments: ValidSegment[] = [];
  for (const segment of segments) {
    const refinedStart =
      segment.start > 0
        ? refineBoundary(curves, referenceColor, segment.start, targetApca, "left", isPositive)
        : 0;
    const refinedEnd =
      segment.end < 1
        ? refineBoundary(curves, referenceColor, segment.end, targetApca, "right", isPositive)
        : 1;

    // S'assurer que le segment est valide (start < end)
    if (refinedStart < refinedEnd) {
      refinedSegments.push({
        start: refinedStart,
        end: refinedEnd,
      });
    }
  }

  return refinedSegments;
}

/**
 * Calcule l'intersection de deux listes de segments
 *
 * @param segments1 - Première liste de segments
 * @param segments2 - Deuxième liste de segments
 * @returns Liste des segments résultant de l'intersection
 */
export function intersectSegments(
  segments1: ValidSegment[],
  segments2: ValidSegment[]
): ValidSegment[] {
  const intersections: ValidSegment[] = [];

  for (const s1 of segments1) {
    for (const s2 of segments2) {
      const start = Math.max(s1.start, s2.start);
      const end = Math.min(s1.end, s2.end);

      if (start < end) {
        intersections.push({ start, end });
      }
    }
  }

  // Fusionner les segments qui se chevauchent
  if (intersections.length <= 1) {
    return intersections;
  }

  // Trier par position de début
  intersections.sort((a, b) => a.start - b.start);

  const merged: ValidSegment[] = [intersections[0]!];

  for (let i = 1; i < intersections.length; i++) {
    const current = intersections[i]!;
    const last = merged[merged.length - 1]!;

    if (current.start <= last.end) {
      // Les segments se chevauchent, fusionner
      last.end = Math.max(last.end, current.end);
    } else {
      // Pas de chevauchement, ajouter le nouveau segment
      merged.push(current);
    }
  }

  return merged;
}

/**
 * Détermine si deux contraintes sont de même signe
 */
export function areSameSign(c1: ApcaConstraint, c2: ApcaConstraint): boolean {
  return c1.isPositive === c2.isPositive;
}

// =============================================================================
// Logique de positionnement (Phase 2)
// =============================================================================

/**
 * Résultat du positionnement basé sur segments
 */
interface SegmentPositionResult {
  /** Position X calculée */
  x: number;
  /** APCA réellement atteint pour chaque colonne */
  actualApca: [number, number];
  /** Indique si le positionnement est réussi */
  success: boolean;
  /** Message d'erreur si échec */
  errorMessage?: string;
}

/**
 * Positionne le point pour des contraintes de même signe (Cas A)
 *
 * Règles :
 * - Cible = la contrainte la plus restrictive (max pour positives, max absolu pour négatives)
 * - Positionner sur la borne du segment où l'APCA atteint EXACTEMENT cette cible
 * - Si aucun segment ne permet d'atteindre la cible exacte → ERREUR
 *
 * @param segments - Segments où les deux contraintes sont satisfaites (intersection)
 * @param curves - Ensemble des courbes
 * @param columns - Les 2 colonnes de contraintes
 * @param constraints - Les 2 contraintes (de même signe)
 * @param initialX - Position X initiale (pour départager si plusieurs segments)
 * @returns Résultat du positionnement
 */
export function positionForSameSignConstraints(
  segments: ValidSegment[],
  curves: CurveSet,
  columns: [ApcaConstraintColumn, ApcaConstraintColumn],
  constraints: [ApcaConstraint, ApcaConstraint],
  initialX: number
): SegmentPositionResult {
  if (segments.length === 0) {
    return {
      x: initialX,
      actualApca: [
        getApcaAtX(curves, initialX, columns[0].referenceColor),
        getApcaAtX(curves, initialX, columns[1].referenceColor),
      ],
      success: false,
      errorMessage: "Aucun segment valide trouvé",
    };
  }

  const [c1, c2] = constraints;
  const isPositive = c1.isPositive; // Les deux ont le même signe

  // Déterminer la cible la plus restrictive
  // Pour les positives : max(target1, target2) - on veut le contraste le plus élevé
  // Pour les négatives : max(|target1|, |target2|) - même logique avec valeurs absolues
  const mostRestrictiveTarget = Math.max(c1.targetApca, c2.targetApca);

  // Trouver le segment et la borne où l'APCA atteint exactement cette cible
  // On cherche sur les bornes de chaque segment
  type BoundaryCandidate = {
    x: number;
    segmentIndex: number;
    boundaryType: "start" | "end";
    apca1: number;
    apca2: number;
    targetApca: number; // L'APCA de la contrainte la plus restrictive à cette position
    distanceFromTarget: number;
  };

  const candidates: BoundaryCandidate[] = [];

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]!;

    // Évaluer les deux bornes du segment
    for (const boundaryType of ["start", "end"] as const) {
      const x = boundaryType === "start" ? segment.start : segment.end;
      const apca1 = getApcaAtX(curves, x, columns[0].referenceColor);
      const apca2 = getApcaAtX(curves, x, columns[1].referenceColor);

      // L'APCA effectif pour la comparaison (tenant compte du signe)
      const effectiveApca1 = isPositive ? apca1 : -apca1;
      const effectiveApca2 = isPositive ? apca2 : -apca2;

      // Déterminer quelle contrainte est la plus restrictive à cette position
      // Pour les contraintes de même signe, la plus restrictive est celle avec la target la plus haute
      const constraintIndex = c1.targetApca >= c2.targetApca ? 0 : 1;
      const targetApca = constraintIndex === 0 ? effectiveApca1 : effectiveApca2;

      candidates.push({
        x,
        segmentIndex: i,
        boundaryType,
        apca1,
        apca2,
        targetApca,
        distanceFromTarget: Math.abs(targetApca - mostRestrictiveTarget),
      });
    }
  }

  // Trier par proximité à la cible (on veut la borne où APCA ≈ mostRestrictiveTarget)
  candidates.sort((a, b) => a.distanceFromTarget - b.distanceFromTarget);

  // Vérifier si le meilleur candidat atteint la cible exacte (avec tolérance)
  const tolerance = APCA_CONSTRAINT_TOLERANCE;
  const bestCandidate = candidates[0]!;

  if (bestCandidate.distanceFromTarget > tolerance) {
    // Aucune borne n'atteint la cible exacte → ERREUR selon les specs
    // La valeur minimale disponible dans tous les segments est supérieure à la cible
    return {
      x: bestCandidate.x,
      actualApca: [bestCandidate.apca1, bestCandidate.apca2],
      success: false,
      errorMessage: `APCA cible ${mostRestrictiveTarget} non atteignable exactement (meilleur: ${bestCandidate.targetApca.toFixed(1)})`,
    };
  }

  // Filtrer les candidats qui atteignent la cible exacte
  const exactCandidates = candidates.filter((c) => c.distanceFromTarget <= tolerance);

  // S'il y a plusieurs candidats exacts, choisir le plus proche de initialX
  let finalCandidate = exactCandidates[0]!;
  let minDistance = Math.abs(finalCandidate.x - initialX);

  for (const candidate of exactCandidates) {
    const distance = Math.abs(candidate.x - initialX);
    if (distance < minDistance) {
      minDistance = distance;
      finalCandidate = candidate;
    }
  }

  return {
    x: finalCandidate.x,
    actualApca: [finalCandidate.apca1, finalCandidate.apca2],
    success: true,
  };
}

/**
 * Positionne le point pour des contraintes de signes opposés (Cas B)
 *
 * Règles :
 * - Choisir le segment le plus proche de initialX
 * - Positionner au CENTRE du segment : (start + end) / 2
 *
 * @param segments - Segments où les deux contraintes sont satisfaites (intersection)
 * @param curves - Ensemble des courbes
 * @param columns - Les 2 colonnes de contraintes
 * @param initialX - Position X initiale
 * @returns Résultat du positionnement
 */
export function positionForOppositeSignConstraints(
  segments: ValidSegment[],
  curves: CurveSet,
  columns: [ApcaConstraintColumn, ApcaConstraintColumn],
  initialX: number
): SegmentPositionResult {
  if (segments.length === 0) {
    return {
      x: initialX,
      actualApca: [
        getApcaAtX(curves, initialX, columns[0].referenceColor),
        getApcaAtX(curves, initialX, columns[1].referenceColor),
      ],
      success: false,
      errorMessage: "Aucun segment valide trouvé",
    };
  }

  // Trouver le segment le plus proche de initialX
  let closestSegment = segments[0]!;
  let closestDistance = Infinity;

  for (const segment of segments) {
    const segmentCenter = (segment.start + segment.end) / 2;
    const distance = Math.abs(segmentCenter - initialX);

    if (distance < closestDistance) {
      closestDistance = distance;
      closestSegment = segment;
    }
  }

  // Positionner au centre du segment
  const x = (closestSegment.start + closestSegment.end) / 2;
  const apca1 = getApcaAtX(curves, x, columns[0].referenceColor);
  const apca2 = getApcaAtX(curves, x, columns[1].referenceColor);

  return {
    x,
    actualApca: [apca1, apca2],
    success: true,
  };
}

// =============================================================================
// Affinage par dichotomie
// =============================================================================

/**
 * Affine la position X par dichotomie dans un intervalle de croisement
 *
 * @param curves - Ensemble des courbes
 * @param referenceColor - Couleur de référence
 * @param interval - Intervalle de croisement
 * @param targetApca - Valeur APCA cible
 * @param tolerance - Tolérance (défaut: 0.5)
 * @param maxIterations - Nombre max d'itérations (défaut: 20)
 * @returns Position X affinée et APCA réellement atteint
 */
export function refineCrossing(
  curves: CurveSet,
  referenceColor: string,
  interval: CrossingInterval,
  targetApca: number,
  tolerance: number = APCA_CONSTRAINT_TOLERANCE,
  maxIterations: number = 20
): { x: number; actualApca: number } {
  let low = interval.xStart;
  let high = interval.xEnd;

  // Déterminer la direction (APCA croissant ou décroissant avec X)
  const isIncreasing = interval.apcaEnd > interval.apcaStart;

  let bestX = (low + high) / 2;
  let bestApca = getApcaAtX(curves, bestX, referenceColor);
  let bestDiff = Math.abs(bestApca - targetApca);

  for (let i = 0; i < maxIterations; i++) {
    const mid = (low + high) / 2;
    const apca = getApcaAtX(curves, mid, referenceColor);
    const diff = Math.abs(apca - targetApca);

    if (diff < bestDiff) {
      bestX = mid;
      bestApca = apca;
      bestDiff = diff;
    }

    if (diff < tolerance) {
      return { x: mid, actualApca: apca };
    }

    // Ajuster les bornes selon la direction
    if (isIncreasing) {
      if (apca < targetApca) {
        low = mid;
      } else {
        high = mid;
      }
    } else {
      if (apca > targetApca) {
        low = mid;
      } else {
        high = mid;
      }
    }

    // Convergence
    if (high - low < 0.0001) {
      break;
    }
  }

  return { x: bestX, actualApca: bestApca };
}

// =============================================================================
// Résolution de contrainte unique
// =============================================================================

/**
 * Résout la position X pour une contrainte APCA unique
 *
 * @param curves - Ensemble des courbes
 * @param constraint - Contrainte APCA
 * @param column - Colonne de contrainte (contient la couleur de référence)
 * @param initialX - Position X initiale (pour choisir l'intervalle le plus proche)
 * @returns Résultat de la résolution
 */
export function resolveXForSingleConstraint(
  curves: CurveSet,
  constraint: ApcaConstraint,
  column: ApcaConstraintColumn,
  initialX: number
): XConstraintResult {
  const { targetApca, isPositive } = constraint;
  const { referenceColor } = column;

  // Appliquer le signe de la contrainte
  const effectiveTarget = isPositive ? targetApca : -targetApca;
  const absoluteTarget = Math.abs(effectiveTarget);

  // Échantillonner la courbe
  const samples = sampleCurveForApca(curves, referenceColor);

  // Trouver la plage APCA atteignable
  const range = findValidApcaRange(samples);

  // Vérifier si la cible est atteignable
  if (absoluteTarget < range.min || absoluteTarget > range.max) {
    // Contrainte impossible - retourner la position la plus proche de la cible
    const closestX = absoluteTarget <= range.min ? range.minX : range.maxX;
    const closestApca = absoluteTarget <= range.min ? range.min : range.max;

    return {
      x: closestX,
      actualApca: [closestApca, null],
      isSatisfied: false,
      errorMessage: `APCA ${absoluteTarget} hors plage [${range.min.toFixed(1)}, ${range.max.toFixed(1)}]`,
    };
  }

  // Trouver les intervalles de croisement
  const intervals = findCrossingIntervals(samples, absoluteTarget);

  if (intervals.length === 0) {
    // Pas de croisement trouvé (ne devrait pas arriver si la plage est correcte)
    return {
      x: initialX,
      actualApca: [getApcaAtX(curves, initialX, referenceColor), null],
      isSatisfied: false,
      errorMessage: "Aucun croisement trouvé",
    };
  }

  // Choisir l'intervalle le plus proche de la position initiale
  let closestInterval = intervals[0]!;
  let closestDistance = Infinity;

  for (const interval of intervals) {
    const midX = (interval.xStart + interval.xEnd) / 2;
    const distance = Math.abs(midX - initialX);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestInterval = interval;
    }
  }

  // Affiner par dichotomie
  const result = refineCrossing(curves, referenceColor, closestInterval, absoluteTarget);

  const isSatisfied = Math.abs(result.actualApca - absoluteTarget) < APCA_CONSTRAINT_TOLERANCE;

  return {
    x: result.x,
    actualApca: [result.actualApca, null],
    isSatisfied,
    errorMessage: isSatisfied
      ? undefined
      : `APCA ${result.actualApca.toFixed(1)} ≠ ${absoluteTarget}`,
  };
}

// =============================================================================
// Résolution de contraintes duales
// =============================================================================

/**
 * Candidate position that satisfies both constraints (or comes close)
 */
interface DualConstraintCandidate {
  x: number;
  apca1: number;
  apca2: number;
  error1: number;
  error2: number;
  totalError: number;
  satisfiesBoth: boolean;
}

/**
 * Résout la position X pour deux contraintes APCA simultanées
 *
 * Nouvelle approche : on échantillonne densément et on cherche les positions
 * où les DEUX APCA sont proches de leurs cibles respectives.
 *
 * @param curves - Ensemble des courbes
 * @param constraints - Tableau de 2 contraintes APCA
 * @param columns - Tableau des 2 colonnes de contrainte
 * @param initialX - Position X initiale
 * @returns Résultat de la résolution
 */
export function resolveXForDualConstraints(
  curves: CurveSet,
  constraints: [ApcaConstraint, ApcaConstraint],
  columns: [ApcaConstraintColumn, ApcaConstraintColumn],
  initialX: number
): XConstraintResult {
  const [constraint1, constraint2] = constraints;
  const [column1, column2] = columns;

  const target1 = Math.abs(
    constraint1.isPositive ? constraint1.targetApca : -constraint1.targetApca
  );
  const target2 = Math.abs(
    constraint2.isPositive ? constraint2.targetApca : -constraint2.targetApca
  );

  // Vérifier les plages pour chaque contrainte individuellement
  const samples1 = sampleCurveForApca(curves, column1.referenceColor);
  const samples2 = sampleCurveForApca(curves, column2.referenceColor);

  const range1 = findValidApcaRange(samples1);
  const range2 = findValidApcaRange(samples2);

  const inRange1 = target1 >= range1.min && target1 <= range1.max;
  const inRange2 = target2 >= range2.min && target2 <= range2.max;

  if (!inRange1 || !inRange2) {
    const errorParts: string[] = [];
    if (!inRange1) {
      errorParts.push(
        `Col 1: ${target1} hors [${range1.min.toFixed(1)}, ${range1.max.toFixed(1)}]`
      );
    }
    if (!inRange2) {
      errorParts.push(
        `Col 2: ${target2} hors [${range2.min.toFixed(1)}, ${range2.max.toFixed(1)}]`
      );
    }

    return {
      x: initialX,
      actualApca: [
        getApcaAtX(curves, initialX, column1.referenceColor),
        getApcaAtX(curves, initialX, column2.referenceColor),
      ],
      isSatisfied: false,
      errorMessage: errorParts.join(" | "),
    };
  }

  // Phase 1: Trouver tous les candidats qui satisfont les deux contraintes
  // ou qui s'en approchent le plus
  const candidates: DualConstraintCandidate[] = [];
  const tolerance = APCA_CONSTRAINT_TOLERANCE;

  for (let i = 0; i < samples1.length; i++) {
    const sample1 = samples1[i];
    const sample2 = samples2[i];
    if (!sample1 || !sample2) continue;

    const error1 = Math.abs(sample1.apca - target1);
    const error2 = Math.abs(sample2.apca - target2);
    const totalError = error1 + error2;
    const satisfiesBoth = error1 < tolerance && error2 < tolerance;

    candidates.push({
      x: sample1.x,
      apca1: sample1.apca,
      apca2: sample2.apca,
      error1,
      error2,
      totalError,
      satisfiesBoth,
    });
  }

  // Phase 2: Filtrer les candidats qui satisfont les deux contraintes
  const validCandidates = candidates.filter((c) => c.satisfiesBoth);

  if (validCandidates.length > 0) {
    // Choisir le candidat le plus proche de la position initiale
    let bestCandidate = validCandidates[0]!;
    let bestDistance = Math.abs(bestCandidate.x - initialX);

    for (const candidate of validCandidates) {
      const distance = Math.abs(candidate.x - initialX);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestCandidate = candidate;
      }
    }

    // Affiner par dichotomie autour du meilleur candidat
    const refined = refineDualConstraintLocal(curves, columns, bestCandidate.x, target1, target2);

    return {
      x: refined.x,
      actualApca: [refined.apca1, refined.apca2],
      isSatisfied: true,
    };
  }

  // Phase 3: Aucun candidat parfait - chercher le meilleur compromis
  // Trier par erreur totale croissante
  candidates.sort((a, b) => a.totalError - b.totalError);

  // Prendre les meilleurs candidats (erreur totale minimale)
  const bestCandidates = candidates.filter(
    (c) => c.totalError < candidates[0]!.totalError + tolerance * 2
  );

  // Parmi ceux-ci, choisir le plus proche de la position initiale
  let bestCandidate = bestCandidates[0]!;
  let bestDistance = Math.abs(bestCandidate.x - initialX);

  for (const candidate of bestCandidates) {
    const distance = Math.abs(candidate.x - initialX);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestCandidate = candidate;
    }
  }

  // Affiner localement
  const refined = refineDualConstraintLocal(curves, columns, bestCandidate.x, target1, target2);

  const finalError1 = Math.abs(refined.apca1 - target1);
  const finalError2 = Math.abs(refined.apca2 - target2);
  const isSatisfied = finalError1 < tolerance && finalError2 < tolerance;

  return {
    x: refined.x,
    actualApca: [refined.apca1, refined.apca2],
    isSatisfied,
    errorMessage: isSatisfied
      ? undefined
      : `APCA1: ${refined.apca1.toFixed(1)} (cible: ${target1}), APCA2: ${refined.apca2.toFixed(1)} (cible: ${target2})`,
  };
}

/**
 * Affine localement la position pour minimiser l'erreur totale des deux contraintes
 * Utilise une recherche locale autour de la position donnée
 */
function refineDualConstraintLocal(
  curves: CurveSet,
  columns: [ApcaConstraintColumn, ApcaConstraintColumn],
  centerX: number,
  target1: number,
  target2: number,
  radius: number = 0.02,
  numSamples: number = 100
): { x: number; apca1: number; apca2: number } {
  const xStart = Math.max(0, centerX - radius);
  const xEnd = Math.min(1, centerX + radius);

  let bestX = centerX;
  let bestApca1 = getApcaAtX(curves, centerX, columns[0].referenceColor);
  let bestApca2 = getApcaAtX(curves, centerX, columns[1].referenceColor);
  let bestError = Math.abs(bestApca1 - target1) + Math.abs(bestApca2 - target2);

  for (let i = 0; i <= numSamples; i++) {
    const x = xStart + (i / numSamples) * (xEnd - xStart);
    const apca1 = getApcaAtX(curves, x, columns[0].referenceColor);
    const apca2 = getApcaAtX(curves, x, columns[1].referenceColor);
    const error = Math.abs(apca1 - target1) + Math.abs(apca2 - target2);

    if (error < bestError) {
      bestX = x;
      bestApca1 = apca1;
      bestApca2 = apca2;
      bestError = error;
    }
  }

  return { x: bestX, apca1: bestApca1, apca2: bestApca2 };
}

// =============================================================================
// API principale
// =============================================================================

/**
 * Résout les contraintes APCA pour une couleur
 *
 * @param curves - Ensemble des courbes L, C, H
 * @param constraints - Contraintes APCA (1 ou 2)
 * @param columns - Colonnes de contraintes correspondantes
 * @param initialX - Position X initiale (pour choisir l'intervalle le plus proche)
 * @returns Résultat de la résolution
 */
export function resolveXConstraints(
  curves: CurveSet,
  constraints: ApcaConstraint[],
  columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null],
  initialX: number
): XConstraintResult {
  // Filtrer les contraintes valides (colonne présente)
  const validConstraints = constraints.filter((c) => columns[c.columnId] !== null);

  if (validConstraints.length === 0) {
    // Pas de contrainte - retourner la position initiale
    return {
      x: initialX,
      actualApca: [null, null],
      isSatisfied: true,
    };
  }

  if (validConstraints.length === 1) {
    const constraint = validConstraints[0]!;
    const column = columns[constraint.columnId]!;
    return resolveXForSingleConstraint(curves, constraint, column, initialX);
  }

  // 2 contraintes
  const constraint1 = validConstraints.find((c) => c.columnId === 0);
  const constraint2 = validConstraints.find((c) => c.columnId === 1);

  if (!constraint1 || !constraint2 || !columns[0] || !columns[1]) {
    // Fallback vers contrainte unique si une colonne manque
    const constraint = constraint1 ?? constraint2!;
    const column = columns[constraint.columnId]!;
    return resolveXForSingleConstraint(curves, constraint, column, initialX);
  }

  return resolveXForDualConstraints(
    curves,
    [constraint1, constraint2],
    [columns[0], columns[1]],
    initialX
  );
}

/**
 * Vérifie si une valeur APCA est atteignable sur les courbes
 */
export function isApcaReachableOnCurves(
  curves: CurveSet,
  targetApca: number,
  referenceColor: string
): { reachable: boolean; range: { min: number; max: number } } {
  const samples = sampleCurveForApca(curves, referenceColor);
  const range = findValidApcaRange(samples);

  return {
    reachable: targetApca >= range.min && targetApca <= range.max,
    range: { min: range.min, max: range.max },
  };
}

// =============================================================================
// API principale v2 - Approche par segments
// =============================================================================

/**
 * Résout les contraintes APCA en utilisant l'approche par segments
 *
 * Cette nouvelle API :
 * - Utilise l'inégalité (APCA >= cible) au lieu de l'égalité
 * - Retourne les segments valides pour la visualisation UI
 * - Applique des règles de positionnement différentes selon le cas :
 *   - Cas A (même signe) : positionner sur la borne à la valeur exacte
 *   - Cas B (signes opposés) : centrer dans le segment le plus proche
 *
 * @param curves - Ensemble des courbes L, C, H
 * @param constraints - Contraintes APCA (0, 1 ou 2)
 * @param columns - Colonnes de contraintes correspondantes
 * @param initialX - Position X initiale
 * @returns Résultat avec position, APCA atteints et segments valides
 */
export function resolveXConstraintsWithSegments(
  curves: CurveSet,
  constraints: ApcaConstraint[],
  columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null],
  initialX: number
): XConstraintResult {
  // Filtrer les contraintes valides (colonne présente)
  const validConstraints = constraints.filter((c) => columns[c.columnId] !== null);

  // Cas 0 : Pas de contrainte
  if (validConstraints.length === 0) {
    return {
      x: initialX,
      actualApca: [null, null],
      isSatisfied: true,
      validSegments: [{ start: 0, end: 1 }],
    };
  }

  // Cas 1 : Une seule contrainte
  if (validConstraints.length === 1) {
    const constraint = validConstraints[0]!;
    const column = columns[constraint.columnId]!;

    // Trouver les segments valides
    const segments = findValidSegments(
      curves,
      column.referenceColor,
      constraint.targetApca,
      constraint.isPositive
    );

    if (segments.length === 0) {
      // Aucun segment valide - contrainte impossible
      const samples = sampleCurveForApca(curves, column.referenceColor);
      const range = findValidApcaRange(samples);

      return {
        x: initialX,
        actualApca: [
          constraint.columnId === 0 ? getApcaAtX(curves, initialX, column.referenceColor) : null,
          constraint.columnId === 1 ? getApcaAtX(curves, initialX, column.referenceColor) : null,
        ],
        isSatisfied: false,
        errorMessage: `APCA ${constraint.targetApca} hors plage [${range.min.toFixed(1)}, ${range.max.toFixed(1)}]`,
        validSegments: [],
      };
    }

    // Trouver le segment le plus proche de initialX
    let closestSegment = segments[0]!;
    let closestDistance = Infinity;

    for (const segment of segments) {
      const segmentCenter = (segment.start + segment.end) / 2;
      const distance = Math.abs(segmentCenter - initialX);

      if (distance < closestDistance) {
        closestDistance = distance;
        closestSegment = segment;
      }
    }

    // Positionner sur la borne la plus proche de initialX
    const distanceToStart = Math.abs(closestSegment.start - initialX);
    const distanceToEnd = Math.abs(closestSegment.end - initialX);
    const x = distanceToStart <= distanceToEnd ? closestSegment.start : closestSegment.end;

    const apca = getApcaAtX(curves, x, column.referenceColor);

    return {
      x,
      actualApca: [
        constraint.columnId === 0 ? apca : null,
        constraint.columnId === 1 ? apca : null,
      ],
      isSatisfied: true,
      validSegments: segments,
    };
  }

  // Cas 2 : Deux contraintes
  const constraint1 = validConstraints.find((c) => c.columnId === 0);
  const constraint2 = validConstraints.find((c) => c.columnId === 1);

  if (!constraint1 || !constraint2 || !columns[0] || !columns[1]) {
    // Fallback vers contrainte unique si une colonne manque
    const constraint = constraint1 ?? constraint2!;
    const column = columns[constraint.columnId]!;

    const segments = findValidSegments(
      curves,
      column.referenceColor,
      constraint.targetApca,
      constraint.isPositive
    );

    if (segments.length === 0) {
      return {
        x: initialX,
        actualApca: [
          constraint.columnId === 0 ? getApcaAtX(curves, initialX, column.referenceColor) : null,
          constraint.columnId === 1 ? getApcaAtX(curves, initialX, column.referenceColor) : null,
        ],
        isSatisfied: false,
        errorMessage: "Contrainte impossible",
        validSegments: [],
      };
    }

    // Même logique que pour une seule contrainte
    let closestSegment = segments[0]!;
    let closestDistance = Infinity;

    for (const segment of segments) {
      const segmentCenter = (segment.start + segment.end) / 2;
      const distance = Math.abs(segmentCenter - initialX);

      if (distance < closestDistance) {
        closestDistance = distance;
        closestSegment = segment;
      }
    }

    const distanceToStart = Math.abs(closestSegment.start - initialX);
    const distanceToEnd = Math.abs(closestSegment.end - initialX);
    const x = distanceToStart <= distanceToEnd ? closestSegment.start : closestSegment.end;

    const apca = getApcaAtX(curves, x, column.referenceColor);

    return {
      x,
      actualApca: [
        constraint.columnId === 0 ? apca : null,
        constraint.columnId === 1 ? apca : null,
      ],
      isSatisfied: true,
      validSegments: segments,
    };
  }

  // Trouver les segments valides pour chaque contrainte
  const segments1 = findValidSegments(
    curves,
    columns[0].referenceColor,
    constraint1.targetApca,
    constraint1.isPositive
  );

  const segments2 = findValidSegments(
    curves,
    columns[1].referenceColor,
    constraint2.targetApca,
    constraint2.isPositive
  );

  // Calculer l'intersection des segments
  const intersectedSegments = intersectSegments(segments1, segments2);

  if (intersectedSegments.length === 0) {
    // Pas d'intersection - les contraintes sont incompatibles
    return {
      x: initialX,
      actualApca: [
        getApcaAtX(curves, initialX, columns[0].referenceColor),
        getApcaAtX(curves, initialX, columns[1].referenceColor),
      ],
      isSatisfied: false,
      errorMessage: "Contraintes incompatibles : aucune zone valide",
      validSegments: [],
    };
  }

  // Appliquer la règle de positionnement selon les signes
  if (areSameSign(constraint1, constraint2)) {
    // Cas A : Même signe → positionner sur la borne à la valeur exacte
    const result = positionForSameSignConstraints(
      intersectedSegments,
      curves,
      [columns[0], columns[1]],
      [constraint1, constraint2],
      initialX
    );

    return {
      x: result.x,
      actualApca: result.actualApca,
      isSatisfied: result.success,
      errorMessage: result.errorMessage,
      validSegments: intersectedSegments,
    };
  } else {
    // Cas B : Signes opposés → centrer dans le segment le plus proche
    const result = positionForOppositeSignConstraints(
      intersectedSegments,
      curves,
      [columns[0], columns[1]],
      initialX
    );

    return {
      x: result.x,
      actualApca: result.actualApca,
      isSatisfied: result.success,
      errorMessage: result.errorMessage,
      validSegments: intersectedSegments,
    };
  }
}
