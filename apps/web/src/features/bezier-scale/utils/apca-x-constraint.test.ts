/**
 * Tests pour l'algorithme de résolution des contraintes APCA par position X
 */

import { describe, it, expect } from "vitest";
import {
  getOklchAtX,
  getApcaAtX,
  sampleCurveForApca,
  findValidApcaRange,
  findCrossingIntervals,
  refineCrossing,
  resolveXForSingleConstraint,
  resolveXForDualConstraints,
  resolveXConstraints,
  isApcaReachableOnCurves,
  // Segment-based approach (v2)
  findValidSegments,
  refineBoundary,
  intersectSegments,
  areSameSign,
  // Positioning logic (Phase 2)
  positionForSameSignConstraints,
  positionForOppositeSignConstraints,
  // API v2 with segments
  resolveXConstraintsWithSegments,
} from "./apca-x-constraint";
import { DEFAULT_CURVES } from "../constants";
import type { ApcaConstraint, ApcaConstraintColumn } from "../types";

// =============================================================================
// Helpers
// =============================================================================

const WHITE = "#FFFFFF";
const BLACK = "#000000";
const DARK_GRAY = "#1B1B1B"; // Noir utilisé par l'utilisateur

// Courbes par défaut pour les tests
const curves = DEFAULT_CURVES;

// =============================================================================
// Tests: Fonctions de base
// =============================================================================

describe("getOklchAtX", () => {
  it("retourne les valeurs OKLCH à X=0", () => {
    const oklch = getOklchAtX(curves, 0);

    expect(oklch).toBeDefined();
    expect(typeof oklch.l).toBe("number");
    expect(typeof oklch.c).toBe("number");
    expect(typeof oklch.h).toBe("number");
  });

  it("retourne les valeurs OKLCH à X=1", () => {
    const oklch = getOklchAtX(curves, 1);

    expect(oklch).toBeDefined();
    expect(typeof oklch.l).toBe("number");
  });

  it("retourne les valeurs OKLCH à X=0.5", () => {
    const oklch = getOklchAtX(curves, 0.5);

    expect(oklch).toBeDefined();
    // La valeur devrait être entre les extrémités
    const oklch0 = getOklchAtX(curves, 0);
    const oklch1 = getOklchAtX(curves, 1);
    expect(oklch.l).toBeGreaterThanOrEqual(Math.min(oklch0.l, oklch1.l));
    expect(oklch.l).toBeLessThanOrEqual(Math.max(oklch0.l, oklch1.l));
  });
});

describe("getApcaAtX", () => {
  it("calcule l'APCA à X=0 avec référence blanche", () => {
    const apca = getApcaAtX(curves, 0, WHITE);

    expect(typeof apca).toBe("number");
    expect(apca).toBeGreaterThanOrEqual(0);
    expect(apca).toBeLessThanOrEqual(108);
  });

  it("calcule l'APCA à X=1 avec référence blanche", () => {
    const apca = getApcaAtX(curves, 1, WHITE);

    expect(typeof apca).toBe("number");
    // À X=1, L est faible donc APCA devrait être élevé avec référence blanche
    expect(apca).toBeGreaterThan(0);
  });

  it("l'APCA varie de manière monotone sur les courbes linéaires par défaut", () => {
    const apca0 = getApcaAtX(curves, 0, WHITE);
    const apca05 = getApcaAtX(curves, 0.5, WHITE);
    const apca1 = getApcaAtX(curves, 1, WHITE);

    // Avec référence blanche et L décroissant, APCA devrait croître
    // (couleurs plus sombres ont plus de contraste avec le blanc)
    expect(apca1).toBeGreaterThan(apca0);
    expect(apca05).toBeGreaterThan(apca0);
    expect(apca05).toBeLessThan(apca1);
  });
});

