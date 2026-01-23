/**
 * Utilitaires mathématiques pour les courbes de Bézier
 */

import type {
  ControlPoint,
  BezierCurve,
  Point2D,
  ComponentLimits,
  ColorDefinition,
} from "../types";
import { COMPONENT_LIMITS } from "../constants";

// =============================================================================
// Évaluation de courbes de Bézier cubiques
// =============================================================================

/**
 * Évalue un segment de Bézier cubique à la position t
 * Formule : B(t) = (1-t)³P0 + 3(1-t)²tC0 + 3(1-t)t²C1 + t³P1
 *
 * @param t - Position sur la courbe (0-1)
 * @param p0 - Point de départ
 * @param c0 - Premier point de contrôle (poignée de p0)
 * @param c1 - Deuxième point de contrôle (poignée de p1)
 * @param p1 - Point d'arrivée
 * @returns Point sur la courbe à la position t
 */
export function evaluateCubicBezier(
  t: number,
  p0: Point2D,
  c0: Point2D,
  c1: Point2D,
  p1: Point2D
): Point2D {
  const t2 = t * t;
  const t3 = t2 * t;
  const mt = 1 - t;
  const mt2 = mt * mt;
  const mt3 = mt2 * mt;

  return {
    x: mt3 * p0.x + 3 * mt2 * t * c0.x + 3 * mt * t2 * c1.x + t3 * p1.x,
    y: mt3 * p0.y + 3 * mt2 * t * c0.y + 3 * mt * t2 * c1.y + t3 * p1.y,
  };
}

/**
 * Calcule les points de contrôle absolus à partir d'un ControlPoint
 */
export function getAbsoluteHandles(cp: ControlPoint): { handleIn: Point2D; handleOut: Point2D } {
  return {
    handleIn: {
      x: cp.position.x + cp.handleIn.x,
      y: cp.position.y + cp.handleIn.y,
    },
    handleOut: {
      x: cp.position.x + cp.handleOut.x,
      y: cp.position.y + cp.handleOut.y,
    },
  };
}

/**
 * Évalue une courbe de Bézier complète à une position X normalisée
 * Gère les courbes avec 2 ou 3 points de contrôle
 *
 * @param curve - Courbe de Bézier
 * @param x - Position X normalisée (0-1)
 * @returns Valeur Y à cette position
 */
export function getYAtX(curve: BezierCurve, x: number): number {
  const { controlPoints } = curve;

  if (controlPoints.length < 2) {
    return 0;
  }

  // Clamp x entre 0 et 1
  const clampedX = Math.max(0, Math.min(1, x));

  // Trouver dans quel segment se trouve x
  const segmentIndex = findSegmentIndex(controlPoints, clampedX);
  const cp0 = controlPoints[segmentIndex];
  const cp1 = controlPoints[segmentIndex + 1];

  // Vérification de sécurité (ne devrait jamais arriver avec une courbe valide)
  if (!cp0 || !cp1) {
    return 0;
  }

  // Calculer t local pour ce segment
  const segmentStartX = cp0.position.x;
  const segmentEndX = cp1.position.x;
  const segmentWidth = segmentEndX - segmentStartX;

  // Éviter la division par zéro
  if (segmentWidth === 0) {
    return cp0.position.y;
  }

  // Position relative dans le segment (0-1)
  const localX = (clampedX - segmentStartX) / segmentWidth;

  // Calculer les points de contrôle absolus
  const handles0 = getAbsoluteHandles(cp0);
  const handles1 = getAbsoluteHandles(cp1);

  // Trouver t tel que B(t).x = clampedX
  // On utilise la recherche par bissection car la courbe est monotone en X
  const t = findTForX(
    localX,
    { x: 0, y: cp0.position.y },
    { x: (handles0.handleOut.x - segmentStartX) / segmentWidth, y: handles0.handleOut.y },
    { x: (handles1.handleIn.x - segmentStartX) / segmentWidth, y: handles1.handleIn.y },
    { x: 1, y: cp1.position.y }
  );

  // Évaluer la courbe à t
  const point = evaluateCubicBezier(
    t,
    cp0.position,
    handles0.handleOut,
    handles1.handleIn,
    cp1.position
  );

  return point.y;
}

/**
 * Trouve l'index du segment contenant la position x
 */
function findSegmentIndex(controlPoints: ControlPoint[], x: number): number {
  for (let i = 0; i < controlPoints.length - 1; i++) {
    const nextPoint = controlPoints[i + 1];
    if (nextPoint && x <= nextPoint.position.x) {
      return i;
    }
  }
  return Math.max(0, controlPoints.length - 2);
}

