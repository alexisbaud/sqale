/**
 * Utilitaires pour les conversions de couleurs et le calcul APCA
 *
 * Ces fonctions retournent `null` en cas de données invalides (ex: couleur hors gamut).
 * Les erreurs inattendues (bugs) sont propagées via `ColorConversionError`.
 */

import { oklch, formatHex, parse, displayable, clampChroma } from "culori";
import { calcAPCA } from "apca-w3";
import { logger } from "@/lib/logger";
import type { OklchColor } from "../types";
import { isValidHexSchema } from "../schemas";

// =============================================================================
// Erreurs typées
// =============================================================================

/**
 * Erreur de conversion de couleur
 * Utilisée pour les erreurs inattendues (pas les données invalides)
 */
export class ColorConversionError extends Error {
  constructor(
    message: string,
    public readonly colorValue: string | { l: number; c: number; h: number },
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = "ColorConversionError";
  }
}

/**
 * Erreur de calcul APCA
 */
export class ApcaCalculationError extends Error {
  constructor(
    message: string,
    public readonly foreground: string,
    public readonly background: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = "ApcaCalculationError";
  }
}

// =============================================================================
// Conversions de couleurs
// =============================================================================

/**
 * Convertit une couleur OKLCH vers HEX
 * Note: culori utilise L dans la plage 0-1, nous utilisons 0-100
 *
 * @param l - Luminosité (0-100)
 * @param c - Chroma (0-0.4)
 * @param h - Teinte (0-360)
 * @returns Code HEX ou null si conversion impossible
 */
