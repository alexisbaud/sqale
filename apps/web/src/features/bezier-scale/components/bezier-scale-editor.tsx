/**
 * Composant BezierScaleEditor
 * Éditeur principal assemblant tous les composants de la feature
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { BezierCanvas } from "./bezier-canvas";
import type { CanvasDimensions } from "./bezier-canvas";
import { BezierCurvePath } from "./bezier-curve-path";
import { ControlPointDisplay } from "./control-point";
import { SamplePointDisplay } from "./sample-point";
import { ColorSidebar } from "./color-sidebar";
import { useCanvasInteractions } from "../hooks";
import {
  useBezierScaleStore,
  useGeneratedColors,
  useCurves,
  useSelectedPointIndex,
} from "../store/bezier-scale.store";
import type { ColorComponent } from "../types";
import { getYAtX } from "../utils/bezier";
import { cn } from "@/lib/utils";

// =============================================================================
// Types
// =============================================================================

interface BezierScaleEditorProps {
  /** Classes CSS additionnelles */
  className?: string;
}

interface CurveEditorProps {
  /** Composante de couleur (L, C ou H) */
  component: ColorComponent;
}

// =============================================================================
// Sous-composant : Éditeur d'une courbe
// =============================================================================

function CurveEditor({ component }: CurveEditorProps) {
  const [dimensions, setDimensions] = useState<CanvasDimensions | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const curves = useCurves();
  const colors = useGeneratedColors();
  const selectedPointIndex = useSelectedPointIndex();

  const curve = curves[component];

  // Callback pour recevoir la référence SVG
  const handleSvgRef = useCallback((ref: SVGSVGElement | null) => {
    svgRef.current = ref;
  }, []);

  // Interactions
  const interactionDimensions = dimensions ?? {
    width: 0,
    height: 0,
    plotArea: { x: 0, y: 0, width: 0, height: 0 },
  };

  const {
    handlePointClick,
    handlePointDragStart,
    handleHandleDragStart,
    handleBackgroundClick: _handleBackgroundClick,
  } = useCanvasInteractions({
    component,
    dimensions: interactionDimensions,
    svgRef,
  });

  // Trouver les indices des points de contrôle
  const controlPointIndices = colors
    .map((c, i) => (c.pointType === "control" ? i : -1))
    .filter((i) => i !== -1);

  return (
    <BezierCanvas component={component} onDimensionsChange={setDimensions} onSvgRef={handleSvgRef}>
      {dimensions && (
        <>
          {/* Courbe de Bézier */}
          <BezierCurvePath curve={curve} component={component} dimensions={dimensions} />

          {/* Points de contrôle */}
          {curve.controlPoints.map((cp, cpIndex) => {
            // Trouver l'index de couleur correspondant à ce point de contrôle
            const colorIndex = controlPointIndices[cpIndex];

            return (
              <ControlPointDisplay
                key={`cp-${cpIndex}`}
                point={cp}
                component={component}
                dimensions={dimensions}
                index={cpIndex}
                totalControlPoints={curve.controlPoints.length}
                isSelected={colorIndex === selectedPointIndex}
                onPointClick={() => {
                  if (colorIndex !== undefined) {
                    handlePointClick(colorIndex);
                  }
                }}
                onPointDragStart={(_, e) => {
                  if (colorIndex !== undefined) {
                    // Passer cpIndex pour le drag et colorIndex pour la sélection
                    handlePointDragStart(cpIndex, colorIndex, e);
                  }
                }}
                onHandleDragStart={(_, handleType, e) => {
                  handleHandleDragStart(cpIndex, handleType, e);
                }}
              />
            );
          })}

          {/* Points d'échantillonnage (sample et constrained) */}
          {colors
            .filter((c) => c.pointType !== "control")
            .map((color) => {
              const y = getYAtX(curve, color.x);

              return (
                <SamplePointDisplay
                  key={color.id}
                  x={color.x}
                  y={y}
                  component={component}
                  dimensions={dimensions}
                  index={color.index}
                  isConstrained={color.pointType === "constrained"}
                  onPointClick={() => handlePointClick(color.index)}
                />
              );
            })}
        </>
      )}
    </BezierCanvas>
  );
}

// =============================================================================
// Composant principal
// =============================================================================

export function BezierScaleEditor({ className }: BezierScaleEditorProps) {
  const setSelectedPoint = useBezierScaleStore((s) => s.setSelectedPoint);
  const colorDefinitions = useBezierScaleStore((s) => s.colorDefinitions);
  const applyColorOrderSwap = useBezierScaleStore((s) => s.applyColorOrderSwap);
  const colors = useGeneratedColors();

  // Synchroniser le store si un swap est détecté lors du calcul des couleurs
  useEffect(() => {
    const currentOrder = colorDefinitions.map((d) => d.id).join(",");
    const newOrder = colors.map((c) => c.id).join(",");

    if (currentOrder !== newOrder) {
      applyColorOrderSwap(colors.map((c) => c.id));
    }
  }, [colors, colorDefinitions, applyColorOrderSwap]);

  // Désélectionner quand on clique en dehors
  const handleEditorClick = useCallback(
    (e: React.MouseEvent) => {
      // Ne désélectionner que si on clique directement sur l'éditeur
      if (e.target === e.currentTarget) {
        setSelectedPoint(null);
      }
    },
    [setSelectedPoint]
  );

  return (
    <div className={cn("flex h-full bg-neutral-50", className)} onClick={handleEditorClick}>
      {/* Sidebar */}
      <ColorSidebar className="w-96 flex-shrink-0" />

      {/* Zone des courbes */}
      <div className="flex-1 flex flex-col gap-4 p-4 min-h-0 overflow-auto">
        {/* Canvas L (Lightness) */}
        <div className="flex-1 min-h-[320px]">
          <CurveEditor component="L" />
        </div>

        {/* Canvas C (Chroma) */}
        <div className="flex-1 min-h-[320px]">
          <CurveEditor component="C" />
        </div>

        {/* Canvas H (Hue) */}
        <div className="flex-1 min-h-[320px]">
          <CurveEditor component="H" />
        </div>
      </div>
    </div>
  );
}