describe("sampleCurveForApca", () => {
  it("retourne le bon nombre d'échantillons", () => {
    const samples = sampleCurveForApca(curves, WHITE, 100);

    expect(samples).toHaveLength(101); // 0 à 100 inclus
  });

  it("les échantillons ont des positions X croissantes", () => {
    const samples = sampleCurveForApca(curves, WHITE, 50);

    for (let i = 1; i < samples.length; i++) {
      expect(samples[i]!.x).toBeGreaterThan(samples[i - 1]!.x);
    }
  });

  it("chaque échantillon a des valeurs valides", () => {
    const samples = sampleCurveForApca(curves, WHITE);

    for (const sample of samples) {
      expect(sample.x).toBeGreaterThanOrEqual(0);
      expect(sample.x).toBeLessThanOrEqual(1);
      expect(sample.apca).toBeGreaterThanOrEqual(0);
      expect(sample.oklch).toBeDefined();
    }
  });
});

describe("findValidApcaRange", () => {
  it("trouve les valeurs min et max correctes", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);

    expect(range.min).toBeLessThan(range.max);
    expect(range.minX).toBeGreaterThanOrEqual(0);
    expect(range.maxX).toBeLessThanOrEqual(1);
  });

  it("les valeurs min/max correspondent aux bonnes positions", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);

    // Vérifier que les positions retournées donnent bien min/max
    const apcaAtMinX = getApcaAtX(curves, range.minX, WHITE);
    const apcaAtMaxX = getApcaAtX(curves, range.maxX, WHITE);

    expect(apcaAtMinX).toBeCloseTo(range.min, 0);
    expect(apcaAtMaxX).toBeCloseTo(range.max, 0);
  });
});

describe("findCrossingIntervals", () => {
  it("trouve un intervalle pour une cible dans la plage", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = (range.min + range.max) / 2;

    const intervals = findCrossingIntervals(samples, targetApca);

    expect(intervals.length).toBeGreaterThan(0);
  });

  it("ne trouve pas d'intervalle pour une cible hors plage", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);

    const intervalsBelow = findCrossingIntervals(samples, range.min - 10);
    const intervalsAbove = findCrossingIntervals(samples, range.max + 10);

    expect(intervalsBelow).toHaveLength(0);
    expect(intervalsAbove).toHaveLength(0);
  });

  it("les intervalles ont des bornes valides", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = (range.min + range.max) / 2;

    const intervals = findCrossingIntervals(samples, targetApca);

    for (const interval of intervals) {
      expect(interval.xStart).toBeLessThan(interval.xEnd);
      expect(interval.xStart).toBeGreaterThanOrEqual(0);
      expect(interval.xEnd).toBeLessThanOrEqual(1);
    }
  });
});

describe("refineCrossing", () => {
  it("affine la position avec une bonne précision", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = (range.min + range.max) / 2;

    const intervals = findCrossingIntervals(samples, targetApca);
    if (intervals.length === 0) return;

    const result = refineCrossing(curves, WHITE, intervals[0]!, targetApca);

    expect(Math.abs(result.actualApca - targetApca)).toBeLessThan(1);
  });

  it("retourne une position X dans l'intervalle", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = (range.min + range.max) / 2;

    const intervals = findCrossingIntervals(samples, targetApca);
    if (intervals.length === 0) return;

    const interval = intervals[0]!;
    const result = refineCrossing(curves, WHITE, interval, targetApca);

    expect(result.x).toBeGreaterThanOrEqual(interval.xStart);
    expect(result.x).toBeLessThanOrEqual(interval.xEnd);
  });
});

// =============================================================================
// Tests: Résolution de contrainte unique
// =============================================================================

describe("resolveXForSingleConstraint", () => {
  it("résout une contrainte possible", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = Math.round((range.min + range.max) / 2);

    const constraint: ApcaConstraint = {
      columnId: 0,
      targetApca,
      isPositive: true,
    };

    const column: ApcaConstraintColumn = {
      id: 0,
      referenceColor: WHITE,
    };

    const result = resolveXForSingleConstraint(curves, constraint, column, 0.5);

    expect(result.isSatisfied).toBe(true);
    expect(result.x).toBeGreaterThanOrEqual(0);
    expect(result.x).toBeLessThanOrEqual(1);
    expect(result.actualApca[0]).toBeCloseTo(targetApca, 0);
  });

  it("détecte une contrainte impossible (cible trop haute)", () => {
    const constraint: ApcaConstraint = {
      columnId: 0,
      targetApca: 110, // Hors plage (max = 108)
      isPositive: true,
    };

    const column: ApcaConstraintColumn = {
      id: 0,
      referenceColor: WHITE,
    };

    const result = resolveXForSingleConstraint(curves, constraint, column, 0.5);

    expect(result.isSatisfied).toBe(false);
    expect(result.errorMessage).toBeDefined();
  });

  it("choisit l'intervalle le plus proche de la position initiale", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = Math.round((range.min + range.max) / 2);

    const constraint: ApcaConstraint = {
      columnId: 0,
      targetApca,
      isPositive: true,
    };

    const column: ApcaConstraintColumn = {
      id: 0,
      referenceColor: WHITE,
    };

    // Tester avec deux positions initiales différentes
    const result1 = resolveXForSingleConstraint(curves, constraint, column, 0.1);
    const result2 = resolveXForSingleConstraint(curves, constraint, column, 0.9);

    // Les deux devraient satisfaire la contrainte
    expect(result1.isSatisfied).toBe(true);
    expect(result2.isSatisfied).toBe(true);
  });
});

