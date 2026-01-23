import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditableValue } from "./editable-value";
import { ColorItem } from "./color-item";
import { ColorSidebar } from "./color-sidebar";
import { useBezierScaleStore } from "../store/bezier-scale.store";
import type { GeneratedColor } from "../types";

// =============================================================================
// Setup
// =============================================================================

beforeEach(() => {
  useBezierScaleStore.getState().reset();
});

// =============================================================================
// Tests: EditableValue
// =============================================================================

describe("EditableValue", () => {
  it("affiche la valeur en mode lecture", () => {
    render(<EditableValue value="Test Value" onValueChange={vi.fn()} />);

    expect(screen.getByText("Test Value")).toBeInTheDocument();
  });

  it("passe en mode édition au clic", async () => {
    const user = userEvent.setup();
    render(<EditableValue value="Test" onValueChange={vi.fn()} />);

    await user.click(screen.getByText("Test"));

    expect(screen.getByRole("textbox")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("Test");
  });

  it("appelle onValueChange quand on valide", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<EditableValue value="Old" onValueChange={onChange} />);

    await user.click(screen.getByText("Old"));
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "New");
    await user.keyboard("{Enter}");

    expect(onChange).toHaveBeenCalledWith("New");
  });

  it("annule les modifications avec Escape", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<EditableValue value="Original" onValueChange={onChange} />);

    await user.click(screen.getByText("Original"));
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "Changed");
    await user.keyboard("{Escape}");

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("Original")).toBeInTheDocument();
  });

  it("valide avec la fonction validate", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const validate = (val: string) => val.length >= 3;

    render(<EditableValue value="ABC" onValueChange={onChange} validate={validate} />);

    await user.click(screen.getByText("ABC"));
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "AB");
    await user.keyboard("{Enter}");

    // La valeur invalide ne devrait pas être appliquée
    expect(onChange).not.toHaveBeenCalled();
  });

  it("est désactivé quand disabled=true", async () => {
    const _user = userEvent.setup();
    render(<EditableValue value="Test" onValueChange={vi.fn()} disabled />);

    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
  });

  it("affiche prefix et suffix", () => {
    render(<EditableValue value="50" onValueChange={vi.fn()} prefix="#" suffix="%" />);

    expect(screen.getByText("#50%")).toBeInTheDocument();
  });
});

// =============================================================================
// Tests: ColorItem
// =============================================================================

describe("ColorItem", () => {
  const mockColor: GeneratedColor = {
    id: "color-1",
    name: "Gray 500",
    index: 5,
    hex: "#6b7280",
    oklch: { l: 55, c: 0.02, h: 250 },
    apca: 58.5,
    x: 0.5,
    pointType: "sample",
    isOutOfGamut: false,
  };

  const defaultProps = {
    color: mockColor,
    canPromote: true,
    canDemote: false,
    canDelete: true,
    onRename: vi.fn(),
    onPromote: vi.fn(),
    onDemote: vi.fn(),
    onDelete: vi.fn(),
  };

  it("affiche le nom de la couleur", () => {
    render(<ColorItem {...defaultProps} />);

    expect(screen.getByText("Gray 500")).toBeInTheDocument();
  });

  it("affiche le code HEX", () => {
    render(<ColorItem {...defaultProps} />);

    expect(screen.getByText("#6B7280")).toBeInTheDocument();
  });

  it("affiche les valeurs APCA, L, C, H", () => {
    render(<ColorItem {...defaultProps} />);

    expect(screen.getByText("APCA:")).toBeInTheDocument();
    expect(screen.getByText("58.5")).toBeInTheDocument();
    expect(screen.getByText("L:")).toBeInTheDocument();
    expect(screen.getByText("55")).toBeInTheDocument();
    expect(screen.getByText("C:")).toBeInTheDocument();
    expect(screen.getByText("0.02")).toBeInTheDocument();
    expect(screen.getByText("H:")).toBeInTheDocument();
    expect(screen.getByText("250°")).toBeInTheDocument();
  });

  it("affiche l'icône warning si hors gamut", () => {
    const outOfGamutColor = { ...mockColor, isOutOfGamut: true };
    render(<ColorItem {...defaultProps} color={outOfGamutColor} />);

    // Le swatch devrait afficher une icône d'avertissement
    const warningContainer = document.querySelector(".bg-neutral-100");
    expect(warningContainer).toBeInTheDocument();
  });

  it("appelle onRename quand on modifie le nom", async () => {
    const user = userEvent.setup();
    const onRename = vi.fn();
    render(<ColorItem {...defaultProps} onRename={onRename} />);

    await user.click(screen.getByText("Gray 500"));
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "New Name");
    await user.keyboard("{Enter}");

    expect(onRename).toHaveBeenCalledWith("New Name");
  });

  it("appelle onDelete quand on clique sur supprimer", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<ColorItem {...defaultProps} onDelete={onDelete} />);

    // Simuler le hover pour afficher les boutons
    const colorItem = screen.getByText("Gray 500").closest("div")?.parentElement?.parentElement;
    if (colorItem) {
      fireEvent.mouseEnter(colorItem);
    }

    const deleteButton = screen.getByTitle("Supprimer");
    await user.click(deleteButton);

    expect(onDelete).toHaveBeenCalled();
  });

  it("affiche le bouton pin si canPromote", async () => {
    render(<ColorItem {...defaultProps} canPromote={true} />);

    // Simuler le hover
    const colorItem = screen.getByText("Gray 500").closest("div")?.parentElement?.parentElement;
    if (colorItem) {
      fireEvent.mouseEnter(colorItem);
    }

    expect(screen.getByTitle("Transformer en point de contrôle")).toBeInTheDocument();
  });

  it("affiche le bouton unpin si canDemote", async () => {
    const controlColor = { ...mockColor, pointType: "control" as const };
    render(
      <ColorItem {...defaultProps} color={controlColor} canPromote={false} canDemote={true} />
    );

    // Simuler le hover
    const colorItem = screen.getByText("Gray 500").closest("div")?.parentElement?.parentElement;
    if (colorItem) {
      fireEvent.mouseEnter(colorItem);
    }

    expect(screen.getByTitle("Retirer le statut point de contrôle")).toBeInTheDocument();
  });

  it("n'affiche pas le bouton delete si canDelete=false", () => {
    render(<ColorItem {...defaultProps} canDelete={false} />);

    // Simuler le hover
    const colorItem = screen.getByText("Gray 500").closest("div")?.parentElement?.parentElement;
    if (colorItem) {
      fireEvent.mouseEnter(colorItem);
    }

    expect(screen.queryByTitle("Supprimer")).not.toBeInTheDocument();
  });
});

