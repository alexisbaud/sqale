/**
 * Hook useDragHandle
 * Gère le drag des poignées de Bézier avec symétrie
 */

import { useCallback, useRef } from "react";
import type { ColorComponent, HandleType, BezierHandle, CanvasDimensions } from "../types";
import { createScalers } from "../components/bezier-canvas";
import { useBezierScaleStore } from "../store/bezier-scale.store";
import { constrainHandleToLimits, calculateHandlePushForMonotonicity } from "../utils/bezier";
import { capturePointer, releasePointer } from "../utils/dom";

// =============================================================================
// Types
// =============================================================================

interface HandleDragState {
  isDragging: boolean;
  pointIndex: number;
  handleType: HandleType;
  component: ColorComponent;
  startX: number;
  startY: number;
  pointPosition: { x: number; y: number };
  // Position initiale de la poignée au début du drag
  initialHandle: BezierHandle;
  // Position initiale du curseur en coordonnées normalisées
  startNormalizedX: number;
  startNormalizedY: number;
}

interface UseDragHandleOptions {
  /** Composante de couleur */
  component: ColorComponent;
  /** Dimensions du canvas */
  dimensions: CanvasDimensions;
  /** Référence vers le container SVG pour calculer les coordonnées */
  svgRef?: React.RefObject<SVGSVGElement | null>;
  /** Callback appelé pendant le drag */
  onDrag?: (pointIndex: number, handleType: HandleType, offset: BezierHandle) => void;
  /** Callback appelé à la fin du drag */
  onDragEnd?: (pointIndex: number, handleType: HandleType) => void;
}

interface UseDragHandleReturn {
  /** Démarre le drag d'une poignée */
  startDrag: (pointIndex: number, handleType: HandleType, event: React.PointerEvent) => void;
  /** État du drag en cours */
  isDragging: boolean;
}

// =============================================================================
// Hook
// =============================================================================

