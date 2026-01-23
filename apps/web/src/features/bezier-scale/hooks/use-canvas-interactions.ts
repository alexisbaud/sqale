/**
 * Hook useCanvasInteractions
 * Combine les interactions de drag pour points et poignées
 */

import { useCallback } from "react";
import type { ColorComponent, HandleType, CanvasDimensions } from "../types";
import { useDragPoint } from "./use-drag-point";
import { useDragHandle } from "./use-drag-handle";
import { useBezierScaleStore } from "../store/bezier-scale.store";

// =============================================================================
// Types
// =============================================================================

interface UseCanvasInteractionsOptions {
  /** Composante de couleur */
  component: ColorComponent;
  /** Dimensions du canvas */
  dimensions: CanvasDimensions;
  /** Référence vers le container SVG */
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

interface UseCanvasInteractionsReturn {
  /** Handler pour le clic sur un point */
  handlePointClick: (index: number) => void;
  /** Handler pour le début du drag d'un point de contrôle
   * @param cpIndex - Index dans controlPoints (0, 1, ou 2)
   * @param colorIndex - Index dans la liste des couleurs (pour la sélection)
   * @param event - L'événement pointer
   */
  handlePointDragStart: (cpIndex: number, colorIndex: number, event: React.PointerEvent) => void;
  /** Handler pour le début du drag d'une poignée */
  handleHandleDragStart: (index: number, handleType: HandleType, event: React.PointerEvent) => void;
  /** Handler pour le clic en dehors (désélection) */
  handleBackgroundClick: () => void;
  /** Point actuellement sélectionné */
  selectedPointIndex: number | null;
}

// =============================================================================
// Hook
// =============================================================================

export function useCanvasInteractions({
  component,
  dimensions,
  svgRef,
}: UseCanvasInteractionsOptions): UseCanvasInteractionsReturn {
  const selectedPointIndex = useBezierScaleStore((s) => s.selectedPointIndex);
  const setSelectedPoint = useBezierScaleStore((s) => s.setSelectedPoint);

  // Hook pour le drag des points
  const { startDrag: startPointDrag } = useDragPoint({
    component,
    dimensions,
    svgRef,
  });

  // Hook pour le drag des poignées
  const { startDrag: startHandleDrag } = useDragHandle({
    component,
    dimensions,
    svgRef,
  });

  // Handlers
  const handlePointClick = useCallback(
    (index: number) => {
      setSelectedPoint(index);
    },
    [setSelectedPoint]
  );

  const handlePointDragStart = useCallback(
    (cpIndex: number, colorIndex: number, event: React.PointerEvent) => {
      // Sélectionner le point au début du drag (utilise colorIndex pour la sélection visuelle)
      setSelectedPoint(colorIndex);
      // Démarrer le drag (utilise cpIndex pour manipuler controlPoints[cpIndex])
      startPointDrag(cpIndex, event);
    },
    [setSelectedPoint, startPointDrag, component]
  );

  const handleHandleDragStart = useCallback(
    (index: number, handleType: HandleType, event: React.PointerEvent) => {
      startHandleDrag(index, handleType, event);
    },
    [startHandleDrag]
  );

  const handleBackgroundClick = useCallback(() => {
    setSelectedPoint(null);
  }, [setSelectedPoint]);

  return {
    handlePointClick,
    handlePointDragStart,
    handleHandleDragStart,
    handleBackgroundClick,
    selectedPointIndex,
  };
}
