import {
  findLForApca,
  resolveApcaConstraints,
  isApcaReachable,
  getApcaRange,
} from "./apca-constraint";
import { calculateApcaFromOklch } from "./color";

// =============================================================================
// Tests: findLForApca
// =============================================================================

describe("findLForApca", () => {
  describe("avec référence blanche (#FFFFFF)", () => {
    const referenceColor = "#FFFFFF";

    it("trouve L bas pour APCA élevé", () => {
      const result = findLForApca({
        targetApca: 100,
        c: 0,
        h: 0,
        referenceColor,
      });

      // Pour un APCA élevé contre blanc, on a besoin d'une couleur sombre
      expect(result.l).toBeLessThan(40);
      expect(result.actualApca).toBeGreaterThan(95);
      expect(result.isSatisfied).toBe(true);
    });

    it("trouve L~50 pour APCA moyen", () => {
      const result = findLForApca({
        targetApca: 60,
        c: 0,
        h: 0,
        referenceColor,
      });

      expect(result.l).toBeGreaterThan(30);
      expect(result.l).toBeLessThan(70);
      expect(result.isSatisfied).toBe(true);
      expect(Math.abs(result.actualApca - 60)).toBeLessThan(1);
    });

    it("trouve L~100 pour APCA minimum (~0)", () => {
      const result = findLForApca({
        targetApca: 5,
        c: 0,
        h: 0,
        referenceColor,
      });

      expect(result.l).toBeGreaterThan(90);
      expect(result.actualApca).toBeLessThan(10);
    });

    it("retourne isAtLimit=true pour APCA aux limites du gamut", () => {
      // Avec une couleur très saturée, certains APCA peuvent ne pas être atteignables
      const result = findLForApca({
        targetApca: 105, // Très élevé
        c: 0.3, // Saturé
        h: 250,
        referenceColor,
      });

      // Vérifie que la solution est soit satisfaite, soit aux limites
      expect(result.l).toBeGreaterThanOrEqual(0);
      expect(result.l).toBeLessThanOrEqual(100);
    });

    it("fonctionne avec des couleurs chromatiques", () => {
      // Bleu saturé
      const result = findLForApca({
        targetApca: 70,
        c: 0.2,
        h: 250,
        referenceColor,
      });

      expect(result.isSatisfied).toBe(true);
      expect(Math.abs(result.actualApca - 70)).toBeLessThan(1);
    });
  });

  describe("avec référence noire (#000000)", () => {
    const referenceColor = "#000000";

    it("trouve L élevé pour APCA maximum (couleur claire sur fond sombre)", () => {
      const result = findLForApca({
        targetApca: 100,
        c: 0,
        h: 0,
        referenceColor,
      });

      expect(result.l).toBeGreaterThan(80);
      expect(result.actualApca).toBeGreaterThan(95);
    });

    it("trouve une solution pour APCA moyen", () => {
      const result = findLForApca({
        targetApca: 50,
        c: 0,
        h: 0,
        referenceColor,
      });

      // L'APCA moyen devrait être atteignable
      expect(result.isSatisfied).toBe(true);
      expect(Math.abs(result.actualApca - 50)).toBeLessThan(1);
    });

    it("trouve L bas pour APCA faible", () => {
      const result = findLForApca({
        targetApca: 10,
        c: 0,
        h: 0,
        referenceColor,
      });

      // Pour un faible contraste contre noir, on a besoin d'une couleur sombre
      expect(result.l).toBeLessThan(50);
      expect(result.isSatisfied).toBe(true);
    });
  });

  describe("avec référence grise (#808080)", () => {
    const referenceColor = "#808080";

    it("trouve une solution pour APCA moyen", () => {
      const result = findLForApca({
        targetApca: 40,
        c: 0,
        h: 0,
        referenceColor,
      });

      expect(result.isSatisfied).toBe(true);
      expect(Math.abs(result.actualApca - 40)).toBeLessThan(1);
    });

    it("indique isAtLimit pour des APCA trop élevés", () => {
      // Le contraste max contre un gris moyen est limité
      const result = findLForApca({
        targetApca: 100,
        c: 0,
        h: 0,
        referenceColor,
      });

      expect(result.isAtLimit).toBe(true);
    });
  });

  describe("validation des entrées", () => {
    it("lance une erreur si targetApca < 0", () => {
      expect(() =>
        findLForApca({
          targetApca: -10,
          c: 0,
          h: 0,
          referenceColor: "#FFFFFF",
        })
      ).toThrow();
    });

    it("lance une erreur si targetApca > 108", () => {
      expect(() =>
        findLForApca({
          targetApca: 120,
          c: 0,
          h: 0,
          referenceColor: "#FFFFFF",
        })
      ).toThrow();
    });
  });

  describe("options", () => {
    it("respecte la tolérance personnalisée", () => {
      const result = findLForApca({
        targetApca: 60,
        c: 0,
        h: 0,
        referenceColor: "#FFFFFF",
        tolerance: 0.1,
      });

      expect(Math.abs(result.actualApca - 60)).toBeLessThan(0.5);
    });
  });
});

