import {
  oklchToHex,
  hexToOklch,
  isInGamut,
  clampToGamut,
  calculateApca,
  calculateApcaFromOklch,
  isValidHex,
  normalizeHex,
  generateColorAtX,
  interpolateOklch,
  normalizeExtendedHex,
  isValidExtendedHexInput,
  isHexWithinOklchLimits,
  validateHexForControlPoint,
} from "./color";
import type { OklchColor } from "../types";

// =============================================================================
// Tests: oklchToHex
// =============================================================================

describe("oklchToHex", () => {
  it("convertit le blanc correctement", () => {
    const hex = oklchToHex(100, 0, 0);
    expect(hex).toBe("#ffffff");
  });

  it("convertit le noir correctement", () => {
    const hex = oklchToHex(0, 0, 0);
    expect(hex).toBe("#000000");
  });

  it("convertit une couleur saturée", () => {
    // Rouge vif en OKLCH
    const hex = oklchToHex(62.8, 0.258, 29.2);
    expect(hex).toBeDefined();
    expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("clamp les couleurs hors gamut", () => {
    // Couleur très saturée qui est hors gamut
    const hex = oklchToHex(70, 0.4, 150);
    expect(hex).toBeDefined();
    expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("gère les valeurs aux limites", () => {
    expect(oklchToHex(0, 0, 0)).toBe("#000000");
    expect(oklchToHex(100, 0, 360)).toBe("#ffffff");
  });
});

// =============================================================================
// Tests: hexToOklch
// =============================================================================

describe("hexToOklch", () => {
  it("convertit le blanc correctement", () => {
    const oklch = hexToOklch("#ffffff");
    expect(oklch).toBeDefined();
    expect(oklch?.l).toBeCloseTo(100, 0);
    expect(oklch?.c).toBeCloseTo(0, 2);
  });

  it("convertit le noir correctement", () => {
    const oklch = hexToOklch("#000000");
    expect(oklch).toBeDefined();
    expect(oklch?.l).toBeCloseTo(0, 0);
  });

  it("gère les codes sans #", () => {
    const oklch = hexToOklch("ff0000");
    expect(oklch).toBeDefined();
    expect(oklch?.l).toBeGreaterThan(0);
  });

  it("retourne null pour un code invalide", () => {
    expect(hexToOklch("invalid")).toBeNull();
    expect(hexToOklch("#gggggg")).toBeNull();
  });

  it("préserve la teinte pour les couleurs saturées", () => {
    // Rouge pur
    const red = hexToOklch("#ff0000");
    expect(red).toBeDefined();
    expect(red?.h).toBeGreaterThan(0);
    expect(red?.h).toBeLessThan(50); // Rouge est autour de 29°

    // Bleu pur
    const blue = hexToOklch("#0000ff");
    expect(blue).toBeDefined();
    expect(blue?.h).toBeGreaterThan(200);
    expect(blue?.h).toBeLessThan(280); // Bleu est autour de 264°
  });
});

// =============================================================================
// Tests: isInGamut
// =============================================================================

describe("isInGamut", () => {
  it("retourne true pour le blanc", () => {
    expect(isInGamut(100, 0, 0)).toBe(true);
  });

  it("retourne true pour le noir", () => {
    expect(isInGamut(0, 0, 0)).toBe(true);
  });

  it("retourne true pour une couleur dans le gamut", () => {
    // Gris moyen
    expect(isInGamut(50, 0, 0)).toBe(true);
  });

  it("retourne false pour une couleur hors gamut", () => {
    // Chroma très élevé à luminosité moyenne
    expect(isInGamut(50, 0.4, 150)).toBe(false);
  });

  it("retourne true pour des couleurs aux limites du gamut", () => {
    // Ces couleurs devraient être dans le gamut
    expect(isInGamut(50, 0.1, 0)).toBe(true);
    expect(isInGamut(70, 0.05, 90)).toBe(true);
  });
});

// =============================================================================
// Tests: clampToGamut
// =============================================================================

describe("clampToGamut", () => {
  it("ne modifie pas significativement une couleur dans le gamut", () => {
    const result = clampToGamut(50, 0.1, 180);

    expect(result.l).toBeCloseTo(50, 0);
    // clampChroma peut légèrement ajuster le chroma
    expect(result.c).toBeCloseTo(0.1, 1);
    expect(result.h).toBeCloseTo(180, 0);
  });

  it("réduit le chroma pour une couleur hors gamut", () => {
    const result = clampToGamut(50, 0.4, 150);

    expect(result.l).toBeCloseTo(50, 0);
    expect(result.c).toBeLessThan(0.4);
    expect(result.h).toBeCloseTo(150, 0);
  });

  it("préserve la luminosité lors du clamping", () => {
    const result = clampToGamut(80, 0.35, 120);

    expect(result.l).toBeCloseTo(80, 0);
  });
});

// =============================================================================
// Tests: calculateApca
// =============================================================================

describe("calculateApca", () => {
  it("retourne un contraste élevé pour noir sur blanc", () => {
    const contrast = calculateApca("#000000", "#ffffff");
    expect(contrast).toBeGreaterThan(100);
  });

  it("retourne un contraste élevé (négatif) pour blanc sur noir", () => {
    const contrast = calculateApca("#ffffff", "#000000");
    // Blanc sur noir = texte clair sur fond foncé = APCA négatif
    expect(contrast).toBeLessThan(-100);
  });

  it("retourne un contraste nul pour couleurs identiques", () => {
    const contrast = calculateApca("#808080", "#808080");
    expect(contrast).toBeCloseTo(0, 0);
  });

  it("retourne un contraste modéré pour des couleurs proches", () => {
    const contrast = calculateApca("#333333", "#666666");
    expect(contrast).toBeGreaterThan(0);
    expect(contrast).toBeLessThan(50);
  });

  it("gère les codes sans #", () => {
    const contrast = calculateApca("000000", "ffffff");
    expect(contrast).toBeGreaterThan(100);
  });
});

// =============================================================================
// Tests: calculateApcaFromOklch
// =============================================================================

describe("calculateApcaFromOklch", () => {
  it("calcule le contraste pour une couleur OKLCH", () => {
    const color: OklchColor = { l: 0, c: 0, h: 0 }; // Noir
    const contrast = calculateApcaFromOklch(color, "#ffffff");
    expect(contrast).toBeGreaterThan(100);
  });

  it("gère les couleurs hors gamut", () => {
    const color: OklchColor = { l: 50, c: 0.4, h: 150 }; // Hors gamut
    const contrast = calculateApcaFromOklch(color, "#ffffff");
    expect(contrast).toBeGreaterThan(0);
  });
});

// =============================================================================
// Tests: isValidHex
// =============================================================================

describe("isValidHex", () => {
  it("valide les codes HEX corrects", () => {
    expect(isValidHex("#ffffff")).toBe(true);
    expect(isValidHex("#000000")).toBe(true);
    expect(isValidHex("#ABC123")).toBe(true);
    expect(isValidHex("ffffff")).toBe(true);
    expect(isValidHex("#fff")).toBe(true);
    expect(isValidHex("abc")).toBe(true);
  });

  it("rejette les codes HEX invalides", () => {
    expect(isValidHex("#gggggg")).toBe(false);
    expect(isValidHex("#12345")).toBe(false);
    expect(isValidHex("invalid")).toBe(false);
    expect(isValidHex("#")).toBe(false);
    expect(isValidHex("")).toBe(false);
  });
});

// =============================================================================
// Tests: normalizeHex
// =============================================================================

describe("normalizeHex", () => {
  it("ajoute # si manquant", () => {
    expect(normalizeHex("ffffff")).toBe("#FFFFFF");
  });

  it("convertit en majuscules", () => {
    expect(normalizeHex("#abcdef")).toBe("#ABCDEF");
  });

  it("étend les codes courts", () => {
    expect(normalizeHex("#fff")).toBe("#FFFFFF");
    expect(normalizeHex("abc")).toBe("#AABBCC");
  });

  it("retourne null pour les codes invalides", () => {
    expect(normalizeHex("invalid")).toBeNull();
    expect(normalizeHex("#12345")).toBeNull();
  });
});

// =============================================================================
// Tests: generateColorAtX
// =============================================================================

describe("generateColorAtX", () => {
  const getL = (x: number) => 100 - x * 100; // 100 à 0
  const getC = () => 0.1; // Constant
  const getH = () => 180; // Constant

  it("génère une couleur au début de la courbe", () => {
    const result = generateColorAtX(0, getL, getC, getH);

    expect(result.oklch.l).toBeCloseTo(100);
    expect(result.hex).toBeDefined();
    expect(result.hex).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("génère une couleur à la fin de la courbe", () => {
    const result = generateColorAtX(1, getL, getC, getH);

    expect(result.oklch.l).toBeCloseTo(0);
  });

  it("détecte les couleurs hors gamut", () => {
    const highChroma = () => 0.4;
    const result = generateColorAtX(0.5, getL, highChroma, getH);

    // Cette couleur pourrait être hors gamut
    expect(typeof result.isOutOfGamut).toBe("boolean");
  });

  it("retourne toujours un HEX valide", () => {
    const result = generateColorAtX(0.5, getL, getC, getH);
    expect(result.hex).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

// =============================================================================
// Tests: interpolateOklch
// =============================================================================

describe("interpolateOklch", () => {
  const white: OklchColor = { l: 100, c: 0, h: 0 };
  const black: OklchColor = { l: 0, c: 0, h: 0 };

  it("retourne la première couleur à t=0", () => {
    const result = interpolateOklch(white, black, 0);

    expect(result.l).toBe(100);
    expect(result.c).toBe(0);
  });

  it("retourne la deuxième couleur à t=1", () => {
    const result = interpolateOklch(white, black, 1);

    expect(result.l).toBe(0);
    expect(result.c).toBe(0);
  });

  it("interpole la luminosité linéairement", () => {
    const result = interpolateOklch(white, black, 0.5);

    expect(result.l).toBe(50);
  });

  it("prend le chemin court pour la teinte", () => {
    const color1: OklchColor = { l: 50, c: 0.1, h: 350 };
    const color2: OklchColor = { l: 50, c: 0.1, h: 10 };

    const result = interpolateOklch(color1, color2, 0.5);

    // Devrait passer par 0/360, pas par 180
    expect(result.h).toBeCloseTo(0, 0);
  });

  it("gère l'interpolation autour de 0°", () => {
    const color1: OklchColor = { l: 50, c: 0.1, h: 10 };
    const color2: OklchColor = { l: 50, c: 0.1, h: 350 };

    const result = interpolateOklch(color1, color2, 0.5);

    // Devrait être autour de 0/360
    expect(result.h).toBeLessThan(20);
  });
});

// =============================================================================
// Tests: normalizeExtendedHex
// =============================================================================

describe("normalizeExtendedHex", () => {
  describe("format 1 caractère", () => {
    it("convertit 'F' en '#FFFFFF'", () => {
      expect(normalizeExtendedHex("F")).toBe("#FFFFFF");
    });

    it("convertit '0' en '#000000'", () => {
      expect(normalizeExtendedHex("0")).toBe("#000000");
    });

    it("convertit 'a' en '#AAAAAA' (minuscule)", () => {
      expect(normalizeExtendedHex("a")).toBe("#AAAAAA");
    });
  });

  describe("format 2 caractères", () => {
    it("convertit '6E' en '#6E6E6E'", () => {
      expect(normalizeExtendedHex("6E")).toBe("#6E6E6E");
    });

    it("convertit 'ff' en '#FFFFFF' (minuscules)", () => {
      expect(normalizeExtendedHex("ff")).toBe("#FFFFFF");
    });

    it("convertit '00' en '#000000'", () => {
      expect(normalizeExtendedHex("00")).toBe("#000000");
    });
  });

  describe("format 3 caractères (RGB)", () => {
    it("convertit 'F6C' en '#FF66CC'", () => {
      expect(normalizeExtendedHex("F6C")).toBe("#FF66CC");
    });

    it("convertit 'fff' en '#FFFFFF'", () => {
      expect(normalizeExtendedHex("fff")).toBe("#FFFFFF");
    });

    it("convertit '000' en '#000000'", () => {
      expect(normalizeExtendedHex("000")).toBe("#000000");
    });

    it("convertit 'abc' en '#AABBCC'", () => {
      expect(normalizeExtendedHex("abc")).toBe("#AABBCC");
    });
  });

  describe("format 6 caractères (RRGGBB)", () => {
    it("convertit 'FF6B2C' en '#FF6B2C'", () => {
      expect(normalizeExtendedHex("FF6B2C")).toBe("#FF6B2C");
    });

    it("convertit 'ffffff' en '#FFFFFF'", () => {
      expect(normalizeExtendedHex("ffffff")).toBe("#FFFFFF");
    });

    it("convertit '000000' en '#000000'", () => {
      expect(normalizeExtendedHex("000000")).toBe("#000000");
    });
  });

  describe("avec préfixe #", () => {
    it("convertit '#F' en '#FFFFFF'", () => {
      expect(normalizeExtendedHex("#F")).toBe("#FFFFFF");
    });

    it("convertit '#6E' en '#6E6E6E'", () => {
      expect(normalizeExtendedHex("#6E")).toBe("#6E6E6E");
    });

    it("convertit '#F6C' en '#FF66CC'", () => {
      expect(normalizeExtendedHex("#F6C")).toBe("#FF66CC");
    });

    it("convertit '#ff6b2c' en '#FF6B2C'", () => {
      expect(normalizeExtendedHex("#ff6b2c")).toBe("#FF6B2C");
    });
  });

  describe("cas invalides", () => {
    it("retourne null pour une chaîne vide", () => {
      expect(normalizeExtendedHex("")).toBeNull();
    });

    it("retourne null pour 4 caractères", () => {
      expect(normalizeExtendedHex("ABCD")).toBeNull();
    });

    it("retourne null pour 5 caractères", () => {
      expect(normalizeExtendedHex("ABCDE")).toBeNull();
    });

    it("retourne null pour 7+ caractères", () => {
      expect(normalizeExtendedHex("ABCDEFG")).toBeNull();
    });

    it("retourne null pour des caractères non-hex", () => {
      expect(normalizeExtendedHex("GHI")).toBeNull();
      expect(normalizeExtendedHex("XYZ")).toBeNull();
      expect(normalizeExtendedHex("12G")).toBeNull();
    });

    it("retourne null pour null/undefined", () => {
      expect(normalizeExtendedHex(null as unknown as string)).toBeNull();
      expect(normalizeExtendedHex(undefined as unknown as string)).toBeNull();
    });
  });
});

// =============================================================================
// Tests: isValidExtendedHexInput
// =============================================================================

describe("isValidExtendedHexInput", () => {
  it("retourne true pour tous les formats valides", () => {
    expect(isValidExtendedHexInput("F")).toBe(true);
    expect(isValidExtendedHexInput("6E")).toBe(true);
    expect(isValidExtendedHexInput("F6C")).toBe(true);
    expect(isValidExtendedHexInput("FF6B2C")).toBe(true);
    expect(isValidExtendedHexInput("#FF6B2C")).toBe(true);
  });

  it("retourne false pour les formats invalides", () => {
    expect(isValidExtendedHexInput("")).toBe(false);
    expect(isValidExtendedHexInput("ABCD")).toBe(false);
    expect(isValidExtendedHexInput("GHI")).toBe(false);
  });
});

// =============================================================================
// Tests: isHexWithinOklchLimits
// =============================================================================

describe("isHexWithinOklchLimits", () => {
  it("retourne true pour le blanc (#FFFFFF)", () => {
    // Blanc : L≈100, C≈0, H=0
    expect(isHexWithinOklchLimits("#FFFFFF")).toBe(true);
  });

  it("retourne true pour le noir (#000000)", () => {
    // Noir : L≈0, C≈0, H=0
    expect(isHexWithinOklchLimits("#000000")).toBe(true);
  });

  it("retourne true pour des couleurs sRGB standard", () => {
    expect(isHexWithinOklchLimits("#FF0000")).toBe(true); // Rouge
    expect(isHexWithinOklchLimits("#00FF00")).toBe(true); // Vert
    expect(isHexWithinOklchLimits("#0000FF")).toBe(true); // Bleu
    expect(isHexWithinOklchLimits("#808080")).toBe(true); // Gris
  });

  it("retourne true pour des couleurs avec chroma modéré", () => {
    // Couleur avec C autour de 0.15 (bien sous la limite de 0.4)
    expect(isHexWithinOklchLimits("#FF6B2C")).toBe(true);
    expect(isHexWithinOklchLimits("#3B82F6")).toBe(true);
  });

  it("retourne false pour un code HEX invalide", () => {
    expect(isHexWithinOklchLimits("invalid")).toBe(false);
    expect(isHexWithinOklchLimits("#GGGGGG")).toBe(false);
  });
});

// =============================================================================
// Tests: validateHexForControlPoint
// =============================================================================

describe("validateHexForControlPoint", () => {
  describe("formats valides", () => {
    it("valide et retourne les valeurs pour un HEX standard", () => {
      const result = validateHexForControlPoint("#FF6B2C");

      expect(result).not.toBeNull();
      expect(result?.hex).toBe("#FF6B2C");
      expect(result?.oklch.l).toBeGreaterThan(0);
      expect(result?.oklch.l).toBeLessThan(100);
      expect(result?.oklch.c).toBeGreaterThan(0);
      expect(result?.oklch.c).toBeLessThan(0.4);
    });

    it("valide un format 1 caractère", () => {
      const result = validateHexForControlPoint("F");

      expect(result).not.toBeNull();
      expect(result?.hex).toBe("#FFFFFF");
      expect(result?.oklch.l).toBeCloseTo(100, 0);
    });

    it("valide un format 2 caractères", () => {
      const result = validateHexForControlPoint("80");

      expect(result).not.toBeNull();
      expect(result?.hex).toBe("#808080");
      expect(result?.oklch.l).toBeCloseTo(60, -1); // ~60% pour gris moyen
    });

    it("valide un format 3 caractères", () => {
      const result = validateHexForControlPoint("F00");

      expect(result).not.toBeNull();
      expect(result?.hex).toBe("#FF0000");
    });

    it("valide un format 6 caractères sans #", () => {
      const result = validateHexForControlPoint("3B82F6");

      expect(result).not.toBeNull();
      expect(result?.hex).toBe("#3B82F6");
    });
  });

  describe("arrondis", () => {
    /** Compte le nombre de décimales d'un nombre */
    function countDecimals(n: number): number {
      const str = n.toString();
      const dotIndex = str.indexOf(".");
      return dotIndex === -1 ? 0 : str.length - dotIndex - 1;
    }

    it("arrondit L à 2 décimales", () => {
      const result = validateHexForControlPoint("#808080");

      if (!result) {
        throw new Error("Expected result to not be null");
      }
      expect(countDecimals(result.oklch.l)).toBeLessThanOrEqual(2);
    });

    it("arrondit C à 3 décimales", () => {
      const result = validateHexForControlPoint("#FF6B2C");

      if (!result) {
        throw new Error("Expected result to not be null");
      }
      expect(countDecimals(result.oklch.c)).toBeLessThanOrEqual(3);
    });

    it("arrondit H à 2 décimales", () => {
      const result = validateHexForControlPoint("#FF6B2C");

      if (!result) {
        throw new Error("Expected result to not be null");
      }
      expect(countDecimals(result.oklch.h)).toBeLessThanOrEqual(2);
    });
  });

  describe("cas invalides", () => {
    it("retourne null pour un format invalide", () => {
      expect(validateHexForControlPoint("")).toBeNull();
      expect(validateHexForControlPoint("ABCD")).toBeNull();
      expect(validateHexForControlPoint("GHI")).toBeNull();
    });

    it("retourne null pour des caractères non-hex", () => {
      expect(validateHexForControlPoint("XYZ")).toBeNull();
      expect(validateHexForControlPoint("#GGHHII")).toBeNull();
    });
  });

  describe("limites OKLCH", () => {
    it("accepte les couleurs aux limites", () => {
      // Blanc (L=100) et Noir (L=0) sont aux limites
      expect(validateHexForControlPoint("#FFFFFF")).not.toBeNull();
      expect(validateHexForControlPoint("#000000")).not.toBeNull();
    });

    it("accepte les couleurs saturées dans les limites", () => {
      // Rouge pur a un chroma d'environ 0.26, sous la limite de 0.4
      const red = validateHexForControlPoint("#FF0000");
      expect(red).not.toBeNull();
      expect(red?.oklch.c).toBeLessThan(0.4);
    });
  });
});
