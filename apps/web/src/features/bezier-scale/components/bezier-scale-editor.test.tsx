import { render, screen } from "@testing-library/react";
import { BezierScaleEditor } from "./bezier-scale-editor";
import { useBezierScaleStore } from "../store/bezier-scale.store";

// =============================================================================
// Setup
// =============================================================================

beforeEach(() => {
  useBezierScaleStore.getState().reset();
});

// =============================================================================
// Tests
// =============================================================================

describe("BezierScaleEditor", () => {
  it("rend la sidebar", () => {
    render(<BezierScaleEditor />);

    expect(screen.getByText("Échelle de couleurs")).toBeInTheDocument();
  });

  it("rend les trois canvas L, C, H", () => {
    render(<BezierScaleEditor />);

    expect(screen.getByText("Lightness")).toBeInTheDocument();
    expect(screen.getByText("Chroma")).toBeInTheDocument();
    expect(screen.getByText("Hue")).toBeInTheDocument();
  });

  it("rend la liste des couleurs", () => {
    render(<BezierScaleEditor />);

    // Vérifie que les couleurs par défaut sont présentes
    expect(screen.getByText("001")).toBeInTheDocument();
    expect(screen.getByText("005")).toBeInTheDocument();
  });

  it("rend la section couleur de référence", () => {
    render(<BezierScaleEditor />);

    expect(screen.getByText("Couleur de référence APCA")).toBeInTheDocument();
  });

  it("applique les classes CSS additionnelles", () => {
    const { container } = render(<BezierScaleEditor className="test-class" />);

    expect(container.firstChild).toHaveClass("test-class");
  });
});
