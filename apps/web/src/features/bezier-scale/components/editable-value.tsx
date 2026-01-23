/**
 * Composant EditableValue
 * Valeur cliquable qui devient un input au clic
 */

import { useState, useRef, useEffect, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

// =============================================================================
// Types
// =============================================================================

interface EditableValueProps {
  /** Valeur affichée */
  value: string;
  /** Callback quand la valeur est modifiée */
  onValueChange: (newValue: string) => void;
  /** Fonction de validation (retourne true si valide) */
  validate?: (value: string) => boolean;
  /** Placeholder quand l'input est vide */
  placeholder?: string;
  /** Classes CSS additionnelles */
  className?: string;
  /** Désactive l'édition */
  disabled?: boolean;
  /** Type d'input */
  inputType?: "text" | "number";
  /** Préfixe affiché (ex: "#" pour HEX) */
  prefix?: string;
  /** Suffixe affiché (ex: "%" pour pourcentage) */
  suffix?: string;
}

// =============================================================================
// Composant
// =============================================================================

export function EditableValue({
  value,
  onValueChange,
  validate,
  placeholder = "",
  className,
  disabled = false,
  inputType = "text",
  prefix,
  suffix,
}: EditableValueProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [isValid, setIsValid] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus l'input quand on passe en mode édition
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Synchroniser la valeur quand elle change de l'extérieur
  useEffect(() => {
    if (!isEditing) {
      setEditValue(value);
    }
  }, [value, isEditing]);

  const handleClick = () => {
    if (!disabled) {
      setIsEditing(true);
      setEditValue(value);
      setIsValid(true);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setEditValue(newValue);

    if (validate) {
      setIsValid(validate(newValue));
    }
  };

  const handleBlur = () => {
    commitChange();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      commitChange();
    } else if (e.key === "Escape") {
      cancelChange();
    }
  };

  const commitChange = () => {
    if (validate && !validate(editValue)) {
      // Valeur invalide, revenir à l'ancienne valeur
      setEditValue(value);
    } else {
      // Valeur valide, notifier le parent
      onValueChange(editValue);
    }
    setIsEditing(false);
    setIsValid(true);
  };

  const cancelChange = () => {
    setEditValue(value);
    setIsEditing(false);
    setIsValid(true);
  };

  if (isEditing) {
    return (
      <div className={cn("inline-flex items-center", className)}>
        {prefix && <span className="text-neutral-400">{prefix}</span>}
        <input
          ref={inputRef}
          type={inputType}
          value={editValue}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={cn(
            "w-full bg-transparent border-b outline-none text-sm",
            isValid ? "border-neutral-300 focus:border-blue-500" : "border-red-500"
          )}
        />
        {suffix && <span className="text-neutral-400">{suffix}</span>}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={cn(
        "text-left hover:bg-neutral-100 rounded px-1 -mx-1 transition-colors",
        disabled && "cursor-default hover:bg-transparent",
        className
      )}
    >
      {prefix}
      {value || placeholder}
      {suffix}
    </button>
  );
}