// =============================================================================
// Tests: ColorSidebar
// =============================================================================

describe("ColorSidebar", () => {
  it("affiche le header avec le titre", () => {
    render(<ColorSidebar />);

    expect(screen.getByText("Échelle de couleurs")).toBeInTheDocument();
  });

  it("affiche le nombre de couleurs", () => {
    render(<ColorSidebar />);

    // Par défaut il y a 5 couleurs
    expect(screen.getByText("5 couleurs")).toBeInTheDocument();
  });

  it("affiche toutes les couleurs de l'échelle", () => {
    render(<ColorSidebar />);

    // Vérifie que les noms par défaut sont présents
    expect(screen.getByText("001")).toBeInTheDocument();
    expect(screen.getByText("002")).toBeInTheDocument();
    expect(screen.getByText("003")).toBeInTheDocument();
    expect(screen.getByText("004")).toBeInTheDocument();
    expect(screen.getByText("005")).toBeInTheDocument();
  });

  it("affiche la section couleur de référence APCA", () => {
    render(<ColorSidebar />);

    expect(screen.getByText("Couleur de référence APCA")).toBeInTheDocument();
  });

  it("affiche la valeur de la couleur de référence", () => {
    render(<ColorSidebar />);

    // La couleur de référence par défaut est #FFFFFF
    expect(screen.getByText("#FFFFFF")).toBeInTheDocument();
  });

  it("permet de modifier la couleur de référence", async () => {
    const user = userEvent.setup();
    render(<ColorSidebar />);

    await user.click(screen.getByText("#FFFFFF"));
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "#000000");
    await user.keyboard("{Enter}");

    // Vérifier que le store a été mis à jour
    const state = useBezierScaleStore.getState();
    expect(state.referenceColor).toBe("#000000");
  });

  it("permet de renommer une couleur", async () => {
    const user = userEvent.setup();
    render(<ColorSidebar />);

    await user.click(screen.getByText("003"));
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "Primary");
    await user.keyboard("{Enter}");

    expect(screen.getByText("Primary")).toBeInTheDocument();
  });

  it("permet de supprimer une couleur", async () => {
    const user = userEvent.setup();
    render(<ColorSidebar />);

    // Compter les couleurs avant
    const initialCount = screen.getByText(/\d+ couleurs?/);
    expect(initialCount).toHaveTextContent("5 couleurs");

    // Trouver un ColorItem (002 est un sample, donc supprimable) et simuler le hover
    const colorName = screen.getByText("002");
    const colorItem = colorName.closest("div")?.parentElement?.parentElement?.parentElement;
    if (colorItem) {
      fireEvent.mouseEnter(colorItem);
    }

    // Cliquer sur supprimer (le premier bouton disponible)
    const deleteButtons = screen.getAllByTitle("Supprimer");
    const firstDeleteButton = deleteButtons[0];
    if (firstDeleteButton) {
      await user.click(firstDeleteButton);
    }

    // Vérifier que le nombre a diminué
    expect(screen.getByText("4 couleurs")).toBeInTheDocument();
  });

  it("applique les classes CSS additionnelles", () => {
    const { container } = render(<ColorSidebar className="custom-class" />);

    expect(container.firstChild).toHaveClass("custom-class");
  });
});
