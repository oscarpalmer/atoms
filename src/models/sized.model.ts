// #region Types

export type SizedMapOptions<SizedKey, SizedValue> = {
	/**
	 * Maximum size of the _SizedMap_
	 */
	maximum?: number;
	/**
	 * Callback invoked when a key-value pair is evicted from the _SizedMap_
	 *
	 * _Any key-value pair removed during the initialization of the _SizedMap_ will __not__ trigger this callback_
	 */
	onEviction?: (key: SizedKey, value: SizedValue) => void;
};

// #endregion

// #region Variables

export const SIZED_MAXIMUM_ABSOLUTE = 16_777_216; // 2^24

export const SIZED_MAXIMUM_DEFAULT = 1_048_576; // 2^20

// #endregion