/**
 * Trouve le paramètre t pour une position x donnée dans un segment normalisé
 * Utilise la méthode de Newton-Raphson avec fallback sur bissection
 */
function findTForX(
  targetX: number,
  p0: Point2D,
  c0: Point2D,
  c1: Point2D,
  p1: Point2D,
  tolerance: number = 0.0001,
  maxIterations: number = 20
): number {
  // Newton-Raphson pour plus de précision
  let t = targetX; // Bonne estimation initiale pour les courbes proches de linéaires

  for (let i = 0; i < maxIterations; i++) {
    const point = evaluateCubicBezier(t, p0, c0, c1, p1);
    const error = point.x - targetX;

    if (Math.abs(error) < tolerance) {
      return t;
    }

    // Dérivée de la courbe en x
    const derivative = bezierDerivativeX(t, p0, c0, c1, p1);

    if (Math.abs(derivative) < 0.0001) {
      // Fallback sur bissection si la dérivée est trop petite
      break;
    }

    t = t - error / derivative;
    t = Math.max(0, Math.min(1, t));
  }

  // Fallback: bissection
  return findTForXBisection(targetX, p0, c0, c1, p1, tolerance);
}

/**
 * Dérivée de la courbe de Bézier en x par rapport à t
 */
function bezierDerivativeX(t: number, p0: Point2D, c0: Point2D, c1: Point2D, p1: Point2D): number {
  const mt = 1 - t;
  return 3 * mt * mt * (c0.x - p0.x) + 6 * mt * t * (c1.x - c0.x) + 3 * t * t * (p1.x - c1.x);
}

/**
 * Recherche par bissection du paramètre t
 */
