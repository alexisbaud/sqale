/**
 * Hook useCanvasSize
 * Gère le resize du canvas et retourne les dimensions
 */

import { useState, useEffect } from "react";
import type { CanvasDimensions } from "../types";
import { CANVAS_MIN_HEIGHT, CANVAS_PADDING } from "../constants";

/**
 * Hook pour gérer le resize du canvas
 *
 * @param containerRef - Référence vers le container du canvas
 * @returns Dimensions du canvas incluant la zone de dessin
 *
 * @example
 * ```tsx
 * const containerRef = useRef<HTMLDivElement>(null);
 * const dimensions = useCanvasSize(containerRef);
 * ```
 */
export function useCanvasSize(
  containerRef: React.RefObject<HTMLDivElement | null>
): CanvasDimensions {
  const [dimensions, setDimensions] = useState<CanvasDimensions>({
    width: 0,
    height: CANVAS_MIN_HEIGHT,
    plotArea: {
      x: CANVAS_PADDING.left,
      y: CANVAS_PADDING.top,
      width: 0,
      height: CANVAS_MIN_HEIGHT - CANVAS_PADDING.top - CANVAS_PADDING.bottom,
    },
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateDimensions = () => {
      const rect = container.getBoundingClientRect();
      const width = rect.width;
      const height = Math.max(rect.height, CANVAS_MIN_HEIGHT);

      setDimensions({
        width,
        height,
        plotArea: {
          x: CANVAS_PADDING.left,
          y: CANVAS_PADDING.top,
          width: width - CANVAS_PADDING.left - CANVAS_PADDING.right,
          height: height - CANVAS_PADDING.top - CANVAS_PADDING.bottom,
        },
      });
    };

    // Observer les changements de taille
    const resizeObserver = new ResizeObserver(updateDimensions);
    resizeObserver.observe(container);

    // Dimension initiale
    updateDimensions();

    return () => {
      resizeObserver.disconnect();
    };
  }, [containerRef]);

  return dimensions;
}