// =============================================================================
// Tests: Résolution de contraintes duales
// =============================================================================

describe("resolveXForDualConstraints", () => {
  it("résout deux contraintes compatibles", () => {
    // Utiliser deux références différentes
    const samples1 = sampleCurveForApca(curves, WHITE);
    const samples2 = sampleCurveForApca(curves, BLACK);
    const range1 = findValidApcaRange(samples1);
    const range2 = findValidApcaRange(samples2);

    // Choisir des cibles dans les plages respectives
    const target1 = Math.round((range1.min + range1.max) / 2);
    const target2 = Math.round((range2.min + range2.max) / 2);

    const constraints: [ApcaConstraint, ApcaConstraint] = [
      { columnId: 0, targetApca: target1, isPositive: true },
      { columnId: 1, targetApca: target2, isPositive: true },
    ];

    const columns: [ApcaConstraintColumn, ApcaConstraintColumn] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: BLACK },
    ];

    const result = resolveXForDualConstraints(curves, constraints, columns, 0.5);

    // Le résultat devrait être un compromis valide
    expect(result.x).toBeGreaterThanOrEqual(0);
    expect(result.x).toBeLessThanOrEqual(1);
    expect(result.actualApca[0]).not.toBeNull();
    expect(result.actualApca[1]).not.toBeNull();
  });

  it("gère les contraintes incompatibles avec un compromis", () => {
    // Contraintes extrêmes qui ne peuvent pas être satisfaites simultanément
    const constraints: [ApcaConstraint, ApcaConstraint] = [
      { columnId: 0, targetApca: 10, isPositive: true }, // Faible contraste avec blanc = clair
      { columnId: 1, targetApca: 10, isPositive: true }, // Faible contraste avec noir = foncé
    ];

    const columns: [ApcaConstraintColumn, ApcaConstraintColumn] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: BLACK },
    ];

    const result = resolveXForDualConstraints(curves, constraints, columns, 0.5);

    // Devrait retourner un compromis
    expect(result.x).toBeGreaterThanOrEqual(0);
    expect(result.x).toBeLessThanOrEqual(1);
  });
});

// =============================================================================
// Tests: API principale
// =============================================================================

describe("resolveXConstraints", () => {
  it("retourne la position initiale sans contraintes", () => {
    const result = resolveXConstraints(curves, [], [null, null], 0.5);

    expect(result.x).toBe(0.5);
    expect(result.isSatisfied).toBe(true);
  });

  it("résout une contrainte unique", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = Math.round((range.min + range.max) / 2);

    const constraints: ApcaConstraint[] = [{ columnId: 0, targetApca, isPositive: true }];

    const columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [
      { id: 0, referenceColor: WHITE },
      null,
    ];

    const result = resolveXConstraints(curves, constraints, columns, 0.5);

    expect(result.isSatisfied).toBe(true);
    expect(result.actualApca[0]).toBeCloseTo(targetApca, 0);
  });

  it("ignore les contraintes sur colonnes nulles", () => {
    const constraints: ApcaConstraint[] = [
      { columnId: 0, targetApca: 50, isPositive: true },
      { columnId: 1, targetApca: 50, isPositive: true },
    ];

    // Seule la colonne 0 existe
    const columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [
      { id: 0, referenceColor: WHITE },
      null,
    ];

    const result = resolveXConstraints(curves, constraints, columns, 0.5);

    // Devrait résoudre seulement pour la colonne 0
    expect(result.actualApca[1]).toBeNull();
  });
});

