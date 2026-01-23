/**
 * Composant EditableHex
 * Input spécialisé pour l'édition de codes HEX avec auto-submit
 */

import { useState, useRef, useEffect, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { normalizeExtendedHex } from "../utils/color";

// =============================================================================
// Types
// =============================================================================

interface EditableHexProps {
  /** Valeur HEX actuelle (ex: "#FF6B2C") */
  value: string;
  /** Callback quand une nouvelle valeur valide est soumise */
  onValueChange: (hex: string) => void;
  /** Fonction de validation externe (optionnelle) */
  validate?: (hex: string) => boolean;
  /** Classes CSS additionnelles */
  className?: string;
  /** Désactive l'édition */
  disabled?: boolean;
}

// =============================================================================
// Constantes
// =============================================================================

/** Regex pour caractères HEX valides */
const HEX_CHAR_REGEX = /^[0-9a-fA-F]*$/;

/** Longueur à laquelle déclencher l'auto-submit */
const AUTO_SUBMIT_LENGTH = 6;

// =============================================================================
// Composant
// =============================================================================

export function EditableHex({
  value,
  onValueChange,
  validate,
  className,
  disabled = false,
}: EditableHexProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus l'input quand on passe en mode édition
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  const handleClick = () => {
    if (!disabled) {
      setIsEditing(true);
      setEditValue(""); // Input vide, valeur actuelle en placeholder
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;

    // Retirer le # si l'utilisateur le tape
    const cleanValue = rawValue.startsWith("#") ? rawValue.slice(1) : rawValue;

    // Ne garder que les caractères HEX valides
    if (!HEX_CHAR_REGEX.test(cleanValue)) {
      return;
    }

    // Limiter à 6 caractères
    const truncated = cleanValue.slice(0, AUTO_SUBMIT_LENGTH);
    setEditValue(truncated);

    // Auto-submit si 6 caractères valides
    if (truncated.length === AUTO_SUBMIT_LENGTH) {
      submitValue(truncated);
    }
  };

  const handleBlur = () => {
    if (editValue.length > 0) {
      submitValue(editValue);
    } else {
      cancelEdit();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      if (editValue.length > 0) {
        submitValue(editValue);
      } else {
        cancelEdit();
      }
    } else if (e.key === "Escape") {
      cancelEdit();
    }
  };

  const submitValue = (input: string) => {
    const normalized = normalizeExtendedHex(input);

    if (!normalized) {
      // Format invalide, ignorer silencieusement
      cancelEdit();
      return;
    }

    // Vérifier si la couleur est identique à l'actuelle
    if (normalized.toUpperCase() === value.toUpperCase()) {
      cancelEdit();
      return;
    }

    // Validation externe optionnelle
    if (validate && !validate(normalized)) {
      // Validation échouée, ignorer silencieusement
      cancelEdit();
      return;
    }

    // Valeur valide, notifier le parent
    onValueChange(normalized);
    setIsEditing(false);
    setEditValue("");
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setEditValue("");
  };

  if (isEditing) {
    return (
      <div className={cn("inline-flex items-center font-mono", className)}>
        <span className="text-neutral-400">#</span>
        <input
          ref={inputRef}
          type="text"
          value={editValue}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={value.replace("#", "")}
          maxLength={AUTO_SUBMIT_LENGTH}
          className={cn(
            "w-16 bg-transparent border-b outline-none text-xs uppercase",
            "border-neutral-300 focus:border-blue-500",
            "placeholder:text-neutral-300"
          )}
          data-testid="editable-hex-input"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={cn(
        "text-left hover:bg-neutral-100 rounded px-1 -mx-1 transition-colors font-mono",
        disabled && "cursor-default hover:bg-transparent",
        className
      )}
      data-testid="editable-hex-button"
    >
      {value.toUpperCase()}
    </button>
  );
}
