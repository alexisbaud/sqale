/**
 * Composant SamplePointDisplay
 * Affiche un point d'échantillonnage sur la courbe
 */

import type { ColorComponent, CanvasDimensions } from "../types";
import { createScalers } from "./bezier-canvas";
import { SAMPLE_POINT_SIZE, EDITOR_COLORS } from "../constants";

// =============================================================================
// Types
// =============================================================================

interface SamplePointDisplayProps {
  /** Position X normalisée (0-1) */
  x: number;
  /** Valeur Y (dans l'espace de la composante) */
  y: number;
  /** Composante de couleur */
  component: ColorComponent;
  /** Dimensions du canvas */
  dimensions: CanvasDimensions;
  /** Est-ce un point contraint (APCA) */
  isConstrained?: boolean;
  /** Index du point (pour les callbacks) */
  index: number;
  /** Callback au clic sur le point */
  onPointClick?: (index: number) => void;
}

// =============================================================================
// Composant
// =============================================================================

export function SamplePointDisplay({
  x,
  y,
  component,
  dimensions,
  isConstrained = false,
  index,
  onPointClick,
}: SamplePointDisplayProps) {
  const { scaleX, scaleY } = createScalers(dimensions, component);

  // Position en coordonnées SVG
  const svgX = scaleX(x);
  const svgY = scaleY(y);

  const radius = SAMPLE_POINT_SIZE / 2;

  const handleClick = () => {
    onPointClick?.(index);
  };

  // Point contraint : cercle plein noir
  // Point normal : cercle stroke noir, fond transparent
  if (isConstrained) {
    return (
      <circle
        cx={svgX}
        cy={svgY}
        r={radius}
        fill={EDITOR_COLORS.constrainedPointFill}
        stroke="none"
        style={{ cursor: "pointer" }}
        onClick={handleClick}
        data-index={index}
        data-constrained="true"
      />
    );
  }

  return (
    <circle
      cx={svgX}
      cy={svgY}
      r={radius}
      fill="transparent"
      stroke={EDITOR_COLORS.samplePointBorder}
      strokeWidth={2}
      style={{ cursor: "pointer" }}
      onClick={handleClick}
      data-index={index}
      data-constrained="false"
    />
  );
}
