/**
 * Composant BezierCanvas
 * Canvas SVG pour afficher une courbe de Bézier avec grille
 */

import { useRef, useEffect, type ReactNode } from "react";
import type { ColorComponent, CanvasDimensions } from "../types";
import {
  CANVAS_MIN_HEIGHT,
  COMPONENT_LIMITS,
  COMPONENT_LABELS,
  COMPONENT_UNITS,
  EDITOR_COLORS,
} from "../constants";
import { roundToPrecision } from "../utils/bezier";
import { useCanvasSize } from "../hooks";

// Re-export pour la rétro-compatibilité
export type { CanvasDimensions } from "../types";

// =============================================================================
// Types
// =============================================================================

interface BezierCanvasProps {
  /** Composante de couleur (L, C ou H) */
  component: ColorComponent;
  /** Contenu à afficher dans le canvas (courbe, points) */
  children?: ReactNode;
  /** Callback quand les dimensions changent */
  onDimensionsChange?: (dimensions: CanvasDimensions) => void;
  /** Callback pour obtenir la référence SVG */
  onSvgRef?: (ref: SVGSVGElement | null) => void;
}

// =============================================================================
// Sous-composants
// =============================================================================

interface GridProps {
  dimensions: CanvasDimensions;
}

/**
 * Grille de fond du canvas
 */
function Grid({ dimensions }: GridProps) {
  const { plotArea } = dimensions;
  const gridLines = 5; // 0%, 25%, 50%, 75%, 100%

  const lines = [];

  for (let i = 0; i <= gridLines; i++) {
    const ratio = i / gridLines;
    const y = plotArea.y + plotArea.height * ratio;

    lines.push(
      <line
        key={`h-${i}`}
        x1={plotArea.x}
        y1={y}
        x2={plotArea.x + plotArea.width}
        y2={y}
        stroke={EDITOR_COLORS.grid}
        strokeWidth={1}
      />
    );
  }

  // Lignes verticales (début et fin)
  lines.push(
    <line
      key="v-start"
      x1={plotArea.x}
      y1={plotArea.y}
      x2={plotArea.x}
      y2={plotArea.y + plotArea.height}
      stroke={EDITOR_COLORS.grid}
      strokeWidth={1}
    />,
    <line
      key="v-end"
      x1={plotArea.x + plotArea.width}
      y1={plotArea.y}
      x2={plotArea.x + plotArea.width}
      y2={plotArea.y + plotArea.height}
      stroke={EDITOR_COLORS.grid}
      strokeWidth={1}
    />
  );

  return <g className="grid">{lines}</g>;
}

interface AxisLabelsProps {
  dimensions: CanvasDimensions;
  component: ColorComponent;
}

/**
 * Labels des axes Y
 */
function AxisLabels({ dimensions, component }: AxisLabelsProps) {
  const { plotArea } = dimensions;
  const limits = COMPONENT_LIMITS[component];
  const unit = COMPONENT_UNITS[component];
  const gridLines = 5;

  const labels = [];

  for (let i = 0; i <= gridLines; i++) {
    const ratio = i / gridLines;
    const y = plotArea.y + plotArea.height * ratio;
    // Inverser : en haut = max, en bas = min
    const value = limits.max - ratio * (limits.max - limits.min);
    const formattedValue = roundToPrecision(value, Math.min(limits.precision, 2));

    labels.push(
      <text
        key={`label-${i}`}
        x={plotArea.x - 8}
        y={y}
        textAnchor="end"
        dominantBaseline="middle"
        className="fill-neutral-500 text-xs"
        style={{ fontSize: "10px" }}
      >
        {formattedValue}
        {unit}
      </text>
    );
  }

  return <g className="axis-labels">{labels}</g>;
}

interface ComponentLabelProps {
  dimensions: CanvasDimensions;
  component: ColorComponent;
}

/**
 * Label du nom de la composante
 */
function ComponentLabel({ dimensions, component }: ComponentLabelProps) {
  const label = COMPONENT_LABELS[component];

  return (
    <text
      x={dimensions.plotArea.x + dimensions.plotArea.width / 2}
      y={16}
      textAnchor="middle"
      className="fill-neutral-700 font-medium"
      style={{ fontSize: "12px" }}
    >
      {label}
    </text>
  );
}

// =============================================================================
// Composant principal
// =============================================================================

export function BezierCanvas({
  component,
  children,
  onDimensionsChange,
  onSvgRef,
}: BezierCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dimensions = useCanvasSize(containerRef);

  // Notifier les changements de dimensions
  useEffect(() => {
    if (onDimensionsChange && dimensions.width > 0) {
      onDimensionsChange(dimensions);
    }
  }, [dimensions, onDimensionsChange]);

  // Notifier la référence SVG
  useEffect(() => {
    onSvgRef?.(svgRef.current);
  }, [onSvgRef]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-white border border-neutral-200 rounded-lg overflow-hidden"
      style={{ minHeight: CANVAS_MIN_HEIGHT }}
    >
      <svg ref={svgRef} width={dimensions.width} height={dimensions.height} className="block">
        {/* Grille de fond */}
        <Grid dimensions={dimensions} />

        {/* Labels des axes */}
        <AxisLabels dimensions={dimensions} component={component} />

        {/* Label de la composante */}
        <ComponentLabel dimensions={dimensions} component={component} />

        {/* Zone de dessin pour les enfants (courbe, points) */}
        <g className="plot-content">{children}</g>
      </svg>
    </div>
  );
}

// =============================================================================
// Utilitaires de scaling exportés
// =============================================================================

/**
 * Crée les fonctions de conversion coordonnées normalisées → SVG
 */
export function createScalers(dimensions: CanvasDimensions, component: ColorComponent) {
  const { plotArea } = dimensions;
  const limits = COMPONENT_LIMITS[component];

  /**
   * Convertit X normalisé (0-1) en coordonnée SVG
   */
  const scaleX = (x: number): number => {
    return plotArea.x + x * plotArea.width;
  };

  /**
   * Convertit Y (valeur de composante) en coordonnée SVG
   * Note: Y est inversé (haut = max, bas = min)
   */
  const scaleY = (y: number): number => {
    const ratio = (y - limits.min) / (limits.max - limits.min);
    return plotArea.y + plotArea.height * (1 - ratio);
  };

  /**
   * Convertit coordonnée SVG X en X normalisé (0-1)
   */
  const unscaleX = (svgX: number): number => {
    return (svgX - plotArea.x) / plotArea.width;
  };

  /**
   * Convertit coordonnée SVG Y en valeur de composante
   */
  const unscaleY = (svgY: number): number => {
    const ratio = 1 - (svgY - plotArea.y) / plotArea.height;
    return limits.min + ratio * (limits.max - limits.min);
  };

  return { scaleX, scaleY, unscaleX, unscaleY };
}
