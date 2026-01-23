/**
 * Hook useDragPoint
 * Gère le drag des points de contrôle (Y uniquement)
 */

import { useCallback, useRef } from "react";
import type { ColorComponent, CanvasDimensions } from "../types";
import { createScalers } from "../components/bezier-canvas";
import { useBezierScaleStore } from "../store/bezier-scale.store";
import { COMPONENT_LIMITS } from "../constants";
import { clampToLimits } from "../utils/bezier";
import { capturePointer, releasePointer } from "../utils/dom";

// =============================================================================
// Types
// =============================================================================

interface DragState {
  isDragging: boolean;
  pointIndex: number;
  component: ColorComponent;
  startY: number;
  startValue: number;
}

interface UseDragPointOptions {
  /** Composante de couleur */
  component: ColorComponent;
  /** Dimensions du canvas */
  dimensions: CanvasDimensions;
  /** Référence vers le container SVG pour calculer les coordonnées */
  svgRef?: React.RefObject<SVGSVGElement | null>;
  /** Callback appelé pendant le drag */
  onDrag?: (pointIndex: number, newY: number) => void;
  /** Callback appelé à la fin du drag */
  onDragEnd?: (pointIndex: number) => void;
}

interface UseDragPointReturn {
  /** Démarre le drag d'un point */
  startDrag: (pointIndex: number, event: React.PointerEvent) => void;
  /** État du drag en cours */
  isDragging: boolean;
}

// =============================================================================
// Hook
// =============================================================================

export function useDragPoint({
  component,
  dimensions,
  svgRef,
  onDrag,
  onDragEnd,
}: UseDragPointOptions): UseDragPointReturn {
  const dragState = useRef<DragState | null>(null);
  const setControlPointY = useBezierScaleStore((s) => s.setControlPointY);

  const { unscaleY } = createScalers(dimensions, component);
  const limits = COMPONENT_LIMITS[component];

  const handlePointerMove = useCallback(
    (event: PointerEvent) => {
      if (!dragState.current) return;

      const { pointIndex } = dragState.current;

      // Convertir clientY en coordonnée SVG relative
      let svgY = event.clientY;
      if (svgRef?.current) {
        const rect = svgRef.current.getBoundingClientRect();
        svgY = event.clientY - rect.top;
      }

      const rawValue = unscaleY(svgY);
      const clampedValue = clampToLimits(rawValue, limits);

      // Mettre à jour le store
      setControlPointY(component, pointIndex, clampedValue);

      // Callback optionnel
      onDrag?.(pointIndex, clampedValue);
    },
    [
      component,
      dimensions.plotArea.height,
      dimensions.plotArea.y,
      limits,
      onDrag,
      setControlPointY,
      svgRef,
      unscaleY,
    ]
  );

  const handlePointerUp = useCallback(
    (event: PointerEvent) => {
      if (!dragState.current) return;

      const { pointIndex } = dragState.current;

      // Libérer le pointeur
      releasePointer(event.target, event.pointerId);

      // Nettoyer les listeners
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);

      // Callback optionnel
      onDragEnd?.(pointIndex);

      // Reset state
      dragState.current = null;
    },
    [handlePointerMove, onDragEnd]
  );

  const startDrag = useCallback(
    (pointIndex: number, event: React.PointerEvent) => {
      // Empêcher le comportement par défaut
      event.preventDefault();
      event.stopPropagation();

      // Capturer le pointeur pour recevoir les événements même hors de l'élément
      capturePointer(event.target, event.pointerId);

      // Initialiser l'état de drag
      const startY = event.clientY;
      const curves = useBezierScaleStore.getState().curves;
      const point = curves[component].controlPoints[pointIndex];
      const startValue = point?.position.y ?? 0;

      dragState.current = {
        isDragging: true,
        pointIndex,
        component,
        startY,
        startValue,
      };

      // Ajouter les listeners
      document.addEventListener("pointermove", handlePointerMove);
      document.addEventListener("pointerup", handlePointerUp);
    },
    [component, handlePointerMove, handlePointerUp]
  );

  return {
    startDrag,
    isDragging: dragState.current?.isDragging ?? false,
  };
}
