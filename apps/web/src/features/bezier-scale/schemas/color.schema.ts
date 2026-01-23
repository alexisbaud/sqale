/**
 * Schémas de validation Zod pour les couleurs
 */

import { z } from "zod";

// =============================================================================
// Schémas de base
// =============================================================================

/**
 * Schéma pour un code HEX valide
 * Accepte les formats #RGB, #RRGGBB, RGB, RRGGBB
 */
export const HexColorSchema = z
  .string()
  .regex(/^#?([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, "Format HEX invalide. Utilisez #RRGGBB ou #RGB")
  .transform((val) => {
    // Normaliser : ajouter # si manquant
    const hex = val.startsWith("#") ? val : `#${val}`;
    // Convertir en majuscules
    return hex.toUpperCase();
  });

/**
 * Schéma pour une valeur de luminosité OKLCH (L)
 */
export const LightnessSchema = z
  .number()
  .min(0, "La luminosité doit être >= 0")
  .max(100, "La luminosité doit être <= 100");

/**
 * Schéma pour une valeur de chroma OKLCH (C)
 */
export const ChromaSchema = z
  .number()
  .min(0, "Le chroma doit être >= 0")
  .max(0.4, "Le chroma doit être <= 0.4");

/**
 * Schéma pour une valeur de teinte OKLCH (H)
 */
export const HueSchema = z
  .number()
  .min(0, "La teinte doit être >= 0")
  .max(360, "La teinte doit être <= 360");

/**
 * Schéma pour une couleur OKLCH complète
 */
export const OklchColorSchema = z.object({
  l: LightnessSchema,
  c: ChromaSchema,
  h: HueSchema,
});

/**
 * Schéma pour une valeur APCA
 */
export const ApcaValueSchema = z
  .number()
  .min(0, "La valeur APCA doit être >= 0")
  .max(108, "La valeur APCA doit être <= 108");

// =============================================================================
// Schémas pour les inputs utilisateur
// =============================================================================

/**
 * Schéma pour un input HEX depuis un champ texte
 * Plus permissif (accepte les espaces) et transforme la valeur
 */
export const HexInputSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/\s/g, "")) // Supprimer les espaces
  .pipe(HexColorSchema);

/**
 * Schéma pour un nom de couleur
 */
export const ColorNameSchema = z
  .string()
  .min(1, "Le nom ne peut pas être vide")
  .max(50, "Le nom est trop long (max 50 caractères)")
  .regex(
    /^[a-zA-Z0-9\-_\s]+$/,
    "Le nom ne peut contenir que des lettres, chiffres, espaces, tirets et underscores"
  );

/**
 * Schéma pour un input numérique depuis un champ texte
 * Convertit une string en nombre avec validation
 */
export const NumericInputSchema = z
  .string()
  .trim()
  .transform((val) => {
    const num = parseFloat(val);
    if (isNaN(num)) {
      throw new Error("Valeur numérique invalide");
    }
    return num;
  });

// =============================================================================
// Types dérivés
// =============================================================================

export type HexColor = z.output<typeof HexColorSchema>;
export type OklchColorInput = z.input<typeof OklchColorSchema>;
export type OklchColorOutput = z.output<typeof OklchColorSchema>;
export type ApcaValue = z.output<typeof ApcaValueSchema>;
export type ColorName = z.output<typeof ColorNameSchema>;

// =============================================================================
// Fonctions de validation
// =============================================================================

/**
 * Valide un code HEX et retourne le résultat
 */
export function validateHex(
  value: string
): { success: true; data: string } | { success: false; error: string } {
  const result = HexInputSchema.safeParse(value);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, error: result.error.issues[0]?.message ?? "Format invalide" };
}

/**
 * Valide un nom de couleur et retourne le résultat
 */
export function validateColorName(
  value: string
): { success: true; data: string } | { success: false; error: string } {
  const result = ColorNameSchema.safeParse(value);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, error: result.error.issues[0]?.message ?? "Nom invalide" };
}

/**
 * Valide une valeur APCA et retourne le résultat
 */
export function validateApca(
  value: number
): { success: true; data: number } | { success: false; error: string } {
  const result = ApcaValueSchema.safeParse(value);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, error: result.error.issues[0]?.message ?? "Valeur APCA invalide" };
}

/**
 * Vérifie si un code HEX est valide (pour rétro-compatibilité)
 */
export function isValidHexSchema(hex: string): boolean {
  return HexInputSchema.safeParse(hex).success;
}