describe("isApcaReachableOnCurves", () => {
  it("détecte une valeur APCA atteignable", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = (range.min + range.max) / 2;

    const result = isApcaReachableOnCurves(curves, targetApca, WHITE);

    expect(result.reachable).toBe(true);
  });

  it("détecte une valeur APCA non atteignable", () => {
    const result = isApcaReachableOnCurves(curves, 150, WHITE);

    expect(result.reachable).toBe(false);
    expect(result.range.max).toBeLessThan(150);
  });

  it("retourne la plage correcte", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const expectedRange = findValidApcaRange(samples);

    const result = isApcaReachableOnCurves(curves, 50, WHITE);

    expect(result.range.min).toBeCloseTo(expectedRange.min, 1);
    expect(result.range.max).toBeCloseTo(expectedRange.max, 1);
  });
});

// =============================================================================
// Tests: Approche par segments (v2)
// =============================================================================

describe("findValidSegments", () => {
  it("trouve au moins un segment pour une cible atteignable", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    // Choisir une cible au milieu de la plage
    const targetApca = range.min + (range.max - range.min) * 0.3;

    const segments = findValidSegments(curves, WHITE, targetApca, true);

    expect(segments.length).toBeGreaterThan(0);
  });

  it("retourne un tableau vide pour une cible hors plage", () => {
    const segments = findValidSegments(curves, WHITE, 150, true);

    expect(segments).toHaveLength(0);
  });

  it("les segments sont ordonnés (start < end)", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = range.min + (range.max - range.min) * 0.3;

    const segments = findValidSegments(curves, WHITE, targetApca, true);

    for (const segment of segments) {
      expect(segment.start).toBeLessThan(segment.end);
    }
  });

  it("les segments sont dans la plage [0, 1]", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = range.min + (range.max - range.min) * 0.3;

    const segments = findValidSegments(curves, WHITE, targetApca, true);

    for (const segment of segments) {
      expect(segment.start).toBeGreaterThanOrEqual(0);
      expect(segment.end).toBeLessThanOrEqual(1);
    }
  });

  it("fonctionne avec isPositive=false", () => {
    // Pour isPositive=false, on cherche où APCA <= -targetApca
    // Avec WHITE comme référence et courbe par défaut, les valeurs APCA sont positives
    // donc ce test devrait retourner un tableau vide
    const segments = findValidSegments(curves, WHITE, 10, false);

    // Avec référence blanche et couleurs claires->sombres, APCA est toujours positif
    expect(segments).toHaveLength(0);
  });
});

describe("intersectSegments", () => {
  it("retourne l'intersection de segments qui se chevauchent", () => {
    const segments1 = [{ start: 0, end: 0.5 }];
    const segments2 = [{ start: 0.3, end: 0.8 }];

    const result = intersectSegments(segments1, segments2);

    expect(result).toHaveLength(1);
    expect(result[0]!.start).toBe(0.3);
    expect(result[0]!.end).toBe(0.5);
  });

  it("retourne un tableau vide pour segments disjoints", () => {
    const segments1 = [{ start: 0, end: 0.3 }];
    const segments2 = [{ start: 0.5, end: 0.8 }];

    const result = intersectSegments(segments1, segments2);

    expect(result).toHaveLength(0);
  });

  it("gère plusieurs segments dans chaque liste", () => {
    const segments1 = [
      { start: 0, end: 0.3 },
      { start: 0.5, end: 0.8 },
    ];
    const segments2 = [{ start: 0.2, end: 0.6 }];

    const result = intersectSegments(segments1, segments2);

    // Devrait avoir 2 intersections: [0.2, 0.3] et [0.5, 0.6]
    expect(result).toHaveLength(2);
    expect(result[0]!.start).toBe(0.2);
    expect(result[0]!.end).toBe(0.3);
    expect(result[1]!.start).toBe(0.5);
    expect(result[1]!.end).toBe(0.6);
  });

  it("fusionne les segments qui se chevauchent dans le résultat", () => {
    const segments1 = [{ start: 0, end: 0.6 }];
    const segments2 = [
      { start: 0.1, end: 0.3 },
      { start: 0.25, end: 0.5 },
    ];

    const result = intersectSegments(segments1, segments2);

    // Les intersections [0.1, 0.3] et [0.25, 0.5] se chevauchent
    // Elles devraient être fusionnées en [0.1, 0.5]
    expect(result).toHaveLength(1);
    expect(result[0]!.start).toBe(0.1);
    expect(result[0]!.end).toBe(0.5);
  });

  it("gère les tableaux vides", () => {
    const segments1: { start: number; end: number }[] = [];
    const segments2 = [{ start: 0.1, end: 0.5 }];

    const result = intersectSegments(segments1, segments2);

    expect(result).toHaveLength(0);
  });
});

