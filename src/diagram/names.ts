// Rules for turning what the user types into a save-file name.

/** True if the input has anything other than letters and spaces. */
export const hasInvalidChars = (input: string) => /[^A-Za-z ]/.test(input)

/** True if the name can be saved: letters/spaces only and not blank. */
export const isValidName = (input: string) => !hasInvalidChars(input) && input.trim().length > 0

/**
 * "first attempt One" → "first_attempt_one".
 * Trimmed and lowercased; 1 space → "_", 2 spaces → "__", 3+ spaces → "_".
 */
export const toFileName = (input: string) =>
  input
    .trim()
    .toLowerCase()
    .replace(/ {3,}/g, ' ')
    .replace(/ /g, '_')
