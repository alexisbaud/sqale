/**
 * Utilitaires DOM avec type guards
 */

// =============================================================================
// Type Guards
// =============================================================================

/**
 * Vérifie si un EventTarget est un Element
 * Utilisé pour les APIs de pointer capture
 */
export function isElement(target: EventTarget | null): target is Element {
  return target !== null && target instanceof Element;
}

// =============================================================================
// Pointer Capture Helpers
// =============================================================================

/**
 * Capture le pointeur sur un élément de manière type-safe
 *
 * @param target - EventTarget de l'événement
 * @param pointerId - ID du pointeur à capturer
 */
export function capturePointer(target: EventTarget | null, pointerId: number): void {
  if (isElement(target) && "setPointerCapture" in target) {
    target.setPointerCapture(pointerId);
  }
}

/**
 * Libère le pointeur d'un élément de manière type-safe
 *
 * @param target - EventTarget de l'événement
 * @param pointerId - ID du pointeur à libérer
 */
export function releasePointer(target: EventTarget | null, pointerId: number): void {
  if (isElement(target) && "releasePointerCapture" in target) {
    target.releasePointerCapture(pointerId);
  }
}
