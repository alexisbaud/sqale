import { render, fireEvent } from "@testing-library/react";
import { BezierCurvePath } from "./bezier-curve-path";
import { ControlPointDisplay } from "./control-point";
import { SamplePointDisplay } from "./sample-point";
import type { BezierCurve, ControlPoint } from "../types";
import type { CanvasDimensions } from "./bezier-canvas";
import { CANVAS_PADDING } from "../constants";

// =============================================================================
// Fixtures
// =============================================================================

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

const mockCurve: BezierCurve = {
  component: "L",
  controlPoints: [
    {
      type: "control",
      position: { x: 0, y: 100 },
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0.2, y: -10 },
    },
    {
      type: "control",
      position: { x: 1, y: 0 },
      handleIn: { x: -0.2, y: 10 },
      handleOut: { x: 0, y: 0 },
    },
  ],
};

const mockControlPoint: ControlPoint = {
  type: "control",
  position: { x: 0.5, y: 50 },
  handleIn: { x: -0.1, y: 5 },
  handleOut: { x: 0.1, y: -5 },
};

// Wrapper SVG pour les tests
function SvgWrapper({ children }: { children: React.ReactNode }) {
  return (
    <svg width={500} height={320}>
      {children}
    </svg>
  );
}

// =============================================================================
// Tests: BezierCurvePath
// =============================================================================

describe("BezierCurvePath", () => {
  it("rend un path SVG", () => {
    const { container } = render(
      <SvgWrapper>
        <BezierCurvePath curve={mockCurve} component="L" dimensions={mockDimensions} />
      </SvgWrapper>
    );

    const path = container.querySelector("path");
    expect(path).toBeInTheDocument();
  });

  it("le path a un attribut d non vide", () => {
    const { container } = render(
      <SvgWrapper>
        <BezierCurvePath curve={mockCurve} component="L" dimensions={mockDimensions} />
      </SvgWrapper>
    );

    const path = container.querySelector("path");
    expect(path?.getAttribute("d")).toBeTruthy();
    expect(path?.getAttribute("d")).toContain("M");
    expect(path?.getAttribute("d")).toContain("C");
  });

  it("n'a pas de fill", () => {
    const { container } = render(
      <SvgWrapper>
        <BezierCurvePath curve={mockCurve} component="L" dimensions={mockDimensions} />
      </SvgWrapper>
    );

    const path = container.querySelector("path");
    expect(path?.getAttribute("fill")).toBe("none");
  });

  it("retourne null si la courbe est vide", () => {
    const emptyCurve: BezierCurve = {
      component: "L",
      controlPoints: [],
    };

    const { container } = render(
      <SvgWrapper>
        <BezierCurvePath curve={emptyCurve} component="L" dimensions={mockDimensions} />
      </SvgWrapper>
    );

    const path = container.querySelector("path");
    expect(path).not.toBeInTheDocument();
  });
});

// =============================================================================
// Tests: ControlPointDisplay
// =============================================================================

