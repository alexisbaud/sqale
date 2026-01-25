/**
 * Composant ColorSidebar
 * Sidebar affichant la liste des couleurs et les contrôles
 */

import {
  useBezierScaleStore,
  useGeneratedColors,
  useApcaConstraintColumns,
} from "../store/bezier-scale.store";
import { ColorItem } from "./color-item";
import { EditableValue } from "./editable-value";
import { ApcaConstraintColumn } from "./apca-constraint-column";
import { isValidHex, normalizeHex } from "../utils/color";
import {
  MAX_CONTROL_POINTS,
  MIN_COLORS,
  MAX_COLORS,
  MAX_APCA_CONSTRAINT_COLUMNS,
  DEFAULT_REFERENCE_COLOR,
} from "../constants";
import type { ApcaColumnId } from "../types";
import { cn } from "@/lib/utils";
import { PlusIcon } from "@/components/ui";

// =============================================================================
// Types
// =============================================================================

interface ColorSidebarProps {
  /** Classes CSS additionnelles */
  className?: string;
}

// =============================================================================
// Sous-composants
// =============================================================================

interface AddColorButtonProps {
  afterIndex: number;
  disabled: boolean;
  onClick: () => void;
}

function AddColorButton({ afterIndex: _afterIndex, disabled, onClick }: AddColorButtonProps) {
  if (disabled) return null;

  return (
    <div className="flex justify-center py-1 group">
      <button
        type="button"
        onClick={onClick}
        className="flex items-center gap-1 px-2 py-1 text-xs text-neutral-400
                   hover:text-neutral-600 hover:bg-neutral-100 rounded
                   opacity-0 group-hover:opacity-100 transition-opacity"
        title="Ajouter une couleur"
      >
        <PlusIcon className="w-3 h-3" />
        <span>Ajouter</span>
      </button>
    </div>
  );
}

interface ReferenceColorInputProps {
  value: string;
  onChange: (hex: string) => void;
}

function ReferenceColorInput({ value, onChange }: ReferenceColorInputProps) {
  const handleChange = (newValue: string) => {
    const normalized = normalizeHex(newValue);
    if (normalized) {
      onChange(normalized);
    }
  };

  return (
    <div className="p-4 border-t border-neutral-200">
      <label className="block text-xs text-neutral-500 mb-2">Couleur de référence APCA</label>
      <div className="flex items-center gap-2">
        <div
          className="w-8 h-8 rounded border border-neutral-200 flex-shrink-0"
          style={{ backgroundColor: value }}
        />
        <EditableValue
          value={value}
          onValueChange={handleChange}
          validate={isValidHex}
          className="font-mono text-sm"
        />
      </div>
    </div>
  );
}

// =============================================================================
// Composant principal
// =============================================================================

