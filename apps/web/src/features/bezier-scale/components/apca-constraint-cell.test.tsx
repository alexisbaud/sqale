/**
 * Tests pour le composant ApcaConstraintCell
 */

import { render, fireEvent } from "@testing-library/react";
import { ApcaConstraintCell } from "./apca-constraint-cell";

describe("ApcaConstraintCell", () => {
  describe("État initial (sans contrainte)", () => {
    it("affiche la valeur APCA actuelle en placeholder", () => {
      const { container } = render(<ApcaConstraintCell currentApca={45.5} />);

      expect(container.textContent).toContain("46"); // Arrondi
    });

    it("n'affiche pas le toggle +/- sans contrainte active", () => {
      const { container } = render(<ApcaConstraintCell currentApca={45.5} />);

      // Le toggle n'est visible que quand il y a une contrainte
      const toggleButton = container.querySelector("button");
      expect(toggleButton).toBeNull();
    });
  });

  describe("État avec contrainte", () => {
    it("affiche la valeur cible et le toggle", () => {
      const { container } = render(
        <ApcaConstraintCell currentApca={45.5} targetApca={60} isPositive={true} />
      );

      expect(container.textContent).toContain("60");
      expect(container.textContent).toContain("+");
    });

    it("affiche - quand isPositive est false", () => {
      const { container } = render(
        <ApcaConstraintCell currentApca={45.5} targetApca={60} isPositive={false} />
      );

      expect(container.textContent).toContain("−");
    });

    it("affiche en rouge si la contrainte n'est pas satisfaite", () => {
      const { container } = render(
        <ApcaConstraintCell
          currentApca={45.5}
          targetApca={60}
          isPositive={true}
          isSatisfied={false}
        />
      );

      // Vérifier qu'il y a une classe text-red
      const span = container.querySelector("span.text-red-600");
      expect(span).toBeInTheDocument();
    });

    it("n'affiche pas en rouge si la contrainte est satisfaite", () => {
      const { container } = render(
        <ApcaConstraintCell currentApca={60} targetApca={60} isPositive={true} isSatisfied={true} />
      );

      const span = container.querySelector("span.text-red-600");
      expect(span).not.toBeInTheDocument();
    });
  });

  describe("État désactivé (point de contrôle)", () => {
    it("affiche un tiret quand désactivé", () => {
      const { container } = render(<ApcaConstraintCell currentApca={45.5} isDisabled={true} />);

      expect(container.textContent).toContain("—");
    });

    it("n'est pas cliquable quand désactivé", () => {
      const handleChange = vi.fn();
      const { container } = render(
        <ApcaConstraintCell currentApca={45.5} isDisabled={true} onChange={handleChange} />
      );

      const div = container.firstChild as HTMLElement;
      fireEvent.click(div);

      expect(handleChange).not.toHaveBeenCalled();
    });
  });

  describe("Interactions", () => {
    it("appelle onChange avec la nouvelle valeur quand on valide", async () => {
      const handleChange = vi.fn();
      const { container } = render(
        <ApcaConstraintCell currentApca={45.5} onChange={handleChange} />
      );

      // Cliquer pour passer en mode édition
      const div = container.firstChild as HTMLElement;
      fireEvent.click(div);

      // Trouver l'input et saisir une valeur
      const input = container.querySelector("input");
      expect(input).toBeInTheDocument();

      fireEvent.change(input!, { target: { value: "60" } });
      fireEvent.blur(input!);

      expect(handleChange).toHaveBeenCalledWith(60, true);
    });

    it("appelle onChange avec isPositive=false quand on toggle", async () => {
      const handleChange = vi.fn();
      const { container } = render(
        <ApcaConstraintCell
          currentApca={45.5}
          targetApca={60}
          isPositive={true}
          onChange={handleChange}
        />
      );

      // Trouver le bouton toggle
      const toggleButton = container.querySelector("button");
      expect(toggleButton).toBeInTheDocument();

      fireEvent.click(toggleButton!);

      expect(handleChange).toHaveBeenCalledWith(60, false);
    });

    it("appelle onRemove quand on vide la valeur", async () => {
      const handleRemove = vi.fn();
      const { container } = render(
        <ApcaConstraintCell
          currentApca={45.5}
          targetApca={60}
          isPositive={true}
          onRemove={handleRemove}
        />
      );

      // Cliquer pour passer en mode édition
      const div = container.firstChild as HTMLElement;
      fireEvent.click(div);

      // Vider l'input
      const input = container.querySelector("input");
      fireEvent.change(input!, { target: { value: "" } });
      fireEvent.blur(input!);

      expect(handleRemove).toHaveBeenCalled();
    });

    it("valide avec Enter", async () => {
      const handleChange = vi.fn();
      const { container } = render(
        <ApcaConstraintCell currentApca={45.5} onChange={handleChange} />
      );

      // Cliquer pour passer en mode édition
      const div = container.firstChild as HTMLElement;
      fireEvent.click(div);

      const input = container.querySelector("input");
      fireEvent.change(input!, { target: { value: "60" } });
      fireEvent.keyDown(input!, { key: "Enter" });

      expect(handleChange).toHaveBeenCalledWith(60, true);
    });

    it("annule avec Escape", async () => {
      const handleChange = vi.fn();
      const { container } = render(
        <ApcaConstraintCell currentApca={45.5} onChange={handleChange} />
      );

      // Cliquer pour passer en mode édition
      const div = container.firstChild as HTMLElement;
      fireEvent.click(div);

      const input = container.querySelector("input");
      fireEvent.change(input!, { target: { value: "60" } });
      fireEvent.keyDown(input!, { key: "Escape" });

      // L'input devrait disparaître sans appeler onChange
      expect(handleChange).not.toHaveBeenCalled();
    });

    it("ignore les valeurs invalides", async () => {
      const handleChange = vi.fn();
      const { container } = render(
        <ApcaConstraintCell currentApca={45.5} onChange={handleChange} />
      );

      // Cliquer pour passer en mode édition
      const div = container.firstChild as HTMLElement;
      fireEvent.click(div);

      const input = container.querySelector("input");
      fireEvent.change(input!, { target: { value: "abc" } });
      fireEvent.blur(input!);

      expect(handleChange).not.toHaveBeenCalled();
    });

    it("ignore les valeurs hors plage (> 108)", async () => {
      const handleChange = vi.fn();
      const { container } = render(
        <ApcaConstraintCell currentApca={45.5} onChange={handleChange} />
      );

      const div = container.firstChild as HTMLElement;
      fireEvent.click(div);

      const input = container.querySelector("input");
      fireEvent.change(input!, { target: { value: "150" } });
      fireEvent.blur(input!);

      expect(handleChange).not.toHaveBeenCalled();
    });

    it("ignore les valeurs négatives", async () => {
      const handleChange = vi.fn();
      const { container } = render(
        <ApcaConstraintCell currentApca={45.5} onChange={handleChange} />
      );

      const div = container.firstChild as HTMLElement;
      fireEvent.click(div);

      const input = container.querySelector("input");
      fireEvent.change(input!, { target: { value: "-10" } });
      fireEvent.blur(input!);

      expect(handleChange).not.toHaveBeenCalled();
    });
  });
});
