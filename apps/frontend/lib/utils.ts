import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge Tailwind class names, letting later (caller-supplied) utilities win
 * over earlier (component default) ones in the same conflict group.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
