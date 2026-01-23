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
  // Zone de clic plus large pour faciliter l'interaction (invisible)
  // Cette zone permet de cliquer facilement sur la ligne même si elle est longue
  const CLICKABLE_LINE_WIDTH = 12;

  const handleLinePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    // Utiliser le même callback que pour le cercle - le mouvement sera identique
    onDragStart?.(e);
  };

  return (
    <g className={`handle handle-${type}`}>
      {/* Zone de clic invisible plus large sur la ligne */}
      {/* Cette ligne invisible permet de draguer n'importe où sur la ligne */}
      <line
        x1={pointX}
        y1={pointY}
        x2={handleX}
        y2={handleY}
        stroke="transparent"
        strokeWidth={CLICKABLE_LINE_WIDTH}
        style={{ cursor: "pointer" }}
        onPointerDown={handleLinePointerDown}
      />
      {/* Ligne de la poignée (visuelle) */}
      {/* pointerEvents: "none" pour que les clics passent à travers vers la ligne invisible */}
      <line
        x1={pointX}
        y1={pointY}
        x2={handleX}
        y2={handleY}
        stroke={EDITOR_COLORS.handle}
        strokeWidth={HANDLE_STROKE_WIDTH}
        strokeDasharray="4 2"
        style={{ pointerEvents: "none" }}
      />
      {/* Cercle de la poignée */}
      {/* Le cercle reste cliquable pour ceux qui préfèrent cliquer directement dessus */}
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
