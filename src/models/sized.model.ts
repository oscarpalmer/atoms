// #region Types

export type SizedMapOptions<SizedKey, SizedValue> = {
	/**
	 * Maximum size of the _SizedMap_
	 */
	maximum?: number;
	/**
	 * Callback for when a key-value pair is evicted
	 *
	 * _Not called for pairs removed during initialization_
	 */
	onEviction?: (key: SizedKey, value: SizedValue) => void;
};

// #endregion

// #region Variables

export const SIZED_MAXIMUM_ABSOLUTE = 16_777_216; // 2^24

export const SIZED_MAXIMUM_DEFAULT = 1_048_576; // 2^20

// #endregion
