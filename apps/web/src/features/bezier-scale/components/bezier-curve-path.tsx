/**
 * Composant BezierCurvePath
 * Rendu SVG d'une courbe de Bézier
 */

import type { BezierCurve, ColorComponent, CanvasDimensions } from "../types";
import { createScalers } from "./bezier-canvas";
import { generateCurvePath } from "../utils/bezier";
import { CURVE_STROKE_WIDTH, EDITOR_COLORS } from "../constants";

// =============================================================================
// Types
// =============================================================================

interface BezierCurvePathProps {
  /** Courbe à afficher */
  curve: BezierCurve;
  /** Composante de couleur */
  component: ColorComponent;
  /** Dimensions du canvas */
  dimensions: CanvasDimensions;
}

// =============================================================================
// Composant
// =============================================================================

export function BezierCurvePath({ curve, component, dimensions }: BezierCurvePathProps) {
  const { scaleX, scaleY } = createScalers(dimensions, component);

  const pathData = generateCurvePath(curve, scaleX, scaleY);

  if (!pathData) {
    return null;
  }

  return (
    <path
      d={pathData}
      fill="none"
      stroke={EDITOR_COLORS.curve}
      strokeWidth={CURVE_STROKE_WIDTH}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}