function findTForXBisection(
  targetX: number,
  p0: Point2D,
  c0: Point2D,
  c1: Point2D,
  p1: Point2D,
  tolerance: number = 0.0001
): number {
  let low = 0;
  let high = 1;

  while (high - low > tolerance) {
    const mid = (low + high) / 2;
    const point = evaluateCubicBezier(mid, p0, c0, c1, p1);

    if (point.x < targetX) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return (low + high) / 2;
}

// =============================================================================
// Génération de path SVG
// =============================================================================

/**
 * Génère le path SVG pour une courbe de Bézier
 *
 * @param curve - Courbe de Bézier
 * @param scaleX - Fonction de conversion X vers coordonnées SVG
 * @param scaleY - Fonction de conversion Y vers coordonnées SVG
 * @returns Chaîne de path SVG
 */
export function generateCurvePath(
  curve: BezierCurve,
  scaleX: (x: number) => number,
  scaleY: (y: number) => number
): string {
  const { controlPoints } = curve;

  if (controlPoints.length < 2) {
    return "";
  }

  const firstPoint = controlPoints[0];
  if (!firstPoint) {
    return "";
  }

  let path = `M ${scaleX(firstPoint.position.x)} ${scaleY(firstPoint.position.y)}`;

  for (let i = 0; i < controlPoints.length - 1; i++) {
    const cp0 = controlPoints[i];
    const cp1 = controlPoints[i + 1];

    if (!cp0 || !cp1) {
      continue;
    }

    const handles0 = getAbsoluteHandles(cp0);
    const handles1 = getAbsoluteHandles(cp1);

    path += ` C ${scaleX(handles0.handleOut.x)} ${scaleY(handles0.handleOut.y)},`;
    path += ` ${scaleX(handles1.handleIn.x)} ${scaleY(handles1.handleIn.y)},`;
    path += ` ${scaleX(cp1.position.x)} ${scaleY(cp1.position.y)}`;
  }

  return path;
}

/**
 * Échantillonne une courbe à N points pour le rendu
 *
 * @param curve - Courbe de Bézier
 * @param numSamples - Nombre de points à échantillonner
 * @returns Tableau de points {x, y}
 */
export function sampleCurve(curve: BezierCurve, numSamples: number = 100): Point2D[] {
  const points: Point2D[] = [];

  for (let i = 0; i <= numSamples; i++) {
    const x = i / numSamples;
    const y = getYAtX(curve, x);
    points.push({ x, y });
  }

  return points;
}

// =============================================================================
// Validation et contraintes
// =============================================================================

/**
 * Contraint une valeur aux limites d'une composante
 */
export function clampToLimits(value: number, limits: ComponentLimits): number {
  return Math.max(limits.min, Math.min(limits.max, value));
}

/**
 * Arrondit une valeur à la précision spécifiée
 */
export function roundToPrecision(value: number, precision: number): number {
  const factor = Math.pow(10, precision);
  return Math.round(value * factor) / factor;
}

/**
 * Calcule la dérivée en X d'un segment de Bézier cubique à la position t
 * dx/dt = 3(1-t)²(C0.x - P0.x) + 6(1-t)t(C1.x - C0.x) + 3t²(P1.x - C1.x)
 */
function bezierDerivativeXForMonotone(
  t: number,
  p0x: number,
  c0x: number,
  c1x: number,
  p1x: number
): number {
  const mt = 1 - t;
  return 3 * mt * mt * (c0x - p0x) + 6 * mt * t * (c1x - c0x) + 3 * t * t * (p1x - c1x);
}

/**
 * Vérifie si un segment de Bézier cubique est monotone en X
 * (la dérivée en X reste positive pour tout t dans [0, 1])
 */
export function isSegmentMonotoneInX(
  p0x: number,
  c0x: number,
  c1x: number,
  p1x: number,
  numSamples: number = 20
): boolean {
  // Vérifications rapides des conditions nécessaires
  // La poignée de sortie doit aller vers la droite (ou être au même endroit)
  if (c0x < p0x) return false;
  // La poignée d'entrée doit venir de la gauche (ou être au même endroit)
  if (c1x > p1x) return false;

  // Échantillonner la dérivée pour vérifier qu'elle reste positive
  for (let i = 0; i <= numSamples; i++) {
    const t = i / numSamples;
    const dx = bezierDerivativeXForMonotone(t, p0x, c0x, c1x, p1x);
    if (dx < -0.0001) {
      // Petite tolérance pour les erreurs numériques
      return false;
    }
  }

  return true;
}

/**
 * Vérifie si une courbe de Bézier complète est monotone en X (pas de boucles)
 *
 * @param curve - Courbe à vérifier
 * @returns true si la courbe est monotone en X
 */
export function isCurveMonotoneInX(curve: BezierCurve): boolean {
  const { controlPoints } = curve;

  if (controlPoints.length < 2) {
    return true;
  }

  // Vérifier chaque segment
  for (let i = 0; i < controlPoints.length - 1; i++) {
    const cp0 = controlPoints[i];
    const cp1 = controlPoints[i + 1];

    if (!cp0 || !cp1) continue;

    const handles0 = getAbsoluteHandles(cp0);
    const handles1 = getAbsoluteHandles(cp1);

    const isMonotone = isSegmentMonotoneInX(
      cp0.position.x,
      handles0.handleOut.x,
      handles1.handleIn.x,
      cp1.position.x
    );

    if (!isMonotone) {
      return false;
    }
  }

  return true;
}

/**
 * Vérifie si une courbe reste dans les limites X [0, 1]
 *
 * @param curve - Courbe à vérifier
 * @param numSamples - Nombre de points à vérifier par segment
 * @returns true si la courbe reste dans [0, 1] en X
 */
export function isCurveWithinXLimits(curve: BezierCurve, numSamples: number = 30): boolean {
  const { controlPoints } = curve;

  if (controlPoints.length < 2) {
    return true;
  }

  // Vérifier chaque segment
  for (let i = 0; i < controlPoints.length - 1; i++) {
    const cp0 = controlPoints[i];
    const cp1 = controlPoints[i + 1];

    if (!cp0 || !cp1) continue;

    const handles0 = getAbsoluteHandles(cp0);
    const handles1 = getAbsoluteHandles(cp1);

    // Échantillonner le segment pour vérifier les limites X
    for (let j = 0; j <= numSamples; j++) {
      const t = j / numSamples;
      const point = evaluateCubicBezier(
        t,
        cp0.position,
        handles0.handleOut,
        handles1.handleIn,
        cp1.position
      );

      if (point.x < 0 || point.x > 1) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Vérifie si une courbe reste dans les limites Y pour toute la plage X
 *
 * @param curve - Courbe à vérifier
 * @param limits - Limites de la composante
 * @param numSamples - Nombre de points à vérifier
 * @returns true si la courbe est valide
 */
export function isCurveWithinYLimits(
  curve: BezierCurve,
  limits: ComponentLimits,
  numSamples: number = 50
): boolean {
  for (let i = 0; i <= numSamples; i++) {
    const x = i / numSamples;
    const y = getYAtX(curve, x);

    if (y < limits.min || y > limits.max) {
      return false;
    }
  }

  return true;
}

/**
 * Vérifie si une courbe est valide (dans les limites Y, dans les limites X, et monotone)
 *
 * @param curve - Courbe à vérifier
 * @param limits - Limites de la composante (pour Y)
 * @param numSamples - Nombre de points à vérifier
 * @returns true si la courbe est valide
 */
export function isCurveWithinLimits(
  curve: BezierCurve,
  limits: ComponentLimits,
  numSamples: number = 50
): boolean {
  // Vérifier la monotonie en X (pas de boucles)
  if (!isCurveMonotoneInX(curve)) {
    return false;
  }

  // Vérifier les limites X [0, 1]
  if (!isCurveWithinXLimits(curve, numSamples)) {
    return false;
  }

  // Vérifier les limites Y
  if (!isCurveWithinYLimits(curve, limits, numSamples)) {
    return false;
  }

  return true;
}

/**
 * Calcule les ajustements nécessaires aux poignées voisines pour maintenir la monotonie
 * Ne pousse que si nécessaire pour éviter les boucles (non-monotonie), pas pour éviter
 * que les poignées se croisent ou que plusieurs points aient le même X.
 *
 * @param curve - Courbe actuelle
 * @param pointIndex - Index du point de contrôle
 * @param handleType - Type de poignée ("in" ou "out")
 * @param newHandle - Nouvelle position souhaitée de la poignée
 * @returns Les ajustements à appliquer aux autres poignées, ou null si pas nécessaire
 */
export function calculateHandlePushForMonotonicity(
  curve: BezierCurve,
  pointIndex: number,
  handleType: "in" | "out",
  newHandle: { x: number; y: number }
): { pointIndex: number; handleType: "in" | "out"; newHandle: { x: number; y: number } }[] | null {
  const { controlPoints } = curve;
  const point = controlPoints[pointIndex];

  if (!point) return null;

  const adjustments: {
    pointIndex: number;
    handleType: "in" | "out";
    newHandle: { x: number; y: number };
  }[] = [];

  const isFirstPoint = pointIndex === 0;
  const isLastPoint = pointIndex === controlPoints.length - 1;

  // Calculer la poignée opposée avec symétrie (comme dans le store)
  const isEndPoint = isFirstPoint || isLastPoint;
  let oppositeHandle: { x: number; y: number };
  if (isEndPoint) {
    // Points aux extrémités : pas de symétrie nécessaire
    oppositeHandle = handleType === "in" ? point.handleOut : point.handleIn;
  } else {
    // Points intermédiaires : symétrie en direction
    const normalizedLength = Math.sqrt(newHandle.x * newHandle.x + newHandle.y * newHandle.y);
    if (normalizedLength === 0) {
      oppositeHandle = handleType === "in" ? point.handleOut : point.handleIn;
    } else {
      const oppositeLength = Math.sqrt(
        (handleType === "in" ? point.handleOut.x : point.handleIn.x) ** 2 +
          (handleType === "in" ? point.handleOut.y : point.handleIn.y) ** 2
      );
      const dirX = newHandle.x / normalizedLength;
      const dirY = newHandle.y / normalizedLength;
      oppositeHandle = {
        x: -dirX * oppositeLength,
        y: -dirY * oppositeLength,
      };
    }
  }

  // Position absolue de la nouvelle poignée
  const newHandleAbsX = point.position.x + newHandle.x;
  const oppositeHandleAbsX = point.position.x + oppositeHandle.x;

  if (handleType === "out") {
    // On déplace handleOut - vérifier le segment suivant [point, nextPoint]
    if (!isLastPoint) {
      const nextPoint = controlPoints[pointIndex + 1];
      if (nextPoint) {
        // Ignorer si les points ont le même X (pas de push dans ce cas)
        if (Math.abs(point.position.x - nextPoint.position.x) < 1e-6) {
          // Pas de push pour les points au même X
        } else {
          // Construire le segment avec la nouvelle poignée
          const testSegmentMonotone = isSegmentMonotoneInX(
            point.position.x,
            newHandleAbsX,
            nextPoint.position.x + nextPoint.handleIn.x,
            nextPoint.position.x
          );

          if (!testSegmentMonotone) {
            // Le segment n'est plus monotone, il faut ajuster handleIn du point suivant
            // Recherche binaire pour trouver le x minimal de handleIn qui restaure la monotonie
            const currentHandleInX = nextPoint.handleIn.x;
            let minX = currentHandleInX;
            let maxX = 0; // handleIn.x doit être <= 0
            let validX = currentHandleInX;

            // Si le segment est déjà non-monotone avec la poignée actuelle, on ne peut rien faire
            const currentSegmentMonotone = isSegmentMonotoneInX(
              point.position.x,
              point.position.x + point.handleOut.x,
              nextPoint.position.x + currentHandleInX,
              nextPoint.position.x
            );

            if (currentSegmentMonotone) {
              // Recherche binaire pour trouver le x qui restaure la monotonie
              for (let i = 0; i < 20; i++) {
                const testX = (minX + maxX) / 2;
                const testHandleInAbsX = nextPoint.position.x + testX;

                const isMonotone = isSegmentMonotoneInX(
                  point.position.x,
                  newHandleAbsX,
                  testHandleInAbsX,
                  nextPoint.position.x
                );

                if (isMonotone) {
                  validX = testX;
                  maxX = testX; // Chercher plus proche de 0
                } else {
                  minX = testX; // Chercher plus loin de 0
                }

                if (Math.abs(maxX - minX) < 1e-6) break;
              }

              // Vérifier que la solution trouvée est valide (handleIn.x <= 0)
              if (validX <= 0) {
                adjustments.push({
                  pointIndex: pointIndex + 1,
                  handleType: "in",
                  newHandle: { x: validX, y: nextPoint.handleIn.y },
                });
              }
            }
          }
        }
      }
    }

    // Vérifier aussi le segment précédent si handleIn (symétrique) affecte [prevPoint, point]
    if (!isFirstPoint) {
      const prevPoint = controlPoints[pointIndex - 1];
      if (prevPoint) {
        // Ignorer si les points ont le même X
        if (Math.abs(prevPoint.position.x - point.position.x) < 1e-6) {
          // Pas de push pour les points au même X
        } else {
          const testSegmentMonotone = isSegmentMonotoneInX(
            prevPoint.position.x,
            prevPoint.position.x + prevPoint.handleOut.x,
            oppositeHandleAbsX,
            point.position.x
          );

          if (!testSegmentMonotone) {
            // Ajuster handleOut du point précédent
            const currentHandleOutX = prevPoint.handleOut.x;
            let minX = 0; // handleOut.x doit être >= 0
            let maxX = currentHandleOutX;
            let validX = currentHandleOutX;

            const currentSegmentMonotone = isSegmentMonotoneInX(
              prevPoint.position.x,
              prevPoint.position.x + currentHandleOutX,
              point.position.x + point.handleIn.x,
              point.position.x
            );

            if (currentSegmentMonotone) {
              for (let i = 0; i < 20; i++) {
                const testX = (minX + maxX) / 2;
                const testHandleOutAbsX = prevPoint.position.x + testX;

                const isMonotone = isSegmentMonotoneInX(
                  prevPoint.position.x,
                  testHandleOutAbsX,
                  oppositeHandleAbsX,
                  point.position.x
                );

                if (isMonotone) {
                  validX = testX;
                  minX = testX; // Chercher plus proche de 0
                } else {
                  maxX = testX; // Chercher plus loin de 0
                }

                if (Math.abs(maxX - minX) < 1e-6) break;
              }

              if (validX >= 0) {
                adjustments.push({
                  pointIndex: pointIndex - 1,
                  handleType: "out",
                  newHandle: { x: validX, y: prevPoint.handleOut.y },
                });
              }
            }
          }
        }
      }
    }
  } else {
    // On déplace handleIn - vérifier le segment précédent [prevPoint, point]
    if (!isFirstPoint) {
      const prevPoint = controlPoints[pointIndex - 1];
      if (prevPoint) {
        // Ignorer si les points ont le même X
        if (Math.abs(prevPoint.position.x - point.position.x) < 1e-6) {
          // Pas de push pour les points au même X
        } else {
          const testSegmentMonotone = isSegmentMonotoneInX(
            prevPoint.position.x,
            prevPoint.position.x + prevPoint.handleOut.x,
            newHandleAbsX,
            point.position.x
          );

          if (!testSegmentMonotone) {
            // Ajuster handleOut du point précédent
            const currentHandleOutX = prevPoint.handleOut.x;
            let minX = 0;
            let maxX = currentHandleOutX;
            let validX = currentHandleOutX;

            const currentSegmentMonotone = isSegmentMonotoneInX(
              prevPoint.position.x,
              prevPoint.position.x + currentHandleOutX,
              point.position.x + point.handleIn.x,
              point.position.x
            );

            if (currentSegmentMonotone) {
              for (let i = 0; i < 20; i++) {
                const testX = (minX + maxX) / 2;
                const testHandleOutAbsX = prevPoint.position.x + testX;

                const isMonotone = isSegmentMonotoneInX(
                  prevPoint.position.x,
                  testHandleOutAbsX,
                  newHandleAbsX,
                  point.position.x
                );

                if (isMonotone) {
                  validX = testX;
                  minX = testX;
                } else {
                  maxX = testX;
                }

                if (Math.abs(maxX - minX) < 1e-6) break;
              }

              if (validX >= 0) {
                adjustments.push({
                  pointIndex: pointIndex - 1,
                  handleType: "out",
                  newHandle: { x: validX, y: prevPoint.handleOut.y },
                });
              }
            }
          }
        }
      }
    }

    // Vérifier aussi le segment suivant si handleOut (symétrique) affecte [point, nextPoint]
    if (!isLastPoint) {
      const nextPoint = controlPoints[pointIndex + 1];
      if (nextPoint) {
        // Ignorer si les points ont le même X
        if (Math.abs(point.position.x - nextPoint.position.x) < 1e-6) {
          // Pas de push pour les points au même X
        } else {
          const testSegmentMonotone = isSegmentMonotoneInX(
            point.position.x,
            oppositeHandleAbsX,
            nextPoint.position.x + nextPoint.handleIn.x,
            nextPoint.position.x
          );

          if (!testSegmentMonotone) {
            // Ajuster handleIn du point suivant
            const currentHandleInX = nextPoint.handleIn.x;
            let minX = currentHandleInX;
            let maxX = 0;
            let validX = currentHandleInX;

            const currentSegmentMonotone = isSegmentMonotoneInX(
              point.position.x,
              point.position.x + point.handleOut.x,
              nextPoint.position.x + currentHandleInX,
              nextPoint.position.x
            );

            if (currentSegmentMonotone) {
              for (let i = 0; i < 20; i++) {
                const testX = (minX + maxX) / 2;
                const testHandleInAbsX = nextPoint.position.x + testX;

                const isMonotone = isSegmentMonotoneInX(
                  point.position.x,
                  oppositeHandleAbsX,
                  testHandleInAbsX,
                  nextPoint.position.x
                );

                if (isMonotone) {
                  validX = testX;
                  maxX = testX;
                } else {
                  minX = testX;
                }

                if (Math.abs(maxX - minX) < 1e-6) break;
              }

              if (validX <= 0) {
                adjustments.push({
                  pointIndex: pointIndex + 1,
                  handleType: "in",
                  newHandle: { x: validX, y: nextPoint.handleIn.y },
                });
              }
            }
          }
        }
      }
    }
  }

  return adjustments.length > 0 ? adjustments : null;
}

/**
 * Calcule la nouvelle position d'une poignée qui maintient la courbe dans les limites
 * Retourne null si aucune contrainte n'est nécessaire
 *
 * @param curve - Courbe actuelle
 * @param pointIndex - Index du point de contrôle
 * @param handleType - Type de poignée ("in" ou "out")
 * @param newHandle - Nouvelle position souhaitée de la poignée
 * @param componentType - Type de composante (L, C, H)
 * @param currentHandle - Position actuelle de la poignée (optionnel, pour le fallback)
 */
export function constrainHandleToLimits(
  curve: BezierCurve,
  pointIndex: number,
  handleType: "in" | "out",
  newHandle: { x: number; y: number },
  componentType: "L" | "C" | "H",
  currentHandle?: { x: number; y: number }
): { x: number; y: number } | null {
  const limits = COMPONENT_LIMITS[componentType];
  const isEndPoint = pointIndex === 0 || pointIndex === curve.controlPoints.length - 1;

  // Pour les points intermédiaires, on garde la direction symétrique mais la longueur indépendante
  // Pour les points aux extrémités, la poignée opposée n'est pas utilisée
  const getOppositeHandle = (cp: ControlPoint, testHandle: { x: number; y: number }) => {
    if (isEndPoint) {
      // Points aux extrémités : la poignée opposée n'est pas utilisée, on la garde telle quelle
      return handleType === "in" ? cp.handleOut : cp.handleIn;
    }

    // Points intermédiaires : symétrie en direction, mais longueur indépendante
    const oppositeHandle = handleType === "in" ? cp.handleOut : cp.handleIn;
    const oppositeLength = Math.sqrt(
      oppositeHandle.x * oppositeHandle.x + oppositeHandle.y * oppositeHandle.y
    );

    const testLength = Math.sqrt(testHandle.x * testHandle.x + testHandle.y * testHandle.y);
    if (testLength === 0) {
      // Si la nouvelle poignée est de longueur 0, garder l'opposée telle quelle
      return oppositeHandle;
    }

    // Direction opposée avec longueur originale
    const dirX = testHandle.x / testLength;
    const dirY = testHandle.y / testLength;
    return {
      x: -dirX * oppositeLength,
      y: -dirY * oppositeLength,
    };
  };

  // Créer une copie de la courbe avec la nouvelle poignée
  const testCurve: BezierCurve = {
    ...curve,
    controlPoints: curve.controlPoints.map((cp, idx) => {
      if (idx !== pointIndex) return cp;

      const oppositeHandle = getOppositeHandle(cp, newHandle);
      return {
        ...cp,
        [handleType === "in" ? "handleIn" : "handleOut"]: newHandle,
        [handleType === "in" ? "handleOut" : "handleIn"]: oppositeHandle,
      };
    }),
  };

  if (isCurveWithinLimits(testCurve, limits)) {
    return null; // Pas de contrainte nécessaire
  }

  // Recherche binaire pour trouver la longueur maximale valide
  const originalLength = Math.sqrt(newHandle.x * newHandle.x + newHandle.y * newHandle.y);

  if (originalLength === 0) {
    return currentHandle ?? { x: 0, y: 0 };
  }

  let validLength = 0;
  let testLength = originalLength;
  let step = originalLength / 2;

  for (let i = 0; i < 15; i++) {
    const ratio = testLength / originalLength;
    const testHandle = {
      x: newHandle.x * ratio,
      y: newHandle.y * ratio,
    };

    const testCurveIteration: BezierCurve = {
      ...curve,
      controlPoints: curve.controlPoints.map((cp, idx) => {
        if (idx !== pointIndex) return cp;

        const oppositeHandle = getOppositeHandle(cp, testHandle);
        return {
          ...cp,
          [handleType === "in" ? "handleIn" : "handleOut"]: testHandle,
          [handleType === "in" ? "handleOut" : "handleIn"]: oppositeHandle,
        };
      }),
    };

    if (isCurveWithinLimits(testCurveIteration, limits)) {
      validLength = testLength;
      testLength += step;
    } else {
      testLength -= step;
    }

    step /= 2;
  }

  if (validLength === 0) {
    // Aucune longueur valide trouvée - garder la poignée actuelle si elle existe
    // Cela permet de ne pas faire "disparaître" la poignée
    return currentHandle ?? { x: 0, y: 0 };
  }

  const ratio = validLength / originalLength;
  return {
    x: newHandle.x * ratio,
    y: newHandle.y * ratio,
  };
}

/**
 * Ajuste les poignées d'un point de contrôle pour que la courbe reste dans les limites
 * Utilisé quand on déplace un point de contrôle
 *
 * IMPORTANT: Chaque poignée est ajustée INDÉPENDAMMENT.
 * handleIn affecte le segment précédent, handleOut affecte le segment suivant.
 * Les poignées ne disparaissent JAMAIS (ratio minimum de 0.01 pour garder la direction).
 */
export function adjustHandlesForPointMove(
  curve: BezierCurve,
  pointIndex: number,
  componentType: "L" | "C" | "H"
): { handleIn: { x: number; y: number }; handleOut: { x: number; y: number } } | null {
  const limits = COMPONENT_LIMITS[componentType];
  const point = curve.controlPoints[pointIndex];

  if (!point) return null;

  // Vérifier si la courbe est déjà dans les limites
  if (isCurveWithinLimits(curve, limits)) {
    return null; // Pas d'ajustement nécessaire
  }

  const isFirstPoint = pointIndex === 0;
  const isLastPoint = pointIndex === curve.controlPoints.length - 1;

  // Fonction helper pour trouver le ratio maximal valide pour une poignée
  // Retourne un ratio entre 0.01 (minimum pour garder la direction visible) et 1
  const findValidRatio = (
    handleType: "in" | "out",
    originalHandle: { x: number; y: number },
    otherHandle: { x: number; y: number }
  ): number => {
    // Vérifier si la poignée a une longueur
    const handleLength = Math.sqrt(originalHandle.x ** 2 + originalHandle.y ** 2);
    if (handleLength === 0) return 1; // Pas de poignée à ajuster

    let validRatio = 0;
    let testRatio = 1;
    let step = 0.5;

    for (let i = 0; i < 15; i++) {
      const testHandle = {
        x: originalHandle.x * testRatio,
        y: originalHandle.y * testRatio,
      };

      const testCurve: BezierCurve = {
        ...curve,
        controlPoints: curve.controlPoints.map((cp, idx) => {
          if (idx !== pointIndex) return cp;
          return {
            ...cp,
            handleIn: handleType === "in" ? testHandle : otherHandle,
            handleOut: handleType === "out" ? testHandle : otherHandle,
          };
        }),
      };

      if (isCurveWithinLimits(testCurve, limits)) {
        validRatio = testRatio;
        testRatio += step;
      } else {
        testRatio -= step;
      }

      step /= 2;
    }

    return validRatio;
  };

  // D'abord, tester avec les deux poignées réduites à 0 pour voir si c'est possible
  const curveWithZeroHandles: BezierCurve = {
    ...curve,
    controlPoints: curve.controlPoints.map((cp, idx) => {
      if (idx !== pointIndex) return cp;
      return {
        ...cp,
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
      };
    }),
  };

  // Si même avec des poignées à 0 la courbe est invalide,
  // on ne peut rien faire - garder les poignées inchangées
  if (!isCurveWithinLimits(curveWithZeroHandles, limits)) {
    return null;
  }

  // Ajuster handleIn indépendamment (affecte le segment précédent)
  let finalHandleIn = { ...point.handleIn };
  if (!isFirstPoint) {
    // Tester handleIn avec handleOut à 0 d'abord pour isoler son effet
    const ratioIn = findValidRatio("in", point.handleIn, { x: 0, y: 0 });
    if (ratioIn < 1 && ratioIn > 0) {
      finalHandleIn = {
        x: point.handleIn.x * ratioIn,
        y: point.handleIn.y * ratioIn,
      };
    } else if (ratioIn === 0) {
      // Même ratio 0 ne fonctionne pas - garder une poignée minimale
      finalHandleIn = { x: 0, y: 0 };
    }
  }

  // Ajuster handleOut indépendamment (affecte le segment suivant)
  let finalHandleOut = { ...point.handleOut };
  if (!isLastPoint) {
    // Tester handleOut avec handleIn à sa valeur finale
    const ratioOut = findValidRatio("out", point.handleOut, finalHandleIn);
    if (ratioOut < 1 && ratioOut > 0) {
      finalHandleOut = {
        x: point.handleOut.x * ratioOut,
        y: point.handleOut.y * ratioOut,
      };
    } else if (ratioOut === 0) {
      // Même ratio 0 ne fonctionne pas - garder une poignée minimale
      finalHandleOut = { x: 0, y: 0 };
    }
  }

  // Vérifier si des ajustements ont été faits
  const handleInChanged =
    finalHandleIn.x !== point.handleIn.x || finalHandleIn.y !== point.handleIn.y;
  const handleOutChanged =
    finalHandleOut.x !== point.handleOut.x || finalHandleOut.y !== point.handleOut.y;

  if (!handleInChanged && !handleOutChanged) {
    return null; // Pas d'ajustement nécessaire
  }

  return {
    handleIn: finalHandleIn,
    handleOut: finalHandleOut,
  };
}

// =============================================================================
// Utilitaires pour les positions X des couleurs
// =============================================================================

/**
 * Calcule les positions X de chaque couleur.
 *
 * TOUS les points (y compris les points de contrôle intermédiaires) sont distribués
 * uniformément entre 0 et 1, sauf les extrémités qui restent fixes.
 *
 * - Première couleur : X = 0 (extrémité gauche)
 * - Dernière couleur : X = 1 (extrémité droite)
 * - Toutes les autres : X = index / (totalColors - 1)
 *
 * @param colorDefinitions - Définitions des couleurs
 * @returns Tableau des positions X pour chaque couleur (même ordre que colorDefinitions)
 *
 * @example
 * ```ts
 * const positions = calculateColorPositions(colorDefs);
 * // Pour 5 couleurs: [0, 0.25, 0.5, 0.75, 1]
 * ```
 */
export function calculateColorPositions(colorDefinitions: ColorDefinition[]): number[] {
  const totalColors = colorDefinitions.length;
  if (totalColors < 2) return [];

  const positions: number[] = new Array(totalColors).fill(0);

  // Distribution uniforme de TOUS les points entre 0 et 1
  for (let i = 0; i < totalColors; i++) {
    // X = index / (total - 1)
    // Ex: 5 couleurs → X = 0, 0.25, 0.5, 0.75, 1
    positions[i] = i / (totalColors - 1);
  }

  return positions;
}
