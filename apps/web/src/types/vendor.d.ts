/**
 * Déclarations de types pour les modules sans types natifs
 */

// =============================================================================
// culori
// =============================================================================

declare module "culori" {
  export interface Color {
    mode: string;
  }

  export interface OklchColor extends Color {
    mode: "oklch";
    l?: number;
    c?: number;
    h?: number;
    alpha?: number;
  }

  export interface RgbColor extends Color {
    mode: "rgb";
    r?: number;
    g?: number;
    b?: number;
    alpha?: number;
  }

  export function oklch(color: Color | OklchColor | string): OklchColor | undefined;
  export function formatHex(color: Color): string | undefined;
  export function parse(color: string): Color | undefined;
  export function displayable(color: Color): boolean;
  export function clampChroma<T extends Color>(color: T, mode?: string): T;
}

// =============================================================================
// apca-w3
// =============================================================================

declare module "apca-w3" {
  export function calcAPCA(
    foreground: string | [number, number, number],
    background: string | [number, number, number]
  ): number | string;

  export function reverseAPCA(
    contrast: number,
    background: string | [number, number, number],
    mode?: "white" | "black"
  ): number | string;

  export function sRGBtoY(color: string | [number, number, number]): number;

  export function fontLookupAPCA(contrast: number): {
    font: number;
    weight: number;
  };
}
