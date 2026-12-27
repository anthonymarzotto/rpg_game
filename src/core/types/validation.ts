/**
 * Shared discriminated validation result contract used across combat action
 * validation and unit loadout validation.
 */
export type ValidationResult =
  | { readonly valid: true; readonly reason?: undefined }
  | { readonly valid: false; readonly reason: string };