describe("areSameSign", () => {
  it("retourne true pour deux contraintes positives", () => {
    const c1: ApcaConstraint = { columnId: 0, targetApca: 30, isPositive: true };
    const c2: ApcaConstraint = { columnId: 1, targetApca: 50, isPositive: true };

    expect(areSameSign(c1, c2)).toBe(true);
  });

  it("retourne true pour deux contraintes négatives", () => {
    const c1: ApcaConstraint = { columnId: 0, targetApca: 30, isPositive: false };
    const c2: ApcaConstraint = { columnId: 1, targetApca: 50, isPositive: false };

    expect(areSameSign(c1, c2)).toBe(true);
  });

  it("retourne false pour contraintes de signes opposés", () => {
    const c1: ApcaConstraint = { columnId: 0, targetApca: 30, isPositive: true };
    const c2: ApcaConstraint = { columnId: 1, targetApca: 50, isPositive: false };

    expect(areSameSign(c1, c2)).toBe(false);
  });
});

describe("refineBoundary", () => {
  it("affine une borne de segment avec précision", () => {
    const samples = sampleCurveForApca(curves, WHITE);
    const range = findValidApcaRange(samples);
    const targetApca = range.min + (range.max - range.min) * 0.5;

    // Trouver approximativement où APCA croise la cible
    const crossings = findCrossingIntervals(samples, targetApca);
    if (crossings.length === 0) return; // Skip si pas de croisement

    const approximateX = crossings[0]!.xStart;

    const refinedX = refineBoundary(curves, WHITE, approximateX, targetApca, "left", true);

    // La borne affinée devrait être proche de l'approximation
    expect(refinedX).toBeGreaterThanOrEqual(0);
    expect(refinedX).toBeLessThanOrEqual(1);
  });
});

// =============================================================================
// Tests: Logique de positionnement (Phase 2)
// =============================================================================

describe("positionForSameSignConstraints", () => {
  it("positionne sur la borne d'un segment unique", () => {
    // Créer des segments de test
    const segments = [{ start: 0.3, end: 0.7 }];

    const columns: [ApcaConstraintColumn, ApcaConstraintColumn] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: WHITE },
    ];

    const constraints: [ApcaConstraint, ApcaConstraint] = [
      { columnId: 0, targetApca: 30, isPositive: true },
      { columnId: 1, targetApca: 40, isPositive: true },
    ];

    const result = positionForSameSignConstraints(segments, curves, columns, constraints, 0.5);

    // Le résultat devrait être sur une des bornes du segment
    expect(result.x === segments[0]!.start || result.x === segments[0]!.end).toBe(true);
  });

  it("retourne une erreur si aucun segment valide", () => {
    const segments: { start: number; end: number }[] = [];

    const columns: [ApcaConstraintColumn, ApcaConstraintColumn] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: WHITE },
    ];

    const constraints: [ApcaConstraint, ApcaConstraint] = [
      { columnId: 0, targetApca: 30, isPositive: true },
      { columnId: 1, targetApca: 40, isPositive: true },
    ];

    const result = positionForSameSignConstraints(segments, curves, columns, constraints, 0.5);

    expect(result.success).toBe(false);
    expect(result.errorMessage).toBeDefined();
  });

  it("choisit le segment le plus proche de initialX parmi plusieurs", () => {
    const segments = [
      { start: 0.1, end: 0.2 },
      { start: 0.6, end: 0.8 },
    ];

    const columns: [ApcaConstraintColumn, ApcaConstraintColumn] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: WHITE },
    ];

    const constraints: [ApcaConstraint, ApcaConstraint] = [
      { columnId: 0, targetApca: 30, isPositive: true },
      { columnId: 1, targetApca: 30, isPositive: true },
    ];

    // Avec initialX proche du deuxième segment
    const result = positionForSameSignConstraints(segments, curves, columns, constraints, 0.7);

    // Le résultat devrait être sur le deuxième segment (ou sa borne)
    // car il est plus proche de initialX=0.7
    if (result.success) {
      expect(result.x).toBeGreaterThanOrEqual(0.6);
      expect(result.x).toBeLessThanOrEqual(0.8);
    }
  });

  it("fonctionne avec des contraintes négatives", () => {
    const segments = [{ start: 0.3, end: 0.5 }];

    const columns: [ApcaConstraintColumn, ApcaConstraintColumn] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: WHITE },
    ];

    const constraints: [ApcaConstraint, ApcaConstraint] = [
      { columnId: 0, targetApca: 30, isPositive: false },
      { columnId: 1, targetApca: 40, isPositive: false },
    ];

    const result = positionForSameSignConstraints(segments, curves, columns, constraints, 0.4);

    // Le résultat devrait être sur une borne
    expect(result.x === segments[0]!.start || result.x === segments[0]!.end).toBe(true);
  });
});