export function ColorSidebar({ className }: ColorSidebarProps) {
  const colors = useGeneratedColors();
  const colorDefinitions = useBezierScaleStore((s) => s.colorDefinitions);
  const referenceColor = useBezierScaleStore((s) => s.referenceColor);
  const apcaConstraintColumns = useApcaConstraintColumns();

  const addColor = useBezierScaleStore((s) => s.addColor);
  const removeColor = useBezierScaleStore((s) => s.removeColor);
  const setColorName = useBezierScaleStore((s) => s.setColorName);
  const setReferenceColor = useBezierScaleStore((s) => s.setReferenceColor);
  const promoteToControlPoint = useBezierScaleStore((s) => s.promoteToControlPoint);
  const demoteFromControlPoint = useBezierScaleStore((s) => s.demoteFromControlPoint);
  const setControlPointY = useBezierScaleStore((s) => s.setControlPointY);

  // Actions pour les colonnes APCA
  const addConstraintColumn = useBezierScaleStore((s) => s.addConstraintColumn);
  const removeConstraintColumn = useBezierScaleStore((s) => s.removeConstraintColumn);
  const setConstraintColumnReferenceColor = useBezierScaleStore(
    (s) => s.setConstraintColumnReferenceColor
  );
  const setApcaXConstraint = useBezierScaleStore((s) => s.setApcaXConstraint);
  const removeApcaXConstraint = useBezierScaleStore((s) => s.removeApcaXConstraint);

  // Compter les colonnes actives
  const activeColumnsCount = apcaConstraintColumns.filter((c) => c !== null).length;
  const canAddColumn = activeColumnsCount < MAX_APCA_CONSTRAINT_COLUMNS;

  // Compter les points de contrôle
  const controlPointCount = colorDefinitions.filter((c) => c.pointType === "control").length;

  // Trouver les indices des points de contrôle
  const controlPointIndices = colorDefinitions
    .map((c, i) => (c.pointType === "control" ? i : -1))
    .filter((i) => i !== -1);

  const firstControlIndex = controlPointIndices[0] ?? 0;
  const lastControlIndex = controlPointIndices[controlPointIndices.length - 1] ?? 0;

  const canAddColors = colors.length < MAX_COLORS;
  const canDeleteColors = colors.length > MIN_COLORS;

  return (
    <div className={cn("flex flex-col h-full bg-white border-r border-neutral-200", className)}>
      {/* Header */}
      <div className="p-4 border-b border-neutral-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-neutral-700">Échelle de couleurs</h2>
            <p className="text-xs text-neutral-400 mt-1">
              {colors.length} couleur{colors.length > 1 ? "s" : ""}
            </p>
          </div>

          {/* Bouton ajouter colonne APCA */}
          {canAddColumn && (
            <button
              type="button"
              onClick={() => addConstraintColumn(DEFAULT_REFERENCE_COLOR)}
              className="flex items-center gap-1 px-2 py-1 text-xs text-neutral-500
                         hover:text-neutral-700 hover:bg-neutral-100 rounded transition-colors"
              title="Ajouter une colonne de contraintes APCA"
            >
              <PlusIcon className="w-3 h-3" />
              <span>APCA</span>
            </button>
          )}
        </div>
      </div>

      {/* Contenu principal : couleurs + colonnes APCA */}
      <div className="flex-1 flex overflow-hidden">
        {/* Liste des couleurs */}
        <div className="flex-1 overflow-y-auto min-w-0">
          {colors.map((color, index) => {
            const colorDef = colorDefinitions[index];
            const isFirstControl = index === firstControlIndex;
            const isLastControl = index === lastControlIndex;
            const isControlPoint = colorDef?.pointType === "control";

            // Calculer l'index du point de contrôle dans les courbes
            // (position de cette couleur parmi les points de contrôle)
            const controlPointIndex = isControlPoint ? controlPointIndices.indexOf(index) : -1;

            // Un point peut être promu s'il n'est pas déjà un contrôle et qu'on n'a pas atteint le max
            const canPromote = !isControlPoint && controlPointCount < MAX_CONTROL_POINTS;

            // Un point peut être rétrogradé s'il est un contrôle, pas le premier ni le dernier
            const canDemote = isControlPoint && !isFirstControl && !isLastControl;

            // Un point peut être supprimé si on a plus que le minimum
            // et si ce n'est pas le premier ou dernier point de contrôle
            const canDelete =
              canDeleteColors && !(isControlPoint && (isFirstControl || isLastControl));

            // Callback pour mettre à jour les valeurs L/C/H d'un point de contrôle
            const handleValuesChange =
              isControlPoint && controlPointIndex !== -1
                ? (l: number, c: number, h: number) => {
                    // Mettre à jour chaque composante
                    (["L", "C", "H"] as const).forEach((component) => {
                      const value = component === "L" ? l : component === "C" ? c : h;
                      setControlPointY(component, controlPointIndex, value);
                    });
                  }
                : undefined;

            return (
              <div key={color.id}>
                <ColorItem
                  color={color}
                  canPromote={canPromote}
                  canDemote={canDemote}
                  canDelete={canDelete}
                  onRename={(name) => setColorName(index, name)}
                  onPromote={() => promoteToControlPoint(index)}
                  onDemote={() => demoteFromControlPoint(index)}
                  onDelete={() => removeColor(index)}
                  onValuesChange={handleValuesChange}
                />

                {/* Bouton d'ajout entre les couleurs */}
                {index < colors.length - 1 && (
                  <AddColorButton
                    afterIndex={index}
                    disabled={!canAddColors}
                    onClick={() => addColor(index)}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Colonnes de contraintes APCA */}
        {apcaConstraintColumns.map((column, idx) => {
          if (!column) return null;

          const columnId = idx as ApcaColumnId;

          return (
            <ApcaConstraintColumn
              key={`apca-col-${columnId}`}
              column={column}
              colors={colors}
              onReferenceColorChange={(hex) => setConstraintColumnReferenceColor(columnId, hex)}
              onSetConstraint={(colorId, targetApca, isPositive) =>
                setApcaXConstraint(colorId, columnId, targetApca, isPositive)
              }
              onRemoveConstraint={(colorId) => removeApcaXConstraint(colorId, columnId)}
              onRemoveColumn={() => removeConstraintColumn(columnId)}
              className="w-24 flex-shrink-0"
            />
          );
        })}
      </div>

      {/* Couleur de référence APCA (ancien système) */}
      <ReferenceColorInput value={referenceColor} onChange={setReferenceColor} />
    </div>
  );
}