describe("ControlPointDisplay", () => {
  it("rend un rect pour le point de contrôle", () => {
    const { container } = render(
      <SvgWrapper>
        <ControlPointDisplay
          point={mockControlPoint}
          component="L"
          dimensions={mockDimensions}
          index={0}
          totalControlPoints={2}
        />
      </SvgWrapper>
    );

    const rect = container.querySelector("rect");
    expect(rect).toBeInTheDocument();
  });

  it("n'affiche pas les poignées si non sélectionné", () => {
    const { container } = render(
      <SvgWrapper>
        <ControlPointDisplay
          point={mockControlPoint}
          component="L"
          dimensions={mockDimensions}
          index={0}
          totalControlPoints={2}
          isSelected={false}
        />
      </SvgWrapper>
    );

    const lines = container.querySelectorAll("line");
    expect(lines).toHaveLength(0);
  });

  it("affiche les poignées si sélectionné", () => {
    // Pour un point intermédiaire (index 1 sur 3 points), on affiche les 2 poignées
    const { container } = render(
      <SvgWrapper>
        <ControlPointDisplay
          point={mockControlPoint}
          component="L"
          dimensions={mockDimensions}
          index={1}
          totalControlPoints={3}
          isSelected={true}
        />
      </SvgWrapper>
    );

    // 4 lignes pour les 2 poignées (2 lignes par poignée : invisible + visible)
    const lines = container.querySelectorAll("line");
    expect(lines).toHaveLength(4);

    // 2 cercles pour les poignées
    const circles = container.querySelectorAll("circle");
    expect(circles).toHaveLength(2);
  });

  it("appelle onPointClick au clic", () => {
    const handleClick = vi.fn();

    const { container } = render(
      <SvgWrapper>
        <ControlPointDisplay
          point={mockControlPoint}
          component="L"
          dimensions={mockDimensions}
          index={2}
          totalControlPoints={3}
          onPointClick={handleClick}
        />
      </SvgWrapper>
    );

    const rect = container.querySelector("rect");
    if (rect) {
      fireEvent.click(rect);
    }

    expect(handleClick).toHaveBeenCalledWith(2);
  });

  it("appelle onPointDragStart au pointerDown", () => {
    const handleDragStart = vi.fn();

    const { container } = render(
      <SvgWrapper>
        <ControlPointDisplay
          point={mockControlPoint}
          component="L"
          dimensions={mockDimensions}
          index={1}
          totalControlPoints={3}
          onPointDragStart={handleDragStart}
        />
      </SvgWrapper>
    );

    const rect = container.querySelector("rect");
    if (rect) {
      fireEvent.pointerDown(rect);
    }

    expect(handleDragStart).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ type: "pointerdown" })
    );
  });

  it("appelle onHandleDragStart au pointerDown sur une poignée", () => {
    const handleDragStart = vi.fn();

    // Le premier point (index 0) n'a que la poignée "out"
    // (la poignée "in" est masquée car elle pointerait hors du canvas)
    const { container } = render(
      <SvgWrapper>
        <ControlPointDisplay
          point={mockControlPoint}
          component="L"
          dimensions={mockDimensions}
          index={0}
          totalControlPoints={2}
          isSelected={true}
          onHandleDragStart={handleDragStart}
        />
      </SvgWrapper>
    );

    const circles = container.querySelectorAll("circle");
    if (circles[0]) {
      fireEvent.pointerDown(circles[0]);
    }

    // Le premier point n'a que la poignée "out"
    expect(handleDragStart).toHaveBeenCalledWith(
      0,
      "out",
      expect.objectContaining({ type: "pointerdown" })
    );
  });

  it("a une bordure bleue quand sélectionné", () => {
    const { container } = render(
      <SvgWrapper>
        <ControlPointDisplay
          point={mockControlPoint}
          component="L"
          dimensions={mockDimensions}
          index={0}
          totalControlPoints={2}
          isSelected={true}
        />
      </SvgWrapper>
    );

    const rect = container.querySelector("rect");
    // La couleur de sélection est #3B82F6
    expect(rect?.getAttribute("stroke")).toBe("#3B82F6");
  });
});

// =============================================================================
// Tests: SamplePointDisplay
// =============================================================================

describe("SamplePointDisplay", () => {
  it("rend un cercle", () => {
    const { container } = render(
      <SvgWrapper>
        <SamplePointDisplay x={0.5} y={50} component="L" dimensions={mockDimensions} index={0} />
      </SvgWrapper>
    );

    const circle = container.querySelector("circle");
    expect(circle).toBeInTheDocument();
  });

  it("a un fond transparent si non contraint", () => {
    const { container } = render(
      <SvgWrapper>
        <SamplePointDisplay
          x={0.5}
          y={50}
          component="L"
          dimensions={mockDimensions}
          index={0}
          isConstrained={false}
        />
      </SvgWrapper>
    );

    const circle = container.querySelector("circle");
    expect(circle?.getAttribute("fill")).toBe("transparent");
  });

  it("a un fond noir si contraint", () => {
    const { container } = render(
      <SvgWrapper>
        <SamplePointDisplay
          x={0.5}
          y={50}
          component="L"
          dimensions={mockDimensions}
          index={0}
          isConstrained={true}
        />
      </SvgWrapper>
    );

    const circle = container.querySelector("circle");
    expect(circle?.getAttribute("fill")).toBe("#000000");
  });

  it("appelle onPointClick au clic", () => {
    const handleClick = vi.fn();

    const { container } = render(
      <SvgWrapper>
        <SamplePointDisplay
          x={0.5}
          y={50}
          component="L"
          dimensions={mockDimensions}
          index={3}
          onPointClick={handleClick}
        />
      </SvgWrapper>
    );

    const circle = container.querySelector("circle");
    if (circle) {
      fireEvent.click(circle);
    }

    expect(handleClick).toHaveBeenCalledWith(3);
  });

  it("a l'attribut data-constrained correct", () => {
    const { container, rerender } = render(
      <SvgWrapper>
        <SamplePointDisplay
          x={0.5}
          y={50}
          component="L"
          dimensions={mockDimensions}
          index={0}
          isConstrained={false}
        />
      </SvgWrapper>
    );

    let circle = container.querySelector("circle");
    expect(circle?.getAttribute("data-constrained")).toBe("false");

    rerender(
      <SvgWrapper>
        <SamplePointDisplay
          x={0.5}
          y={50}
          component="L"
          dimensions={mockDimensions}
          index={0}
          isConstrained={true}
        />
      </SvgWrapper>
    );

    circle = container.querySelector("circle");
    expect(circle?.getAttribute("data-constrained")).toBe("true");
  });
});