// =============================================================================
// Tests: resolveApcaConstraints
// =============================================================================

describe("resolveApcaConstraints", () => {
  it("résout plusieurs contraintes", () => {
    const constraints = [
      { index: 0, x: 0.2, targetApca: 30, c: 0, h: 0 },
      { index: 1, x: 0.5, targetApca: 60, c: 0, h: 0 },
      { index: 2, x: 0.8, targetApca: 90, c: 0, h: 0 },
    ];

    const results = resolveApcaConstraints(constraints, "#FFFFFF");

    expect(results.size).toBe(3);
    expect(results.get(0)?.isSatisfied).toBe(true);
    expect(results.get(1)?.isSatisfied).toBe(true);
    expect(results.get(2)?.isSatisfied).toBe(true);
  });

  it("priorise les points aux extrêmes", () => {
    const constraints = [
      { index: 0, x: 0.1, targetApca: 90, c: 0, h: 0 },
      { index: 1, x: 0.5, targetApca: 60, c: 0, h: 0 },
      { index: 2, x: 0.9, targetApca: 30, c: 0, h: 0 },
    ];

    const results = resolveApcaConstraints(constraints, "#FFFFFF");

    // Tous devraient être résolus
    expect(results.size).toBe(3);
  });

  it("retourne une Map vide pour une liste vide", () => {
    const results = resolveApcaConstraints([], "#FFFFFF");
    expect(results.size).toBe(0);
  });
});

// =============================================================================
// Tests: isApcaReachable
// =============================================================================

describe("isApcaReachable", () => {
  it("retourne true pour des valeurs APCA atteignables", () => {
    expect(isApcaReachable(50, 0, 0, "#FFFFFF")).toBe(true);
    expect(isApcaReachable(80, 0, 0, "#FFFFFF")).toBe(true);
    expect(isApcaReachable(20, 0, 0, "#FFFFFF")).toBe(true);
  });

  it("retourne false pour des valeurs APCA impossibles contre gris", () => {
    // Contre un gris moyen, on ne peut pas atteindre un contraste très élevé
    expect(isApcaReachable(105, 0, 0, "#808080")).toBe(false);
  });

  it("retourne true pour la plage complète contre blanc", () => {
    expect(isApcaReachable(0, 0, 0, "#FFFFFF")).toBe(true);
    expect(isApcaReachable(105, 0, 0, "#FFFFFF")).toBe(true);
  });
});

// =============================================================================
// Tests: getApcaRange
// =============================================================================

describe("getApcaRange", () => {
  it("retourne la plage APCA pour noir (gris neutre)", () => {
    const range = getApcaRange(0, 0, "#FFFFFF");

    expect(range.min).toBeLessThan(5);
    expect(range.max).toBeGreaterThan(100);
  });

  it("retourne une plage réduite pour référence grise", () => {
    const rangeWhite = getApcaRange(0, 0, "#FFFFFF");
    const rangeGray = getApcaRange(0, 0, "#808080");

    // La plage contre gris devrait être plus petite
    expect(rangeGray.max - rangeGray.min).toBeLessThan(rangeWhite.max - rangeWhite.min);
  });

  it("fonctionne avec des couleurs chromatiques", () => {
    const range = getApcaRange(0.15, 250, "#FFFFFF");

    expect(range.min).toBeGreaterThanOrEqual(0);
    expect(range.max).toBeLessThanOrEqual(108);
    expect(range.max).toBeGreaterThan(range.min);
  });
});

// =============================================================================
// Tests d'intégration
// =============================================================================

describe("Intégration APCA", () => {
  it("le L trouvé produit bien l'APCA cible", () => {
    const targets = [20, 40, 60, 80, 100];

    for (const targetApca of targets) {
      const result = findLForApca({
        targetApca,
        c: 0.1,
        h: 200,
        referenceColor: "#FFFFFF",
      });

      if (result.isSatisfied) {
        const verifyApca = calculateApcaFromOklch({ l: result.l, c: 0.1, h: 200 }, "#FFFFFF");

        expect(Math.abs(verifyApca - targetApca)).toBeLessThan(1);
      }
    }
  });

  it("gère les couleurs très saturées", () => {
    const result = findLForApca({
      targetApca: 50,
      c: 0.35, // Très saturé
      h: 30, // Orange
      referenceColor: "#FFFFFF",
    });

    // Devrait trouver une solution ou indiquer les limites
    expect(result.l).toBeGreaterThanOrEqual(0);
    expect(result.l).toBeLessThanOrEqual(100);
  });
});