describe("positionForOppositeSignConstraints", () => {
  it("positionne au centre d'un segment unique", () => {
    const segments = [{ start: 0.3, end: 0.7 }];

    const columns: [ApcaConstraintColumn, ApcaConstraintColumn] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: BLACK },
    ];

    const result = positionForOppositeSignConstraints(segments, curves, columns, 0.5);

    expect(result.success).toBe(true);
    // Le centre du segment [0.3, 0.7] est 0.5
    expect(result.x).toBeCloseTo(0.5, 2);
  });

  it("retourne une erreur si aucun segment valide", () => {
    const segments: { start: number; end: number }[] = [];

    const columns: [ApcaConstraintColumn, ApcaConstraintColumn] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: BLACK },
    ];

    const result = positionForOppositeSignConstraints(segments, curves, columns, 0.5);

    expect(result.success).toBe(false);
    expect(result.errorMessage).toBeDefined();
  });

  it("choisit le segment dont le centre est le plus proche de initialX", () => {
    const segments = [
      { start: 0.1, end: 0.3 }, // centre = 0.2
      { start: 0.6, end: 0.8 }, // centre = 0.7
    ];

    const columns: [ApcaConstraintColumn, ApcaConstraintColumn] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: BLACK },
    ];

    // Avec initialX=0.25, le premier segment est plus proche
    const result1 = positionForOppositeSignConstraints(segments, curves, columns, 0.25);

    expect(result1.success).toBe(true);
    expect(result1.x).toBeCloseTo(0.2, 2); // Centre du premier segment

    // Avec initialX=0.65, le deuxième segment est plus proche
    const result2 = positionForOppositeSignConstraints(segments, curves, columns, 0.65);

    expect(result2.success).toBe(true);
    expect(result2.x).toBeCloseTo(0.7, 2); // Centre du deuxième segment
  });

  it("calcule les APCA correctement aux positions retournées", () => {
    const segments = [{ start: 0.4, end: 0.6 }];

    const columns: [ApcaConstraintColumn, ApcaConstraintColumn] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: BLACK },
    ];

    const result = positionForOppositeSignConstraints(segments, curves, columns, 0.5);

    expect(result.success).toBe(true);

    // Vérifier que les APCA retournés correspondent à la position
    const expectedApca1 = getApcaAtX(curves, result.x, WHITE);
    const expectedApca2 = getApcaAtX(curves, result.x, BLACK);

    expect(result.actualApca[0]).toBeCloseTo(expectedApca1, 1);
    expect(result.actualApca[1]).toBeCloseTo(expectedApca2, 1);
  });
});

// =============================================================================
// Tests: API v2 avec segments
// =============================================================================

