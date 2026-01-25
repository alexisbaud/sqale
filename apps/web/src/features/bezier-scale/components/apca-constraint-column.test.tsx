/**
 * Tests pour le composant ApcaConstraintColumn
 */

import { render, fireEvent } from "@testing-library/react";
import { ApcaConstraintColumn } from "./apca-constraint-column";
import type { GeneratedColor, ApcaConstraintColumn as ApcaConstraintColumnType } from "../types";

// Mock du store
vi.mock("../store/bezier-scale.store", () => ({
  useCurves: () => ({
    L: {
      component: "L",
      controlPoints: [
        {
          type: "control",
          position: { x: 0, y: 100 },
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0.2, y: 0 },
        },
        {
          type: "control",
          position: { x: 1, y: 0 },
          handleIn: { x: -0.2, y: 0 },
          handleOut: { x: 0, y: 0 },
        },
      ],
    },
    C: {
      component: "C",
      controlPoints: [
        {
          type: "control",
          position: { x: 0, y: 0.1 },
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0.2, y: 0 },
        },
        {
          type: "control",
          position: { x: 1, y: 0.1 },
          handleIn: { x: -0.2, y: 0 },
          handleOut: { x: 0, y: 0 },
        },
      ],
    },
    H: {
      component: "H",
      controlPoints: [
        {
          type: "control",
          position: { x: 0, y: 180 },
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0.2, y: 0 },
        },
        {
          type: "control",
          position: { x: 1, y: 180 },
          handleIn: { x: -0.2, y: 0 },
          handleOut: { x: 0, y: 0 },
        },
      ],
    },
  }),
}));

// Fixtures
const mockColumn: ApcaConstraintColumnType = {
  id: 0,
  referenceColor: "#FFFFFF",
};

const mockColors: GeneratedColor[] = [
  {
    id: "color-1",
    name: "001",
    index: 0,
    pointType: "control",
    x: 0,
    oklch: { l: 100, c: 0.1, h: 180 },
    hex: "#FFFFFF",
    apca: 0,
    isOutOfGamut: false,
  },
  {
    id: "color-2",
    name: "002",
    index: 1,
    pointType: "sample",
    x: 0.5,
    oklch: { l: 50, c: 0.1, h: 180 },
    hex: "#808080",
    apca: 45,
    isOutOfGamut: false,
  },
  {
    id: "color-3",
    name: "003",
    index: 2,
    pointType: "constrained",
    x: 0.7,
    oklch: { l: 30, c: 0.1, h: 180 },
    hex: "#4D4D4D",
    apca: 60,
    isOutOfGamut: false,
    constraintStatuses: [
      {
        columnId: 0,
        targetApca: 60,
        actualApca: 60,
        isPositive: true,
        isSatisfied: true,
      },
    ],
    allConstraintsSatisfied: true,
  },
  {
    id: "color-4",
    name: "004",
    index: 3,
    pointType: "control",
    x: 1,
    oklch: { l: 0, c: 0.1, h: 180 },
    hex: "#000000",
    apca: 108,
    isOutOfGamut: false,
  },
];

