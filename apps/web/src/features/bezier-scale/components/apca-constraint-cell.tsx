/**
 * Composant ApcaConstraintCell
 * Cellule de contrainte APCA avec toggle +/- et input numérique
 */

import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { APCA_RANGE } from "../constants";

// =============================================================================
// Types
// =============================================================================

interface ApcaConstraintCellProps {
  /** Valeur APCA actuelle (calculée) - affichée en placeholder */
  currentApca?: number;
  /** Valeur APCA réellement atteinte (pour les contraintes) */
  actualApca?: number;
  /** Valeur APCA cible (si contrainte active) */
  targetApca?: number;
  /** Direction du contraste (true = positif) */
  isPositive?: boolean;
  /** Indique si la contrainte est satisfaite */
  isSatisfied?: boolean;
  /** Indique si la cellule est désactivée (point de contrôle) */
  isDisabled?: boolean;
  /** Callback quand la contrainte change */
  onChange?: (targetApca: number, isPositive: boolean) => void;
  /** Callback quand la contrainte est supprimée */
  onRemove?: () => void;
  /** Classes CSS additionnelles */
  className?: string;
}

// =============================================================================
// Composant
// =============================================================================

export function ApcaConstraintCell({
  currentApca,
  actualApca,
  targetApca,
  isPositive = true,
  isSatisfied = true,
  isDisabled = false,
  onChange,
  onRemove,
  className,
}: ApcaConstraintCellProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const hasConstraint = targetApca !== undefined;

  // Focus input quand on passe en mode édition
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Gérer le toggle +/-
  const handleToggleSign = () => {
    if (isDisabled || !onChange) return;

    if (hasConstraint && targetApca !== undefined) {
      onChange(targetApca, !isPositive);
    }
  };

  // Démarrer l'édition
  const handleStartEdit = () => {
    if (isDisabled) return;
    setEditValue(hasConstraint && targetApca !== undefined ? String(targetApca) : "");
    setIsEditing(true);
  };

  // Valider l'édition
  const handleCommit = () => {
    setIsEditing(false);

    if (!editValue.trim()) {
      // Si vide, supprimer la contrainte
      if (hasConstraint && onRemove) {
        onRemove();
      }
      return;
    }

    const value = parseFloat(editValue);
    if (isNaN(value) || value < APCA_RANGE.min || value > APCA_RANGE.max) {
      // Valeur invalide, annuler
      return;
    }

    if (onChange) {
      onChange(value, isPositive);
    }
  };

  // Gérer les touches
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleCommit();
    } else if (e.key === "Escape") {
      setIsEditing(false);
    }
  };

  // Désactivé : afficher un tiret
  if (isDisabled) {
    return (
      <div
        className={cn(
          "flex items-center justify-center h-8 px-2 text-xs text-neutral-300",
          className
        )}
      >
        —
      </div>
    );
  }

  // Mode édition
  if (isEditing) {
    return (
      <div className={cn("flex items-center gap-1 h-8", className)}>
        <button
          type="button"
          onClick={handleToggleSign}
          className={cn(
            "w-5 h-5 flex items-center justify-center rounded text-xs font-bold",
            isPositive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
          )}
        >
          {isPositive ? "+" : "−"}
        </button>
        <input
          ref={inputRef}
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={handleCommit}
          onKeyDown={handleKeyDown}
          placeholder={currentApca !== undefined ? currentApca.toFixed(0) : ""}
          className={cn(
            "w-12 h-6 px-1 text-xs font-mono text-center rounded border",
            "focus:outline-none focus:ring-1 focus:ring-blue-500",
            !isSatisfied && "border-red-300 bg-red-50"
          )}
        />
      </div>
    );
  }

  // Mode affichage
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 min-h-[40px] cursor-pointer group",
        className
      )}
      onClick={handleStartEdit}
    >
      {hasConstraint ? (
        <>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleSign();
              }}
              className={cn(
                "w-5 h-5 flex items-center justify-center rounded text-xs font-bold transition-colors",
                isPositive
                  ? "bg-green-100 text-green-700 hover:bg-green-200"
                  : "bg-red-100 text-red-700 hover:bg-red-200"
              )}
            >
              {isPositive ? "+" : "−"}
            </button>
            <span
              className={cn(
                "text-xs font-mono tabular-nums",
                !isSatisfied && "text-red-600 font-semibold"
              )}
            >
              {targetApca}
            </span>
          </div>
          {/* Afficher l'APCA réel sous la cible */}
          {actualApca !== undefined && (
            <span
              className={cn(
                "text-[10px] font-mono tabular-nums",
                isSatisfied ? "text-neutral-400" : "text-red-400"
              )}
            >
              ({actualApca >= 0 ? "+" : ""}
              {actualApca.toFixed(1)})
            </span>
          )}
        </>
      ) : (
        <span className="text-xs text-neutral-400 group-hover:text-neutral-600 transition-colors">
          {currentApca !== undefined ? currentApca.toFixed(0) : "—"}
        </span>
      )}
    </div>
  );
}
