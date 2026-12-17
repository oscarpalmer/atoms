// #region Variables

export const EXPRESSION_INTEGER: RegExp = /^\d+$/;

export const EXPRESSION_NUMBER_BINARY: RegExp = /^0b[01]+$/i;

export const EXPRESSION_NUMBER_OCTAL: RegExp = /^0o[0-7]+$/i;

export const EXPRESSION_NUMBER_ZEROISH: RegExp = /^\s*0+\s*$/;

export const EXPRESSION_NUMERICAL_PREFIX: RegExp = /^\d/;

export const EXPRESSION_WHITESPACE_MULTIPLE: RegExp = /\s+/g;

export const NUMBER_OCTAL_VALUE = 8;

export const PROPERTY_PROTO = '__proto__';

export const TYPE_GENERATOR_FUNCTION_ASYNC = '[object AsyncGeneratorFunction]';

export const TYPE_GENERATOR_FUNCTION_SYNC = '[object GeneratorFunction]';

export const TYPE_GENERATOR_ASYNC = '[object AsyncGenerator]';

export const TYPE_GENERATOR_SYNC = '[object Generator]';

// #endregion
