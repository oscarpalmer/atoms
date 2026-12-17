import {ARRAY_CHUNK_MAX_SIZE} from '../../models/array/array.misc.model';

// #region Functions

/**
 * Chunk an array into smaller arrays
 *
 * @param array Array to chunk
 * @param size Size of each chunk _(minimum is `1`, maximum is `5000`; defaults to `5000`)_
 * @returns Array of arrays
 *
 * @example
 * ```typescript
 * chunk([1, 2, 3, 4, 5], 2); // => [[1, 2], [3, 4], [5]]
 * ```
 */
export function chunk<Item>(array: Item[], size?: number): Item[][] {
	if (!Array.isArray(array)) {
		return [];
	}

	if (array.length === 0) {
		return [];
	}

	const {length} = array;

	const actualSize =
		typeof size === 'number' && size > 0 && size <= ARRAY_CHUNK_MAX_SIZE
			? Math.max(Math.floor(size), 1)
			: ARRAY_CHUNK_MAX_SIZE;

	if (length <= actualSize) {
		return [array];
	}

	const chunks: Item[][] = [];

	let index = 0;

	while (index < length) {
		chunks.push(array.slice(index, index + actualSize));

		index += actualSize;
	}

	return chunks;
}

// #endregion
