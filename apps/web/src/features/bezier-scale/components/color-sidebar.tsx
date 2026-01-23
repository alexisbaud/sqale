/**
 * Composant ColorSidebar
 * Sidebar affichant la liste des couleurs et les contrôles
 */

import { useBezierScaleStore, useGeneratedColors } from "../store/bezier-scale.store";
import { ColorItem } from "./color-item";
import { EditableValue } from "./editable-value";
import { isValidHex, normalizeHex } from "../utils/color";
import { MAX_CONTROL_POINTS, MIN_COLORS, MAX_COLORS } from "../constants";
import { cn } from "@/lib/utils";

// =============================================================================
// Types
// =============================================================================

interface ColorSidebarProps {
  /** Classes CSS additionnelles */
  className?: string;
}

// =============================================================================
// Icônes
// =============================================================================

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("w-4 h-4", className)}
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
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

  const addColor = useBezierScaleStore((s) => s.addColor);
  const removeColor = useBezierScaleStore((s) => s.removeColor);
  const setColorName = useBezierScaleStore((s) => s.setColorName);
  const setReferenceColor = useBezierScaleStore((s) => s.setReferenceColor);
  const promoteToControlPoint = useBezierScaleStore((s) => s.promoteToControlPoint);
  const demoteFromControlPoint = useBezierScaleStore((s) => s.demoteFromControlPoint);
  const setControlPointY = useBezierScaleStore((s) => s.setControlPointY);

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
        <h2 className="text-sm font-semibold text-neutral-700">Échelle de couleurs</h2>
        <p className="text-xs text-neutral-400 mt-1">
          {colors.length} couleur{colors.length > 1 ? "s" : ""}
        </p>
      </div>

      {/* Liste des couleurs */}
      <div className="flex-1 overflow-y-auto">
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

      {/* Couleur de référence APCA */}
      <ReferenceColorInput value={referenceColor} onChange={setReferenceColor} />
    </div>
  );
}
