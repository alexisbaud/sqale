import { render, screen } from "@testing-library/react";
import { BezierCanvas, createScalers, type CanvasDimensions } from "./bezier-canvas";
import { CANVAS_MIN_HEIGHT, CANVAS_PADDING, COMPONENT_LIMITS } from "../constants";

// =============================================================================
// Tests: BezierCanvas
// =============================================================================

describe("BezierCanvas", () => {
  it("rend le composant sans erreur", () => {
    render(<BezierCanvas component="L" />);

    // Le label devrait être présent
    expect(screen.getByText("Lightness")).toBeInTheDocument();
  });

  it("affiche le bon label pour chaque composante", () => {
    const { rerender } = render(<BezierCanvas component="L" />);
    expect(screen.getByText("Lightness")).toBeInTheDocument();

    rerender(<BezierCanvas component="C" />);
    expect(screen.getByText("Chroma")).toBeInTheDocument();

    rerender(<BezierCanvas component="H" />);
    expect(screen.getByText("Hue")).toBeInTheDocument();
  });

  it("rend les enfants passés en props", () => {
    render(
      <BezierCanvas component="L">
        <text data-testid="child-element">Test Child</text>
      </BezierCanvas>
    );

    expect(screen.getByTestId("child-element")).toBeInTheDocument();
  });

  it("a la hauteur minimum définie", () => {
    const { container } = render(<BezierCanvas component="L" />);

    const canvasContainer = container.firstChild as HTMLElement;
    expect(canvasContainer.style.minHeight).toBe(`${CANVAS_MIN_HEIGHT}px`);
  });

  it("affiche les labels des axes Y", () => {
    render(<BezierCanvas component="L" />);

    // Pour L (Lightness), les valeurs vont de 0 à 100
    // On devrait voir au moins 0 et 100
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("affiche les bonnes unités pour chaque composante", () => {
    const { rerender } = render(<BezierCanvas component="L" />);
    expect(screen.getByText("100%")).toBeInTheDocument();

    rerender(<BezierCanvas component="H" />);
    expect(screen.getByText("360°")).toBeInTheDocument();
  });
});

// =============================================================================
// Tests: createScalers
// =============================================================================

describe("createScalers", () => {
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

  describe("scaleX", () => {
    it("convertit 0 au bord gauche de la zone de dessin", () => {
      const { scaleX } = createScalers(mockDimensions, "L");

      expect(scaleX(0)).toBe(mockDimensions.plotArea.x);
    });

    it("convertit 1 au bord droit de la zone de dessin", () => {
      const { scaleX } = createScalers(mockDimensions, "L");

      expect(scaleX(1)).toBe(mockDimensions.plotArea.x + mockDimensions.plotArea.width);
    });

    it("convertit 0.5 au milieu de la zone de dessin", () => {
      const { scaleX } = createScalers(mockDimensions, "L");

      expect(scaleX(0.5)).toBe(mockDimensions.plotArea.x + mockDimensions.plotArea.width / 2);
    });
  });

  describe("scaleY", () => {
    it("convertit la valeur max en haut de la zone (y minimum)", () => {
      const { scaleY } = createScalers(mockDimensions, "L");
      const limits = COMPONENT_LIMITS.L;

      expect(scaleY(limits.max)).toBe(mockDimensions.plotArea.y);
    });

    it("convertit la valeur min en bas de la zone (y maximum)", () => {
      const { scaleY } = createScalers(mockDimensions, "L");
      const limits = COMPONENT_LIMITS.L;

      expect(scaleY(limits.min)).toBe(mockDimensions.plotArea.y + mockDimensions.plotArea.height);
    });

    it("convertit la valeur médiane au milieu de la zone", () => {
      const { scaleY } = createScalers(mockDimensions, "L");
      const limits = COMPONENT_LIMITS.L;
      const midValue = (limits.max + limits.min) / 2;

      expect(scaleY(midValue)).toBe(mockDimensions.plotArea.y + mockDimensions.plotArea.height / 2);
    });
  });

  describe("unscaleX", () => {
    it("est l'inverse de scaleX", () => {
      const { scaleX, unscaleX } = createScalers(mockDimensions, "L");

      expect(unscaleX(scaleX(0))).toBeCloseTo(0);
      expect(unscaleX(scaleX(0.5))).toBeCloseTo(0.5);
      expect(unscaleX(scaleX(1))).toBeCloseTo(1);
    });
  });

  describe("unscaleY", () => {
    it("est l'inverse de scaleY", () => {
      const { scaleY, unscaleY } = createScalers(mockDimensions, "L");
      const limits = COMPONENT_LIMITS.L;

      expect(unscaleY(scaleY(limits.min))).toBeCloseTo(limits.min);
      expect(unscaleY(scaleY(limits.max))).toBeCloseTo(limits.max);
      expect(unscaleY(scaleY(50))).toBeCloseTo(50);
    });
  });

  describe("avec différentes composantes", () => {
    it("utilise les bonnes limites pour Chroma", () => {
      const { scaleY, unscaleY } = createScalers(mockDimensions, "C");
      const limits = COMPONENT_LIMITS.C;

      expect(unscaleY(scaleY(limits.min))).toBeCloseTo(limits.min);
      expect(unscaleY(scaleY(limits.max))).toBeCloseTo(limits.max);
    });

    it("utilise les bonnes limites pour Hue", () => {
      const { scaleY, unscaleY } = createScalers(mockDimensions, "H");
      const limits = COMPONENT_LIMITS.H;

      expect(unscaleY(scaleY(limits.min))).toBeCloseTo(limits.min);
      expect(unscaleY(scaleY(limits.max))).toBeCloseTo(limits.max);
    });
  });
});