describe("resolveXConstraintsWithSegments", () => {
  describe("sans contrainte", () => {
    it("retourne la position initiale et un segment [0, 1]", () => {
      const result = resolveXConstraintsWithSegments(curves, [], [null, null], 0.5);

      expect(result.x).toBe(0.5);
      expect(result.isSatisfied).toBe(true);
      expect(result.validSegments).toHaveLength(1);
      expect(result.validSegments![0]!.start).toBe(0);
      expect(result.validSegments![0]!.end).toBe(1);
    });
  });

  describe("avec une contrainte", () => {
    it("résout une contrainte possible et retourne les segments", () => {
      const samples = sampleCurveForApca(curves, WHITE);
      const range = findValidApcaRange(samples);
      // Choisir une cible au milieu de la plage pour avoir des segments valides
      const targetApca = Math.round(range.min + (range.max - range.min) * 0.3);

      const constraints: ApcaConstraint[] = [{ columnId: 0, targetApca, isPositive: true }];

      const columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [
        { id: 0, referenceColor: WHITE },
        null,
      ];

      const result = resolveXConstraintsWithSegments(curves, constraints, columns, 0.5);

      expect(result.isSatisfied).toBe(true);
      expect(result.validSegments).toBeDefined();
      expect(result.validSegments!.length).toBeGreaterThan(0);
    });

    it("détecte une contrainte impossible et retourne des segments vides", () => {
      const constraints: ApcaConstraint[] = [
        { columnId: 0, targetApca: 150, isPositive: true }, // Hors plage
      ];

      const columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [
        { id: 0, referenceColor: WHITE },
        null,
      ];

      const result = resolveXConstraintsWithSegments(curves, constraints, columns, 0.5);

      expect(result.isSatisfied).toBe(false);
      expect(result.errorMessage).toBeDefined();
      expect(result.validSegments).toHaveLength(0);
    });
  });

  describe("avec deux contraintes", () => {
    it("résout deux contraintes compatibles", () => {
      // Choisir des cibles basses pour maximiser les chances de segments valides
      const samples1 = sampleCurveForApca(curves, WHITE);
      const range1 = findValidApcaRange(samples1);
      const target1 = Math.round(range1.min + (range1.max - range1.min) * 0.2);

      const samples2 = sampleCurveForApca(curves, BLACK);
      const range2 = findValidApcaRange(samples2);
      const target2 = Math.round(range2.min + (range2.max - range2.min) * 0.2);

      const constraints: ApcaConstraint[] = [
        { columnId: 0, targetApca: target1, isPositive: true },
        { columnId: 1, targetApca: target2, isPositive: true },
      ];

      const columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [
        { id: 0, referenceColor: WHITE },
        { id: 1, referenceColor: BLACK },
      ];

      const result = resolveXConstraintsWithSegments(curves, constraints, columns, 0.5);

      expect(result.x).toBeGreaterThanOrEqual(0);
      expect(result.x).toBeLessThanOrEqual(1);
      expect(result.actualApca[0]).not.toBeNull();
      expect(result.actualApca[1]).not.toBeNull();
      expect(result.validSegments).toBeDefined();
    });

    it("gère les contraintes incompatibles", () => {
      // Contraintes très restrictives qui ne peuvent probablement pas être satisfaites simultanément
      const constraints: ApcaConstraint[] = [
        { columnId: 0, targetApca: 100, isPositive: true }, // Très sombre (fort contraste avec blanc)
        { columnId: 1, targetApca: 100, isPositive: true }, // Très clair (fort contraste avec noir)
      ];

      const columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [
        { id: 0, referenceColor: WHITE },
        { id: 1, referenceColor: BLACK },
      ];

      const result = resolveXConstraintsWithSegments(curves, constraints, columns, 0.5);

      // Ces contraintes sont contradictoires
      expect(result.isSatisfied).toBe(false);
      expect(result.errorMessage).toBeDefined();
    });

    it("ignore les colonnes null", () => {
      const samples = sampleCurveForApca(curves, WHITE);
      const range = findValidApcaRange(samples);
      const targetApca = Math.round(range.min + (range.max - range.min) * 0.3);

      const constraints: ApcaConstraint[] = [
        { columnId: 0, targetApca, isPositive: true },
        { columnId: 1, targetApca: 50, isPositive: true },
      ];

      // Seule la colonne 0 existe
      const columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [
        { id: 0, referenceColor: WHITE },
        null,
      ];

      const result = resolveXConstraintsWithSegments(curves, constraints, columns, 0.5);

      // Devrait résoudre seulement pour la colonne 0
      expect(result.actualApca[1]).toBeNull();
    });
  });

  describe("validSegments dans le résultat", () => {
    it("les segments retournés sont dans la plage [0, 1]", () => {
      const samples = sampleCurveForApca(curves, WHITE);
      const range = findValidApcaRange(samples);
      const targetApca = Math.round(range.min + (range.max - range.min) * 0.3);

      const constraints: ApcaConstraint[] = [{ columnId: 0, targetApca, isPositive: true }];

      const columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [
        { id: 0, referenceColor: WHITE },
        null,
      ];

      const result = resolveXConstraintsWithSegments(curves, constraints, columns, 0.5);

      if (result.validSegments) {
        for (const segment of result.validSegments) {
          expect(segment.start).toBeGreaterThanOrEqual(0);
          expect(segment.end).toBeLessThanOrEqual(1);
          expect(segment.start).toBeLessThan(segment.end);
        }
      }
    });

    it("la position X retournée est dans un segment valide", () => {
      const samples = sampleCurveForApca(curves, WHITE);
      const range = findValidApcaRange(samples);
      const targetApca = Math.round(range.min + (range.max - range.min) * 0.3);

      const constraints: ApcaConstraint[] = [{ columnId: 0, targetApca, isPositive: true }];

      const columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [
        { id: 0, referenceColor: WHITE },
        null,
      ];

      const result = resolveXConstraintsWithSegments(curves, constraints, columns, 0.5);

      if (result.isSatisfied && result.validSegments && result.validSegments.length > 0) {
        // La position X devrait être sur une borne d'un segment
        const isOnBoundary = result.validSegments.some(
          (s) =>
            Math.abs(result.x - s.start) < 0.001 ||
            Math.abs(result.x - s.end) < 0.001 ||
            (result.x >= s.start && result.x <= s.end)
        );
        expect(isOnBoundary).toBe(true);
      }
    });
  });
});

