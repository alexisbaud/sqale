import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditableHex } from "./editable-hex";

// =============================================================================
// Tests: Rendu initial
// =============================================================================

describe("EditableHex", () => {
  describe("rendu initial", () => {
    it("affiche la valeur HEX en majuscules", () => {
      render(<EditableHex value="#ff6b2c" onValueChange={() => {}} />);

      expect(screen.getByText("#FF6B2C")).toBeInTheDocument();
    });

    it("affiche un bouton cliquable", () => {
      render(<EditableHex value="#FF6B2C" onValueChange={() => {}} />);

      const button = screen.getByTestId("editable-hex-button");
      expect(button).toBeInTheDocument();
      expect(button.tagName).toBe("BUTTON");
    });

    it("désactive le bouton si disabled=true", () => {
      render(<EditableHex value="#FF6B2C" onValueChange={() => {}} disabled />);

      const button = screen.getByTestId("editable-hex-button");
      expect(button).toBeDisabled();
    });
  });

  // =============================================================================
  // Tests: Passage en mode édition
  // =============================================================================

  describe("mode édition", () => {
    it("passe en mode édition au clic", async () => {
      const user = userEvent.setup();
      render(<EditableHex value="#FF6B2C" onValueChange={() => {}} />);

      await user.click(screen.getByTestId("editable-hex-button"));

      expect(screen.getByTestId("editable-hex-input")).toBeInTheDocument();
    });

    it("affiche un input vide avec la valeur en placeholder", async () => {
      const user = userEvent.setup();
      render(<EditableHex value="#FF6B2C" onValueChange={() => {}} />);

      await user.click(screen.getByTestId("editable-hex-button"));

      const input = screen.getByTestId("editable-hex-input");
      expect(input).toHaveValue("");
      expect(input).toHaveAttribute("placeholder", "FF6B2C");
    });

    it("focus l'input automatiquement", async () => {
      const user = userEvent.setup();
      render(<EditableHex value="#FF6B2C" onValueChange={() => {}} />);

      await user.click(screen.getByTestId("editable-hex-button"));

      expect(screen.getByTestId("editable-hex-input")).toHaveFocus();
    });

    it("ne passe pas en mode édition si disabled", async () => {
      const user = userEvent.setup();
      render(<EditableHex value="#FF6B2C" onValueChange={() => {}} disabled />);

      await user.click(screen.getByTestId("editable-hex-button"));

      expect(screen.queryByTestId("editable-hex-input")).not.toBeInTheDocument();
    });
  });

  // =============================================================================
  // Tests: Auto-submit après 6 caractères
  // =============================================================================

  describe("auto-submit", () => {
    it("soumet automatiquement après 6 caractères HEX valides", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "00FF00");

      expect(handleChange).toHaveBeenCalledWith("#00FF00");
    });

    it("normalise la valeur avant de soumettre", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "aabbcc");

      expect(handleChange).toHaveBeenCalledWith("#AABBCC");
    });

    it("ferme l'input après auto-submit", async () => {
      const user = userEvent.setup();
      render(<EditableHex value="#FF6B2C" onValueChange={() => {}} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "00FF00");

      expect(screen.queryByTestId("editable-hex-input")).not.toBeInTheDocument();
    });
  });

  // =============================================================================
  // Tests: Formats étendus
  // =============================================================================

  describe("formats étendus", () => {
    it("accepte le format 3 caractères au blur", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "F00");
      fireEvent.blur(screen.getByTestId("editable-hex-input"));

      expect(handleChange).toHaveBeenCalledWith("#FF0000");
    });

    it("accepte le format 2 caractères au blur", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "80");
      fireEvent.blur(screen.getByTestId("editable-hex-input"));

      expect(handleChange).toHaveBeenCalledWith("#808080");
    });

    it("accepte le format 1 caractère au blur", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "F");
      fireEvent.blur(screen.getByTestId("editable-hex-input"));

      expect(handleChange).toHaveBeenCalledWith("#FFFFFF");
    });
  });

  // =============================================================================
  // Tests: Escape (annulation)
  // =============================================================================

  describe("annulation avec Escape", () => {
    it("annule et ferme l'input sur Escape", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "ABC");
      await user.keyboard("{Escape}");

      expect(handleChange).not.toHaveBeenCalled();
      expect(screen.queryByTestId("editable-hex-input")).not.toBeInTheDocument();
    });
  });

  // =============================================================================
  // Tests: Enter (validation manuelle)
  // =============================================================================

  describe("validation avec Enter", () => {
    it("soumet la valeur sur Enter", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "ABC");
      await user.keyboard("{Enter}");

      expect(handleChange).toHaveBeenCalledWith("#AABBCC");
    });

    it("annule sur Enter si input vide", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.keyboard("{Enter}");

      expect(handleChange).not.toHaveBeenCalled();
      expect(screen.queryByTestId("editable-hex-input")).not.toBeInTheDocument();
    });
  });

  // =============================================================================
  // Tests: Blur (validation)
  // =============================================================================

  describe("validation avec blur", () => {
    it("soumet la valeur sur blur", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "ABC");
      fireEvent.blur(screen.getByTestId("editable-hex-input"));

      expect(handleChange).toHaveBeenCalledWith("#AABBCC");
    });

    it("annule sur blur si input vide", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      fireEvent.blur(screen.getByTestId("editable-hex-input"));

      expect(handleChange).not.toHaveBeenCalled();
    });
  });

  // =============================================================================
  // Tests: Validation externe
  // =============================================================================

  describe("validation externe", () => {
    it("appelle validate avant de soumettre", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      const validate = vi.fn().mockReturnValue(true);
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} validate={validate} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "00FF00");

      expect(validate).toHaveBeenCalledWith("#00FF00");
      expect(handleChange).toHaveBeenCalled();
    });

    it("ignore silencieusement si validate retourne false", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      const validate = vi.fn().mockReturnValue(false);
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} validate={validate} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "00FF00");

      expect(validate).toHaveBeenCalledWith("#00FF00");
      expect(handleChange).not.toHaveBeenCalled();
    });
  });

  // =============================================================================
  // Tests: Cas particuliers
  // =============================================================================

  describe("cas particuliers", () => {
    it("ne soumet pas si la couleur est identique", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<EditableHex value="#FF6B2C" onValueChange={handleChange} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "FF6B2C");

      expect(handleChange).not.toHaveBeenCalled();
    });

    it("ignore les caractères non-HEX", async () => {
      const user = userEvent.setup();
      render(<EditableHex value="#FF6B2C" onValueChange={() => {}} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "GHI");

      expect(screen.getByTestId("editable-hex-input")).toHaveValue("");
    });

    it("retire automatiquement le # si tapé", async () => {
      const user = userEvent.setup();
      render(<EditableHex value="#FF6B2C" onValueChange={() => {}} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      await user.type(screen.getByTestId("editable-hex-input"), "#ABC");

      expect(screen.getByTestId("editable-hex-input")).toHaveValue("ABC");
    });

    it("limite l'input à 6 caractères", async () => {
      const user = userEvent.setup();
      render(<EditableHex value="#FF6B2C" onValueChange={() => {}} />);

      await user.click(screen.getByTestId("editable-hex-button"));
      // Le premier caractère après les 6 devrait déclencher auto-submit
      // donc on ne peut pas taper plus de 6
      await user.type(screen.getByTestId("editable-hex-input"), "AABBCC");

      // L'input devrait se fermer après auto-submit
      expect(screen.queryByTestId("editable-hex-input")).not.toBeInTheDocument();
    });
  });
});
