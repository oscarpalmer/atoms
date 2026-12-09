// #region Types

export type StringMatch = 'endsWith' | 'includes' | 'startsWith';

// #endregion

// #region Variables

export const STRING_EXPRESSION_IGNORED: RegExp = /(^|\.)(__proto__|constructor|prototype)(\.|$)/i;

export const STRING_EXPRESSION_WORDS: RegExp = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu;

export const STRING_MATCH_ENDS_WITH: StringMatch = 'endsWith';

export const STRING_MATCH_INCLUDES: StringMatch = 'includes';

export const STRING_MATCH_STARTS_WITH: StringMatch = 'startsWith';

export const STRING_NEWLINE = '\n';

export const STRING_SURROGATE_HIGH_MAXIMUM = 0xdb_ff;

export const STRING_SURROGATE_HIGH_MINIMUM = 0xd8_00;

// #endregion