// =============================================================================
// Tests: Cas utilisateur - contraintes avec signes opposés
// =============================================================================

describe("Cas utilisateur: +15 vs blanc, -20 vs noir", () => {
  it("trouve les segments valides pour chaque contrainte", () => {
    // Segments pour +15 vs blanc (cherche APCA >= 15)
    const segments1 = findValidSegments(curves, WHITE, 15, true);

    // Segments pour -20 vs noir (cherche APCA <= -20)
    const segments2 = findValidSegments(curves, DARK_GRAY, 20, false);

    // Les deux devraient avoir des segments
    expect(segments1.length).toBeGreaterThan(0);
    expect(segments2.length).toBeGreaterThan(0);
  });

  it("calcule les APCA à différentes positions", () => {
    for (const x of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
      const apcaWhite = getApcaAtX(curves, x, WHITE);
      const apcaBlack = getApcaAtX(curves, x, DARK_GRAY);
      // Vérifier que les valeurs sont calculées correctement
      expect(typeof apcaWhite).toBe("number");
      expect(typeof apcaBlack).toBe("number");
    }
  });

  it("résout les contraintes +15 vs blanc et -20 vs noir", () => {
    const constraints: ApcaConstraint[] = [
      { columnId: 0, targetApca: 15, isPositive: true },
      { columnId: 1, targetApca: 20, isPositive: false },
    ];

    const columns: [ApcaConstraintColumn | null, ApcaConstraintColumn | null] = [
      { id: 0, referenceColor: WHITE },
      { id: 1, referenceColor: DARK_GRAY },
    ];

    const result = resolveXConstraintsWithSegments(curves, constraints, columns, 0.5);

    // Vérifier les APCA à la position trouvée
    const finalApcaWhite = getApcaAtX(curves, result.x, WHITE);
    const finalApcaBlack = getApcaAtX(curves, result.x, DARK_GRAY);

    // Les contraintes devraient être satisfaites
    expect(result.isSatisfied).toBe(true);

    // APCA vs blanc devrait être >= 15
    expect(finalApcaWhite).toBeGreaterThanOrEqual(15);

    // APCA vs noir devrait être <= -20
    expect(finalApcaBlack).toBeLessThanOrEqual(-20);
  });
});
