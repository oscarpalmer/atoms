// #region Types

/**
 * Options for value comparison
 */
export type DiffOptions = {
	/**
	 * Should `null` and `undefined` be considered equal and ignored in the results?
	 */
	relaxedNullish?: boolean;
};

/**
 * Result of a comparison between two values
 */
export type DiffResult<First, Second = First> = {
	/**
	 * Original values that were compared
	 */
	original: DiffValue<First, Second>;
	/**
	 * Type of difference between the two values
	 */
	type: DiffType;
	/**
	 * Differences between the two values
	 *
	 * - Keys are in dot notation
	 * - Values are objects with `from` and `to` properties
	 */
	values: Record<string, DiffValue>;
};

export type DiffType = 'full' | 'none' | 'partial';

/**
 * Difference between two values
 */
export type DiffValue<First = unknown, Second = First> = {
	/**
	 * Value from the first value
	 */
	from: First;
	/**
	 * Value from the second value
	 */
	to: Second;
};

export type DiffKeyedValue = {
	key: string;
} & DiffValue;

// #endregion

// #region Variables

export const DIFF_FULL: DiffType = 'full';

export const DIFF_NONE: DiffType = 'none';

export const DIFF_PARTIAL: DiffType = 'partial';

// #endregion
