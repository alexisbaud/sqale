import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Fusionne les classes Tailwind de manière intelligente.
 * Utilise clsx pour la logique conditionnelle et tailwind-merge
 * pour résoudre les conflits de classes.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