export function useDragHandle({
  component,
  dimensions,
  svgRef,
  onDrag,
  onDragEnd,
}: UseDragHandleOptions): UseDragHandleReturn {
  const dragState = useRef<HandleDragState | null>(null);
  const setHandle = useBezierScaleStore((s) => s.setHandle);
  const setHandleDirectly = useBezierScaleStore((s) => s.setHandleDirectly);

  const { unscaleX, unscaleY } = createScalers(dimensions, component);

  const handlePointerMove = useCallback(
    (event: PointerEvent) => {
      if (!dragState.current) return;

      const { pointIndex, handleType, initialHandle, startNormalizedX, startNormalizedY } =
        dragState.current;

      // Convertir clientX/clientY en coordonnées SVG relatives
      let svgX = event.clientX;
      let svgY = event.clientY;
      if (svgRef?.current) {
        const rect = svgRef.current.getBoundingClientRect();
        svgX = event.clientX - rect.left;
        svgY = event.clientY - rect.top;
      }

      // Calculer la position actuelle du curseur en coordonnées normalisées
      const currentNormalizedX = unscaleX(svgX);
      const currentNormalizedY = unscaleY(svgY);

      // Calculer le delta de mouvement depuis le début du drag
      const deltaX = currentNormalizedX - startNormalizedX;
      const deltaY = currentNormalizedY - startNormalizedY;

      // Appliquer le delta à la position initiale de la poignée
      let offsetX = initialHandle.x + deltaX;
      const offsetY = initialHandle.y + deltaY;

      // Contrainte de base sur X selon le type de poignée :
      // - handleIn doit avoir x <= 0 (pointe vers la gauche)
      // - handleOut doit avoir x >= 0 (pointe vers la droite)
      // Cela permet à Y de continuer à bouger même si X est bloqué
      if (handleType === "in" && offsetX > 0) {
        offsetX = 0;
      } else if (handleType === "out" && offsetX < 0) {
        offsetX = 0;
      }

      let newHandle: BezierHandle = { x: offsetX, y: offsetY };

      // Vérifier si la nouvelle poignée fait sortir la courbe des limites
      // La contrainte vérifie la monotonie (pas de boucles) et les limites Y/X
      const curves = useBezierScaleStore.getState().curves;
      const currentPoint = curves[component].controlPoints[pointIndex];
      const currentHandle = currentPoint
        ? handleType === "in"
          ? currentPoint.handleIn
          : currentPoint.handleOut
        : undefined;

      // D'abord, calculer si on doit "pousser" d'autres poignées pour éviter les boucles
      // Le push ne se fait que pour maintenir la monotonie, pas pour éviter que les poignées se croisent
      const pushAdjustments = calculateHandlePushForMonotonicity(
        curves[component],
        pointIndex,
        handleType,
        newHandle
      );

      // Appliquer les ajustements aux poignées voisines
      // On utilise setHandleDirectly pour ne PAS déclencher la symétrie
      // car ce sont des contraintes automatiques, pas des mouvements utilisateur
      if (pushAdjustments) {
        for (const adjustment of pushAdjustments) {
          setHandleDirectly(
            component,
            adjustment.pointIndex,
            adjustment.handleType,
            adjustment.newHandle
          );
        }
        // Récupérer la courbe mise à jour après les ajustements
        const updatedCurves = useBezierScaleStore.getState().curves;

        // Vérifier maintenant si la courbe est valide avec les ajustements
        const constrainedHandle = constrainHandleToLimits(
          updatedCurves[component],
          pointIndex,
          handleType,
          newHandle,
          component,
          currentHandle
        );

        if (constrainedHandle !== null) {
          newHandle = constrainedHandle;
        }
      } else {
        // Pas d'ajustements nécessaires, vérifier les contraintes normalement
        const constrainedHandle = constrainHandleToLimits(
          curves[component],
          pointIndex,
          handleType,
          newHandle,
          component,
          currentHandle
        );

        if (constrainedHandle !== null) {
          newHandle = constrainedHandle;
        }
      }

      // Mettre à jour le store (la symétrie est gérée dans le store)
      setHandle(component, pointIndex, handleType, newHandle);

      // Callback optionnel
      onDrag?.(pointIndex, handleType, newHandle);
    },
    [component, onDrag, setHandle, setHandleDirectly, svgRef, unscaleX, unscaleY]
  );

  const handlePointerUp = useCallback(
    (event: PointerEvent) => {
      if (!dragState.current) return;

      const { pointIndex, handleType } = dragState.current;

      // Libérer le pointeur
      releasePointer(event.target, event.pointerId);

      // Nettoyer les listeners
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);

      // Callback optionnel
      onDragEnd?.(pointIndex, handleType);

      // Reset state
      dragState.current = null;
    },
    [handlePointerMove, onDragEnd]
  );

  const startDrag = useCallback(
    (pointIndex: number, handleType: HandleType, event: React.PointerEvent) => {
      // Empêcher le comportement par défaut
      event.preventDefault();
      event.stopPropagation();

      // Capturer le pointeur
      capturePointer(event.target, event.pointerId);

      // Récupérer la position du point de contrôle et de la poignée actuelle
      const curves = useBezierScaleStore.getState().curves;
      const point = curves[component].controlPoints[pointIndex];

      if (!point) return;

      // Récupérer la poignée actuelle (position initiale)
      const initialHandle: BezierHandle =
        handleType === "in" ? { ...point.handleIn } : { ...point.handleOut };

      // Convertir la position du curseur en coordonnées normalisées pour le point de départ
      let svgX = event.clientX;
      let svgY = event.clientY;
      if (svgRef?.current) {
        const rect = svgRef.current.getBoundingClientRect();
        svgX = event.clientX - rect.left;
        svgY = event.clientY - rect.top;
      }

      const startNormalizedX = unscaleX(svgX);
      const startNormalizedY = unscaleY(svgY);

      dragState.current = {
        isDragging: true,
        pointIndex,
        handleType,
        component,
        startX: event.clientX,
        startY: event.clientY,
        pointPosition: { ...point.position },
        initialHandle,
        startNormalizedX,
        startNormalizedY,
      };

      // Ajouter les listeners
      document.addEventListener("pointermove", handlePointerMove);
      document.addEventListener("pointerup", handlePointerUp);
    },
    [component, handlePointerMove, handlePointerUp, svgRef, unscaleX, unscaleY]
  );

  return {
    startDrag,
    isDragging: dragState.current?.isDragging ?? false,
  };
}
