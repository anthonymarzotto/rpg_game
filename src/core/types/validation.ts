/**
 * Typed failure codes for combat and loadout validation so callers can branch
 * structurally without parsing human-readable English reason strings.
 */
export type ValidationErrorCode =
  | 'INVALID_ACTOR'
  | 'INSUFFICIENT_AP'
  | 'ONCE_PER_TURN'
  | 'SOURCE_CAP_REACHED'
  | 'INVALID_POSITION'
  | 'INVALID_TARGET'
  | 'OUT_OF_RANGE'
  | 'MIN_RANGE'
  | 'VERTICAL_REACH'
  | 'LOS_BLOCKED'
  | 'CONDITION_BLOCKED'
  | 'PATH_BLOCKED'
  | 'UNKNOWN';

/**
 * Shared discriminated validation result contract used across combat action
 * validation and unit loadout validation.
 */
export type ValidationResult =
  | { readonly valid: true; readonly reason?: undefined; readonly code?: undefined }
  | { readonly valid: false; readonly reason: string; readonly code?: ValidationErrorCode };
