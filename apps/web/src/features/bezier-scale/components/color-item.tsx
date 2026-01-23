/**
 * Composant ColorItem
 * Affiche une couleur dans la sidebar avec ses contrôles
 */

import { useState } from "react";
import type { GeneratedColor } from "../types";
import { EditableValue } from "./editable-value";
import { EditableHex } from "./editable-hex";
import { roundToPrecision } from "../utils/bezier";
import { validateHexForControlPoint } from "../utils/color";
import { validateApca } from "../schemas";
import { cn } from "@/lib/utils";

// =============================================================================
// Types
// =============================================================================

interface ColorItemProps {
  /** Couleur à afficher */
  color: GeneratedColor;
  /** Peut être promu en point de contrôle */
  canPromote: boolean;
  /** Peut être rétrogradé en sample */
  canDemote: boolean;
  /** Peut être supprimé */
  canDelete: boolean;
  /** Callback pour renommer */
  onRename: (name: string) => void;
  /** Callback pour promouvoir en point de contrôle */
  onPromote: () => void;
  /** Callback pour rétrograder */
  onDemote: () => void;
  /** Callback pour supprimer */
  onDelete: () => void;
  /** Callback pour modifier les valeurs L/C/H (points de contrôle uniquement) */
  onValuesChange?: (l: number, c: number, h: number) => void;
  /** Callback pour définir une contrainte APCA */
  onSetApcaConstraint?: (targetApca: number) => void;
}

// =============================================================================
// Icônes SVG
// =============================================================================

function PinIcon({ className }: { className?: string }) {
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
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

function UnpinIcon({ className }: { className?: string }) {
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
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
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
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </svg>
  );
}

function WarningIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn("w-4 h-4", className)}
    >
      <path d="M12 2L1 21h22L12 2zm0 3.99L19.53 19H4.47L12 5.99zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z" />
    </svg>
  );
}

// =============================================================================
// Composant
// =============================================================================

export function ColorItem({
  color,
  canPromote,
  canDemote,
  canDelete,
  onRename,
  onPromote,
  onDemote,
  onDelete,
  onValuesChange,
  onSetApcaConstraint,
}: ColorItemProps) {
  const [isHovered, setIsHovered] = useState(false);

  const isControlPoint = color.pointType === "control";
  const isConstrained = color.pointType === "constrained";

  return (
    <div
      className="flex items-start gap-3 p-3 rounded-lg hover:bg-neutral-50 transition-colors"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Swatch */}
      <div className="relative flex-shrink-0">
        {color.isOutOfGamut ? (
          <div className="w-12 h-12 rounded-md border border-neutral-200 bg-neutral-100 flex items-center justify-center">
            <WarningIcon className="text-red-500" />
          </div>
        ) : (
          <div
            className="w-12 h-12 rounded-md border border-neutral-200"
            style={{ backgroundColor: color.hex }}
          />
        )}
      </div>

      {/* Infos */}
      <div className="flex-1 min-w-0">
        {/* Ligne 1: Nom + Actions */}
        <div className="flex items-center justify-between gap-2">
          <EditableValue
            value={color.name}
            onValueChange={onRename}
            className="font-medium text-sm"
          />

          {/* Actions (visibles au hover) */}
          <div
            className={cn(
              "flex items-center gap-1 transition-opacity",
              isHovered ? "opacity-100" : "opacity-0"
            )}
          >
            {/* Pin/Unpin */}
            {canPromote && (
              <button
                type="button"
                onClick={onPromote}
                className="p-1 rounded hover:bg-neutral-200 text-neutral-500 hover:text-neutral-700"
                title="Transformer en point de contrôle"
              >
                <PinIcon />
              </button>
            )}
            {canDemote && (
              <button
                type="button"
                onClick={onDemote}
                className="p-1 rounded hover:bg-neutral-200 text-neutral-500 hover:text-neutral-700"
                title="Retirer le statut point de contrôle"
              >
                <UnpinIcon />
              </button>
            )}

            {/* Delete */}
            {canDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="p-1 rounded hover:bg-red-100 text-neutral-500 hover:text-red-600"
                title="Supprimer"
              >
                <TrashIcon />
              </button>
            )}
          </div>
        </div>

        {/* Ligne 2: Code HEX */}
        <div
          className={cn("text-xs text-neutral-500 font-mono mt-0.5", isControlPoint && "font-bold")}
        >
          {isControlPoint && onValuesChange ? (
            <EditableHex
              value={color.hex.toUpperCase()}
              onValueChange={(hex) => {
                const result = validateHexForControlPoint(hex);
                if (result) {
                  // Pour les couleurs achromatiques (gris), préserver la teinte actuelle
                  // car H n'est pas défini quand C ≈ 0
                  const isAchromatic = result.oklch.c < 0.001;
                  const h = isAchromatic ? color.oklch.h : result.oklch.h;
                  onValuesChange(result.oklch.l, result.oklch.c, h);
                }
              }}
              validate={(input) => validateHexForControlPoint(input) !== null}
            />
          ) : (
            <span>{color.hex.toUpperCase()}</span>
          )}
        </div>

        {/* Ligne 3: Valeurs */}
        <div className="flex items-center gap-2 text-xs text-neutral-400 mt-1">
          {/* APCA */}
          <span className="inline-flex items-center gap-0.5">
            <span className="text-neutral-500">APCA:</span>
            {!isControlPoint && onSetApcaConstraint ? (
              <EditableValue
                value={roundToPrecision(color.apca, 1).toString()}
                onValueChange={(val) => {
                  const num = parseFloat(val);
                  const result = validateApca(num);
                  if (result.success) {
                    onSetApcaConstraint(result.data);
                  }
                }}
                validate={(val) => {
                  const num = parseFloat(val);
                  return validateApca(num).success;
                }}
                className="w-10"
              />
            ) : (
              <span>{roundToPrecision(color.apca, 1)}</span>
            )}
            {isConstrained && color.targetApca !== undefined && (
              <span className="text-blue-500">→{color.targetApca}</span>
            )}
          </span>

          {/* L */}
          <span className="inline-flex items-center gap-0.5">
            <span className="text-neutral-500">L:</span>
            <span>{roundToPrecision(color.oklch.l, 2)}</span>
          </span>

          {/* C */}
          <span className="inline-flex items-center gap-0.5">
            <span className="text-neutral-500">C:</span>
            <span>{roundToPrecision(color.oklch.c, 3)}</span>
          </span>

          {/* H */}
          <span className="inline-flex items-center gap-0.5">
            <span className="text-neutral-500">H:</span>
            <span>{roundToPrecision(color.oklch.h, 2)}°</span>
          </span>
        </div>
      </div>
    </div>
  );
}
