/**
 * Composant ControlPointDisplay
 * Affiche un point de contrôle avec ses poignées de Bézier
 */

import type { ControlPoint as ControlPointType, ColorComponent, CanvasDimensions } from "../types";
import { createScalers } from "./bezier-canvas";
import { CONTROL_POINT_SIZE, HANDLE_STROKE_WIDTH, EDITOR_COLORS } from "../constants";

// =============================================================================
// Types
// =============================================================================

interface ControlPointDisplayProps {
  /** Point de contrôle */
  point: ControlPointType;
  /** Composante de couleur */
  component: ColorComponent;
  /** Dimensions du canvas */
  dimensions: CanvasDimensions;
  /** Est-ce que ce point est sélectionné */
  isSelected?: boolean;
  /** Index du point (pour les callbacks) */
  index: number;
  /** Nombre total de points de contrôle (pour savoir si c'est le premier/dernier) */
  totalControlPoints: number;
  /** Callback au clic sur le point */
  onPointClick?: (index: number) => void;
  /** Callback au début du drag du point */
  onPointDragStart?: (index: number, event: React.PointerEvent) => void;
  /** Callback au début du drag d'une poignée */
  onHandleDragStart?: (index: number, handleType: "in" | "out", event: React.PointerEvent) => void;
}

// =============================================================================
// Sous-composants
// =============================================================================

interface HandleProps {
  /** Position du point de contrôle en SVG */
  pointX: number;
  pointY: number;
  /** Offset de la poignée en SVG */
  handleX: number;
  handleY: number;
  /** Type de poignée */
  type: "in" | "out";
  /** Callback au début du drag */
  onDragStart?: (event: React.PointerEvent) => void;
}

function Handle({ pointX, pointY, handleX, handleY, type, onDragStart }: HandleProps) {
  const handleSize = 8;

  return (
    <g className={`handle handle-${type}`}>
      {/* Ligne de la poignée */}
      <line
        x1={pointX}
        y1={pointY}
        x2={handleX}
        y2={handleY}
        stroke={EDITOR_COLORS.handle}
        strokeWidth={HANDLE_STROKE_WIDTH}
        strokeDasharray="4 2"
      />
      {/* Cercle de la poignée */}
      <circle
        cx={handleX}
        cy={handleY}
        r={handleSize / 2}
        fill={EDITOR_COLORS.controlPointFill}
        stroke={EDITOR_COLORS.handle}
        strokeWidth={1}
        style={{ cursor: "pointer" }}
        onPointerDown={onDragStart}
      />
    </g>
  );
}

// =============================================================================
// Composant principal
// =============================================================================

export function ControlPointDisplay({
  point,
  component,
  dimensions,
  isSelected = false,
  index,
  totalControlPoints,
  onPointClick,
  onPointDragStart,
  onHandleDragStart,
}: ControlPointDisplayProps) {
  const { scaleX, scaleY } = createScalers(dimensions, component);

  // Position du point en coordonnées SVG
  const x = scaleX(point.position.x);
  const y = scaleY(point.position.y);

  // Positions des poignées en coordonnées SVG
  const handleInX = scaleX(point.position.x + point.handleIn.x);
  const handleInY = scaleY(point.position.y + point.handleIn.y);
  const handleOutX = scaleX(point.position.x + point.handleOut.x);
  const handleOutY = scaleY(point.position.y + point.handleOut.y);

  const halfSize = CONTROL_POINT_SIZE / 2;
  const borderColor = isSelected ? EDITOR_COLORS.selection : EDITOR_COLORS.controlPointBorder;

  // Déterminer quelles poignées afficher
  const isFirstPoint = index === 0;
  const isLastPoint = index === totalControlPoints - 1;
  // Premier point : pas de poignée "in" (elle pointerait hors du canvas à gauche)
  // Dernier point : pas de poignée "out" (elle pointerait hors du canvas à droite)
  const showHandleIn = !isFirstPoint;
  const showHandleOut = !isLastPoint;

  const handlePointClick = () => {
    onPointClick?.(index);
  };

  const handlePointDragStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    onPointDragStart?.(index, e);
  };

  const handleHandleInDragStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    onHandleDragStart?.(index, "in", e);
  };

  const handleHandleOutDragStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    onHandleDragStart?.(index, "out", e);
  };

  return (
    <g className="control-point" data-index={index}>
      {/* Poignées (visibles uniquement si sélectionné) */}
      {isSelected && (
        <>
          {showHandleIn && (
            <Handle
              pointX={x}
              pointY={y}
              handleX={handleInX}
              handleY={handleInY}
              type="in"
              onDragStart={handleHandleInDragStart}
            />
          )}
          {showHandleOut && (
            <Handle
              pointX={x}
              pointY={y}
              handleX={handleOutX}
              handleY={handleOutY}
              type="out"
              onDragStart={handleHandleOutDragStart}
            />
          )}
        </>
      )}

      {/* Point de contrôle (carré) */}
      <rect
        x={x - halfSize}
        y={y - halfSize}
        width={CONTROL_POINT_SIZE}
        height={CONTROL_POINT_SIZE}
        rx={2}
        ry={2}
        fill={EDITOR_COLORS.controlPointFill}
        stroke={borderColor}
        strokeWidth={2}
        style={{ cursor: "pointer" }}
        onClick={handlePointClick}
        onPointerDown={handlePointDragStart}
      />
    </g>
  );
}