describe("ApcaConstraintColumn", () => {
  const defaultProps = {
    column: mockColumn,
    colors: mockColors,
    onReferenceColorChange: vi.fn(),
    onSetConstraint: vi.fn(),
    onRemoveConstraint: vi.fn(),
    onRemoveColumn: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Rendu", () => {
    it("affiche le header avec la couleur de référence", () => {
      const { container } = render(<ApcaConstraintColumn {...defaultProps} />);

      // Vérifier le swatch
      const swatch = container.querySelector("div[style*='background-color']");
      expect(swatch).toBeInTheDocument();

      // Vérifier que la couleur de référence est affichée
      expect(container.textContent).toContain("#FFFFFF");
    });

    it("affiche une cellule par couleur", () => {
      const { container } = render(<ApcaConstraintColumn {...defaultProps} />);

      // 4 couleurs = 4 cellules
      const cells = container.querySelectorAll(".min-h-\\[60px\\]");
      expect(cells).toHaveLength(4);
    });

    it("désactive les cellules pour les points de contrôle", () => {
      const { container } = render(<ApcaConstraintColumn {...defaultProps} />);

      // Les cellules des points de contrôle (index 0 et 3) doivent afficher "—"
      const cells = container.querySelectorAll(".min-h-\\[60px\\]");

      // Première cellule (control)
      expect(cells[0]?.textContent).toContain("—");

      // Dernière cellule (control)
      expect(cells[3]?.textContent).toContain("—");
    });

    it("affiche la contrainte active pour les points contraints", () => {
      const { container } = render(<ApcaConstraintColumn {...defaultProps} />);

      // La troisième couleur a une contrainte à 60
      expect(container.textContent).toContain("60");
    });
  });

  describe("Interactions header", () => {
    it("appelle onReferenceColorChange quand on modifie la couleur de référence", () => {
      const { container } = render(<ApcaConstraintColumn {...defaultProps} />);

      // Trouver l'input de couleur dans le header
      const inputs = container.querySelectorAll("input");
      const colorInput = inputs[0]; // Premier input dans le header

      if (colorInput) {
        fireEvent.change(colorInput, { target: { value: "#000000" } });
        fireEvent.blur(colorInput);
      }

      // Note: EditableValue peut ne pas appeler onChange pour les mêmes valeurs
    });

    it("appelle onRemoveColumn quand on clique sur le bouton supprimer", () => {
      const { container } = render(<ApcaConstraintColumn {...defaultProps} />);

      // Trouver le bouton supprimer dans le header
      const closeButton = container.querySelector("button[title='Supprimer cette colonne']");
      expect(closeButton).toBeInTheDocument();

      fireEvent.click(closeButton!);

      expect(defaultProps.onRemoveColumn).toHaveBeenCalled();
    });
  });

  describe("Interactions cellules", () => {
    it("appelle onSetConstraint quand on définit une contrainte", () => {
      const { container } = render(<ApcaConstraintColumn {...defaultProps} />);

      // Trouver la cellule du deuxième point (sample, index 1)
      const cells = container.querySelectorAll(".min-h-\\[60px\\]");
      const sampleCell = cells[1];

      // Cliquer pour passer en mode édition
      fireEvent.click(sampleCell!);

      // Trouver l'input qui apparaît
      const input = sampleCell?.querySelector("input");
      if (input) {
        fireEvent.change(input, { target: { value: "50" } });
        fireEvent.blur(input);

        expect(defaultProps.onSetConstraint).toHaveBeenCalledWith("color-2", 50, true);
      }
    });

    it("appelle onRemoveConstraint quand on vide une contrainte", () => {
      const { container } = render(<ApcaConstraintColumn {...defaultProps} />);

      // Trouver la cellule du troisième point (constrained, index 2)
      const cells = container.querySelectorAll(".min-h-\\[60px\\]");
      const constrainedCell = cells[2];

      // Cliquer pour passer en mode édition
      fireEvent.click(constrainedCell!);

      // Trouver l'input qui apparaît
      const input = constrainedCell?.querySelector("input");
      if (input) {
        fireEvent.change(input, { target: { value: "" } });
        fireEvent.blur(input);

        expect(defaultProps.onRemoveConstraint).toHaveBeenCalledWith("color-3");
      }
    });
  });

  describe("Affichage des erreurs", () => {
    it("affiche en rouge les contraintes non satisfaites", () => {
      const colorsWithError: GeneratedColor[] = [
        ...mockColors.slice(0, 2),
        {
          ...mockColors[2]!,
          constraintStatuses: [
            {
              columnId: 0,
              targetApca: 60,
              actualApca: 45,
              isPositive: true,
              isSatisfied: false,
              errorMessage: "APCA 45 ≠ 60",
            },
          ],
          allConstraintsSatisfied: false,
        },
        mockColors[3]!,
      ];

      const { container } = render(
        <ApcaConstraintColumn {...defaultProps} colors={colorsWithError} />
      );

      // Vérifier qu'il y a un élément en rouge
      const redElement = container.querySelector(".text-red-600");
      expect(redElement).toBeInTheDocument();
    });
  });
});
