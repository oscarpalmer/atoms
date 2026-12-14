// #region Types

export type QueryGroup = {
	array: boolean;
	values: string[];
};

export type QueryOptions = {
	/**
	 * Coerce values to their appropriate types, e.g., `boolean`, `number`, and `Date`? _(defaults to `true`)_
	 */
	coercion?: boolean;
};

// #endregion

// #region Variables

export const QUERY_AMPERSAND = '&';

export const QUERY_EXPRESSION_ARRAY_SUFFIX: RegExp = /\[\]$/;

export const QUERY_EXPRESSION_BOOLEAN: RegExp = /^(false|true)$/;

export const QUERY_TRUE = 'true';

export const QUERY_TYPES: Set<string> = new Set(['boolean', 'number', 'string']);

// #endregion