export function oklchToHex(l: number, c: number, h: number): string | null {
  try {
    const color = oklch({
      mode: "oklch",
      l: l / 100, // Convertir de 0-100 à 0-1
      c,
      h,
    });

    if (!color) {
      return null;
    }

    // Si la couleur est hors gamut, on la clamp
    const clampedColor = clampChroma(color, "oklch");
    const hex = formatHex(clampedColor);

    return hex ?? null;
  } catch (error) {
    logger.warn("OKLCH to HEX conversion failed", {
      l,
      c,
      h,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Convertit un code HEX vers OKLCH
 *
 * @param hex - Code HEX (avec ou sans #)
 * @returns Valeurs OKLCH ou null si invalide
 */
export function hexToOklch(hex: string): OklchColor | null {
  try {
    const normalizedHex = hex.startsWith("#") ? hex : `#${hex}`;
    const parsed = parse(normalizedHex);

    if (!parsed) {
      return null;
    }

    const oklchColor = oklch(parsed);

    if (!oklchColor) {
      return null;
    }

    return {
      l: (oklchColor.l ?? 0) * 100, // Convertir de 0-1 à 0-100
      c: oklchColor.c ?? 0,
      h: oklchColor.h ?? 0,
    };
  } catch (error) {
    logger.warn("HEX to OKLCH conversion failed", {
      hex,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Vérifie si une couleur OKLCH est dans le gamut sRGB
 *
 * @param l - Luminosité (0-100)
 * @param c - Chroma (0-0.4)
 * @param h - Teinte (0-360)
 * @returns true si la couleur est affichable en sRGB
 */
export function isInGamut(l: number, c: number, h: number): boolean {
  try {
    const color = oklch({
      mode: "oklch",
      l: l / 100,
      c,
      h,
    });

    return color ? displayable(color) : false;
  } catch (error) {
    logger.warn("Gamut check failed", {
      l,
      c,
      h,
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

/**
 * Clamp une couleur OKLCH pour qu'elle soit dans le gamut sRGB
 * Réduit le chroma tout en préservant la luminosité et la teinte
 *
 * @param l - Luminosité (0-100)
 * @param c - Chroma (0-0.4)
 * @param h - Teinte (0-360)
 * @returns Couleur OKLCH dans le gamut
 */
export function clampToGamut(l: number, c: number, h: number): OklchColor {
  try {
    const color = oklch({
      mode: "oklch",
      l: l / 100,
      c,
      h,
    });

    if (!color) {
      return { l, c: 0, h };
    }

    const clamped = clampChroma(color, "oklch");
    const clampedOklch = oklch(clamped);

    if (!clampedOklch) {
      return { l, c: 0, h };
    }

    return {
      l: (clampedOklch.l ?? 0) * 100,
      c: clampedOklch.c ?? 0,
      h: clampedOklch.h ?? h,
    };
  } catch (error) {
    logger.warn("Clamp to gamut failed, returning fallback", {
      l,
      c,
      h,
      error: error instanceof Error ? error.message : String(error),
    });
    return { l, c: 0, h };
  }
}

// =============================================================================
// Calcul APCA
// =============================================================================

/**
 * Calcule le contraste APCA entre deux couleurs
 *
 * @param foreground - Couleur du texte (HEX)
 * @param background - Couleur de fond (HEX)
 * @param options.throwOnError - Si true, lance une exception au lieu de retourner 0
 * @returns Valeur de contraste APCA (0-108)
 * @throws {ApcaCalculationError} Si throwOnError est true et le calcul échoue
 */
export function calculateApca(
  foreground: string,
  background: string,
  options?: { throwOnError?: boolean }
): number {
  try {
    const fgHex = foreground.startsWith("#") ? foreground : `#${foreground}`;
    const bgHex = background.startsWith("#") ? background : `#${background}`;

    const contrast = calcAPCA(fgHex, bgHex);

    // calcAPCA retourne un nombre ou une chaîne selon la version
    // On garde la valeur signée pour les contraintes:
    // - Positif = texte foncé sur fond clair
    // - Négatif = texte clair sur fond foncé
    const numericContrast = typeof contrast === "string" ? parseFloat(contrast) : contrast;

    return numericContrast;
  } catch (error) {
    logger.warn("APCA calculation failed", {
      foreground,
      background,
      error: error instanceof Error ? error.message : String(error),
    });

    if (options?.throwOnError) {
      throw new ApcaCalculationError(
        `APCA calculation failed for foreground=${foreground}, background=${background}`,
        foreground,
        background,
        error
      );
    }

    return 0;
  }
}

/**
 * Calcule le contraste APCA à partir de valeurs OKLCH
 *
 * @param foregroundOklch - Couleur du texte en OKLCH
 * @param background - Couleur de fond (HEX)
 * @returns Valeur de contraste APCA (0-108)
 */
export function calculateApcaFromOklch(foregroundOklch: OklchColor, background: string): number {
  const foregroundHex = oklchToHex(foregroundOklch.l, foregroundOklch.c, foregroundOklch.h);

  if (!foregroundHex) {
    return 0;
  }

  return calculateApca(foregroundHex, background);
}

// =============================================================================
// Validation
// =============================================================================

/**
 * Vérifie si un code HEX est valide
 *
 * @param hex - Code HEX à valider
 * @returns true si le code est valide
 * @see {@link isValidHexSchema} pour la version avec schéma Zod
 */
export function isValidHex(hex: string): boolean {
  return isValidHexSchema(hex);
}

/**
 * Normalise un code HEX (ajoute # si manquant, convertit en majuscules)
 *
 * @param hex - Code HEX à normaliser
 * @returns Code HEX normalisé ou null si invalide
 */
export function normalizeHex(hex: string): string | null {
  if (!isValidHex(hex)) {
    return null;
  }

  let normalized = hex.startsWith("#") ? hex : `#${hex}`;
  normalized = normalized.toUpperCase();

  // Convertir les codes courts (3 caractères) en longs (6 caractères)
  if (normalized.length === 4) {
    const r = normalized[1];
    const g = normalized[2];
    const b = normalized[3];
    normalized = `#${r}${r}${g}${g}${b}${b}`;
  }

  return normalized;
}

// =============================================================================
// Génération de couleurs
// =============================================================================

/**
 * Génère une couleur à partir des courbes L, C, H pour une position X donnée
 *
 * @param x - Position X normalisée (0-1)
 * @param getL - Fonction qui retourne L pour un X donné
 * @param getC - Fonction qui retourne C pour un X donné
 * @param getH - Fonction qui retourne H pour un X donné
 * @returns Informations de couleur complètes
 */
export function generateColorAtX(
  x: number,
  getL: (x: number) => number,
  getC: (x: number) => number,
  getH: (x: number) => number
): {
  oklch: OklchColor;
  hex: string;
  isOutOfGamut: boolean;
} {
  const l = getL(x);
  const c = getC(x);
  const h = getH(x);

  const isOutOfGamut = !isInGamut(l, c, h);

  // Toujours générer un HEX valide (clampé si nécessaire)
  const hex = oklchToHex(l, c, h) ?? "#000000";

  return {
    oklch: { l, c, h },
    hex,
    isOutOfGamut,
  };
}

/**
 * Interpole linéairement entre deux couleurs OKLCH
 *
 * @param color1 - Première couleur
 * @param color2 - Deuxième couleur
 * @param t - Position d'interpolation (0-1)
 * @returns Couleur interpolée
 */
export function interpolateOklch(color1: OklchColor, color2: OklchColor, t: number): OklchColor {
  // Gérer l'interpolation de teinte (chemin le plus court sur le cercle)
  let h1 = color1.h;
  let h2 = color2.h;

  // Si la différence est > 180°, prendre le chemin court
  if (Math.abs(h2 - h1) > 180) {
    if (h2 > h1) {
      h1 += 360;
    } else {
      h2 += 360;
    }
  }

  const h = ((1 - t) * h1 + t * h2) % 360;

  return {
    l: (1 - t) * color1.l + t * color2.l,
    c: (1 - t) * color1.c + t * color2.c,
    h: h < 0 ? h + 360 : h,
  };
}

// =============================================================================
// Normalisation HEX étendue (pour édition manuelle)
// =============================================================================

/**
 * Regex pour valider les caractères HEX
 */
const HEX_CHAR_REGEX = /^[0-9a-fA-F]+$/;

/**
 * Normalise un input HEX étendu vers le format #RRGGBB
 *
 * Formats supportés :
 * - 1 caractère : "F" → "#FFFFFF" (répétition ×6)
 * - 2 caractères : "6E" → "#6E6E6E" (répétition ×3)
 * - 3 caractères : "F6C" → "#FF66CC" (expansion RGB)
 * - 6 caractères : "FF6B2C" → "#FF6B2C"
 * - Avec ou sans # en préfixe
 *
 * @param input - Input utilisateur (F, 6E, RGB, RRGGBB, #RRGGBB)
 * @returns Code HEX normalisé (#RRGGBB) ou null si invalide
 *
 * @example
 * normalizeExtendedHex("F")       // "#FFFFFF"
 * normalizeExtendedHex("6E")      // "#6E6E6E"
 * normalizeExtendedHex("F6C")     // "#FF66CC"
 * normalizeExtendedHex("FF6B2C")  // "#FF6B2C"
 * normalizeExtendedHex("#ff6b2c") // "#FF6B2C"
 */
export function normalizeExtendedHex(input: string): string | null {
  if (!input || typeof input !== "string") {
    return null;
  }

  // Retirer le # si présent et convertir en majuscules
  const cleaned = input.startsWith("#") ? input.slice(1) : input;
  const upper = cleaned.toUpperCase();

  // Vérifier que tous les caractères sont valides
  if (!HEX_CHAR_REGEX.test(upper)) {
    return null;
  }

  switch (upper.length) {
    case 1:
      // "F" → "#FFFFFF"
      return `#${upper.repeat(6)}`;

    case 2:
      // "6E" → "#6E6E6E"
      return `#${upper.repeat(3)}`;

    case 3:
      // "F6C" → "#FF66CC"
      return `#${upper[0]}${upper[0]}${upper[1]}${upper[1]}${upper[2]}${upper[2]}`;

    case 6:
      // "FF6B2C" → "#FF6B2C"
      return `#${upper}`;

    default:
      // Longueur non supportée
      return null;
  }
}

/**
 * Vérifie si un input correspond à un format HEX étendu valide
 *
 * @param input - Input à valider
 * @returns true si l'input peut être normalisé en HEX valide
 */
export function isValidExtendedHexInput(input: string): boolean {
  return normalizeExtendedHex(input) !== null;
}

// =============================================================================
// Validation pour points de contrôle
// =============================================================================

/** Limites OKLCH pour les points de contrôle */
const OKLCH_LIMITS = {
  l: { min: 0, max: 100 },
  c: { min: 0, max: 0.4 },
  h: { min: 0, max: 360 },
} as const;

/** Tolérance pour les comparaisons floating-point */
const EPSILON = 1e-10;

/**
 * Vérifie si une couleur HEX produit des valeurs OKLCH dans les limites acceptées
 *
 * @param hex - Code HEX normalisé (#RRGGBB)
 * @returns true si L ∈ [0,100], C ∈ [0,0.4], H ∈ [0,360]
 */
export function isHexWithinOklchLimits(hex: string): boolean {
  const oklch = hexToOklch(hex);

  if (!oklch) {
    return false;
  }

  const { l, c, h } = oklch;

  // Utiliser une tolérance pour les erreurs de floating-point
  return (
    l >= OKLCH_LIMITS.l.min - EPSILON &&
    l <= OKLCH_LIMITS.l.max + EPSILON &&
    c >= OKLCH_LIMITS.c.min - EPSILON &&
    c <= OKLCH_LIMITS.c.max + EPSILON &&
    h >= OKLCH_LIMITS.h.min - EPSILON &&
    h <= OKLCH_LIMITS.h.max + EPSILON
  );
}

/**
 * Valide un input HEX pour utilisation dans un point de contrôle
 *
 * Combine : normalisation étendue + conversion OKLCH + validation limites
 *
 * @param input - Input utilisateur (formats étendus acceptés)
 * @returns Objet avec le HEX normalisé et les valeurs OKLCH arrondies, ou null si invalide
 *
 * @example
 * validateHexForControlPoint("F6C")
 * // { hex: "#FF66CC", oklch: { l: 72.35, c: 0.189, h: 0.567 } }
 *
 * validateHexForControlPoint("invalid")
 * // null
 */
export function validateHexForControlPoint(input: string): {
  hex: string;
  oklch: { l: number; c: number; h: number };
} | null {
  // Étape 1 : Normaliser l'input
  const normalizedHex = normalizeExtendedHex(input);

  if (!normalizedHex) {
    return null;
  }

  // Étape 2 : Convertir en OKLCH
  const oklch = hexToOklch(normalizedHex);

  if (!oklch) {
    return null;
  }

  // Étape 3 : Vérifier les limites (avec tolérance floating-point)
  const { l, c, h } = oklch;

  if (
    l < OKLCH_LIMITS.l.min - EPSILON ||
    l > OKLCH_LIMITS.l.max + EPSILON ||
    c < OKLCH_LIMITS.c.min - EPSILON ||
    c > OKLCH_LIMITS.c.max + EPSILON ||
    h < OKLCH_LIMITS.h.min - EPSILON ||
    h > OKLCH_LIMITS.h.max + EPSILON
  ) {
    return null;
  }

  // Étape 4 : Arrondir les valeurs selon les précisions spécifiées
  return {
    hex: normalizedHex,
    oklch: {
      l: Math.round(l * 100) / 100, // 2 décimales
      c: Math.round(c * 1000) / 1000, // 3 décimales
      h: Math.round(h * 100) / 100, // 2 décimales
    },
  };
}
