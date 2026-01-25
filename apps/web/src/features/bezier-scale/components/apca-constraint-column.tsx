/**
 * Composant ApcaConstraintColumn
 * Colonne de contraintes APCA avec header (couleur de référence) et liste de cellules
 */

import { cn } from "@/lib/utils";
import type { GeneratedColor, ApcaConstraintColumn as ApcaConstraintColumnType } from "../types";
import { ApcaConstraintCell } from "./apca-constraint-cell";
import { EditableValue } from "./editable-value";
import { isValidHex, normalizeHex } from "../utils/color";
import { getApcaAtX } from "../utils/apca-x-constraint";
import { useCurves } from "../store/bezier-scale.store";

// =============================================================================
// Types
// =============================================================================

interface ApcaConstraintColumnProps {
  /** Configuration de la colonne */
  column: ApcaConstraintColumnType;
  /** Liste des couleurs générées */
  colors: GeneratedColor[];
  /** Callback pour changer la couleur de référence */
  onReferenceColorChange: (hex: string) => void;
  /** Callback pour définir une contrainte */
  onSetConstraint: (colorId: string, targetApca: number, isPositive: boolean) => void;
  /** Callback pour supprimer une contrainte */
  onRemoveConstraint: (colorId: string) => void;
  /** Callback pour supprimer la colonne */
  onRemoveColumn: () => void;
  /** Classes CSS additionnelles */
  className?: string;
}

// =============================================================================
// Icônes
// =============================================================================

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("w-3 h-3", className)}
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

// =============================================================================
// Composant
// =============================================================================

export function ApcaConstraintColumn({
  column,
  colors,
  onReferenceColorChange,
  onSetConstraint,
  onRemoveConstraint,
  onRemoveColumn,
  className,
}: ApcaConstraintColumnProps) {
  const curves = useCurves();

  const handleReferenceChange = (value: string) => {
    const normalized = normalizeHex(value);
    if (normalized) {
      onReferenceColorChange(normalized);
    }
  };

  return (
    <div className={cn("flex flex-col border-l border-neutral-200", className)}>
      {/* Header avec couleur de référence */}
      <div className="p-2 border-b border-neutral-200 bg-neutral-50">
        <div className="flex items-center gap-1">
          {/* Swatch couleur de référence */}
          <div
            className="w-6 h-6 rounded border border-neutral-300 flex-shrink-0"
            style={{ backgroundColor: column.referenceColor }}
          />

          {/* Input couleur de référence */}
          <EditableValue
            value={column.referenceColor}
            onValueChange={handleReferenceChange}
            validate={isValidHex}
            className="flex-1 text-xs font-mono w-16"
          />

          {/* Bouton supprimer colonne */}
          <button
            type="button"
            onClick={onRemoveColumn}
            className="p-1 rounded hover:bg-neutral-200 text-neutral-400 hover:text-neutral-600"
            title="Supprimer cette colonne"
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      {/* Liste des cellules de contrainte */}
      <div className="flex-1 overflow-y-auto">
        {colors.map((color) => {
          const isControlPoint = color.pointType === "control";

          // Trouver le statut de contrainte pour cette couleur sur cette colonne
          const constraintStatus = color.constraintStatuses?.find((s) => s.columnId === column.id);

          // Calculer l'APCA actuel par rapport à cette référence
          const currentApca = getApcaAtX(curves, color.x, column.referenceColor);

          return (
            <div
              key={color.id}
              className={cn(
                "flex items-center justify-center min-h-[60px] border-b border-neutral-100",
                isControlPoint && "bg-neutral-50"
              )}
            >
              <ApcaConstraintCell
                currentApca={currentApca}
                actualApca={constraintStatus?.actualApca}
                targetApca={constraintStatus?.targetApca}
                isPositive={constraintStatus?.isPositive ?? true}
                isSatisfied={constraintStatus?.isSatisfied ?? true}
                isDisabled={isControlPoint}
                onChange={(targetApca, isPositive) => {
                  onSetConstraint(color.id, targetApca, isPositive);
                }}
                onRemove={() => onRemoveConstraint(color.id)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
