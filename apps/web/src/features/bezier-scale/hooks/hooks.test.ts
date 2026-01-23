import { renderHook, act } from "@testing-library/react";
import { useBezierScaleStore } from "../store/bezier-scale.store";
import { useDragPoint } from "./use-drag-point";
import { useDragHandle } from "./use-drag-handle";
import { useCanvasInteractions } from "./use-canvas-interactions";
import type { CanvasDimensions } from "../components/bezier-canvas";
import { CANVAS_PADDING } from "../constants";

// =============================================================================
// Setup
// =============================================================================

// Reset le store avant chaque test
beforeEach(() => {
  useBezierScaleStore.getState().reset();
});

// Mock des dimensions
const mockDimensions: CanvasDimensions = {
  width: 500,
  height: 320,
  plotArea: {
    x: CANVAS_PADDING.left,
    y: CANVAS_PADDING.top,
    width: 500 - CANVAS_PADDING.left - CANVAS_PADDING.right,
    height: 320 - CANVAS_PADDING.top - CANVAS_PADDING.bottom,
  },
};

// Helper pour créer un mock PointerEvent
function createMockPointerEvent(overrides: Partial<React.PointerEvent> = {}): React.PointerEvent {
  return {
    clientX: 100,
    clientY: 100,
    pointerId: 1,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    target: {
      setPointerCapture: vi.fn(),
      releasePointerCapture: vi.fn(),
    } as unknown as EventTarget,
    ...overrides,
  } as unknown as React.PointerEvent;
}

// =============================================================================
// Tests: useDragPoint
// =============================================================================

describe("useDragPoint", () => {
  it("retourne startDrag et isDragging", () => {
    const { result } = renderHook(() =>
      useDragPoint({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    expect(result.current.startDrag).toBeDefined();
    expect(typeof result.current.startDrag).toBe("function");
    expect(result.current.isDragging).toBe(false);
  });

  it("startDrag appelle preventDefault et stopPropagation", () => {
    const { result } = renderHook(() =>
      useDragPoint({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    const mockEvent = createMockPointerEvent();

    act(() => {
      result.current.startDrag(0, mockEvent);
    });

    expect(mockEvent.preventDefault).toHaveBeenCalled();
    expect(mockEvent.stopPropagation).toHaveBeenCalled();
  });

  it("startDrag capture le pointeur", () => {
    const { result } = renderHook(() =>
      useDragPoint({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    const setPointerCapture = vi.fn();
    // Créer un vrai Element pour que le type guard fonctionne
    const mockElement = document.createElement("div");
    mockElement.setPointerCapture = setPointerCapture;

    const mockEvent = createMockPointerEvent({
      target: mockElement,
    });

    act(() => {
      result.current.startDrag(0, mockEvent);
    });

    expect(setPointerCapture).toHaveBeenCalledWith(1);
  });
});

// =============================================================================
// Tests: useDragHandle
// =============================================================================

describe("useDragHandle", () => {
  it("retourne startDrag et isDragging", () => {
    const { result } = renderHook(() =>
      useDragHandle({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    expect(result.current.startDrag).toBeDefined();
    expect(typeof result.current.startDrag).toBe("function");
    expect(result.current.isDragging).toBe(false);
  });

  it("startDrag appelle preventDefault et stopPropagation", () => {
    const { result } = renderHook(() =>
      useDragHandle({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    const mockEvent = createMockPointerEvent();

    act(() => {
      result.current.startDrag(0, "out", mockEvent);
    });

    expect(mockEvent.preventDefault).toHaveBeenCalled();
    expect(mockEvent.stopPropagation).toHaveBeenCalled();
  });

  it("accepte les deux types de poignées", () => {
    const { result } = renderHook(() =>
      useDragHandle({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    const mockEventIn = createMockPointerEvent();
    const mockEventOut = createMockPointerEvent();

    // Ces appels ne devraient pas lever d'erreur
    act(() => {
      result.current.startDrag(0, "in", mockEventIn);
    });

    act(() => {
      result.current.startDrag(0, "out", mockEventOut);
    });
  });
});

// =============================================================================
// Tests: useCanvasInteractions
// =============================================================================

describe("useCanvasInteractions", () => {
  it("retourne tous les handlers nécessaires", () => {
    const { result } = renderHook(() =>
      useCanvasInteractions({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    expect(result.current.handlePointClick).toBeDefined();
    expect(result.current.handlePointDragStart).toBeDefined();
    expect(result.current.handleHandleDragStart).toBeDefined();
    expect(result.current.handleBackgroundClick).toBeDefined();
    expect(result.current.selectedPointIndex).toBeNull();
  });

  it("handlePointClick sélectionne un point", () => {
    const { result } = renderHook(() =>
      useCanvasInteractions({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    act(() => {
      result.current.handlePointClick(2);
    });

    expect(result.current.selectedPointIndex).toBe(2);
  });

  it("handleBackgroundClick désélectionne", () => {
    const { result } = renderHook(() =>
      useCanvasInteractions({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    // Sélectionner d'abord
    act(() => {
      result.current.handlePointClick(1);
    });

    expect(result.current.selectedPointIndex).toBe(1);

    // Désélectionner
    act(() => {
      result.current.handleBackgroundClick();
    });

    expect(result.current.selectedPointIndex).toBeNull();
  });

  it("handlePointDragStart sélectionne le point", () => {
    const { result } = renderHook(() =>
      useCanvasInteractions({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    const mockEvent = createMockPointerEvent();

    // handlePointDragStart(cpIndex, colorIndex, event)
    // cpIndex = index dans controlPoints, colorIndex = index pour la sélection visuelle
    act(() => {
      result.current.handlePointDragStart(0, 0, mockEvent);
    });

    expect(result.current.selectedPointIndex).toBe(0);
  });

  it("fonctionne avec différentes composantes", () => {
    const { result: resultL } = renderHook(() =>
      useCanvasInteractions({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    const { result: resultC } = renderHook(() =>
      useCanvasInteractions({
        component: "C",
        dimensions: mockDimensions,
      })
    );

    const { result: resultH } = renderHook(() =>
      useCanvasInteractions({
        component: "H",
        dimensions: mockDimensions,
      })
    );

    // Tous devraient fonctionner sans erreur
    expect(resultL.current.handlePointClick).toBeDefined();
    expect(resultC.current.handlePointClick).toBeDefined();
    expect(resultH.current.handlePointClick).toBeDefined();
  });
});

// =============================================================================
// Tests d'intégration avec le store
// =============================================================================

describe("Intégration store", () => {
  it("la sélection est partagée entre les composantes", () => {
    const { result: resultL } = renderHook(() =>
      useCanvasInteractions({
        component: "L",
        dimensions: mockDimensions,
      })
    );

    const { result: resultC } = renderHook(() =>
      useCanvasInteractions({
        component: "C",
        dimensions: mockDimensions,
      })
    );

    // Sélectionner via L
    act(() => {
      resultL.current.handlePointClick(1);
    });

    // Vérifier que C voit aussi la sélection
    expect(resultC.current.selectedPointIndex).toBe(1);
  });
});
