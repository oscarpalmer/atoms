import {shuffle} from './internal/array/shuffle';
import {isSafeNumber} from './internal/is';
import {getRandom, getRandomInteger} from './internal/random';
import {
	RANDOM_ALPHABET,
	RANDOM_BOOLEAN_MODIFIER,
	RANDOM_HEX_CHARACTERS,
	RANDOM_HEX_MAXIMUM,
} from './models/random.model';

// #region Functions

/**
 * Get a random boolean
 *
 * @returns Random boolean
 */
export function getRandomBoolean(): boolean {
	return getRandom() > RANDOM_BOOLEAN_MODIFIER;
}

/**
 * Get a random string of a specific length
 *
 * @param length Length of the string
 * @param selection Characters to select from _(defaults to lowercase English alphabet)_
 * @returns Random string
 */
export function getRandomCharacters(length: number, selection?: string): string {
	if (!isSafeNumber(length) || length <= 0) {
		return '';
	}

	const actual =
		typeof selection === 'string' && selection.length > 0 ? selection : RANDOM_ALPHABET;

	const size = Math.floor(length);

	let characters = '';

	for (let index = 0; index < size; index += 1) {
		characters += actual.charAt(getRandomInteger(0, actual.length - 1));
	}

	return characters;
}

/**
 * Get a random hexadecimal color
 *
 * @param prefix Prefix the color with `#`? _(defaults to `false`)_
 * @returns Random hexadecimal color string in the format `(#)RRGGBB`
 */
export function getRandomColor(prefix?: boolean): string {
	let color = prefix === true ? '#' : '';

	for (let index = 0; index < 6; index += 1) {
		color += getRandomHex();
	}

	return color;
}

/**
 * Get a random hexadecimal character
 *
 * @returns Random hexadecimal character from `0-9` and `A-F`
 */
export function getRandomHex(): string {
	return RANDOM_HEX_CHARACTERS[getRandomInteger(0, RANDOM_HEX_MAXIMUM)];
}

/**
 * Get a random item from an array
 *
 * @param array Array to get from
 * @returns Random item, or `undefined` if the array is empty
 */
export function getRandomItem<Value>(array: Value[]): Value | undefined {
	if (!Array.isArray(array) || array.length === 0) {
		return;
	}

	return array.length === 1 ? array[0] : array[getRandomInteger(0, array.length - 1)];
}

/**
 * Get a number of random items from an array
 *
 * @param array Array to get from
 * @param amount Number of items to get
 * @returns Array of random items
 *
 * @example
 * ```typescript
 * const array = [1, 2, 3, 4, 5];
 * getRandomItems(array, 2); // [2, 4], maybe? it's random ;-)
 * ```
 */
export function getRandomItems<Value>(array: Value[], amount: number): Value[];

/**
 * Get a shuffled array
 *
 * @param array Array to get from
 * @returns Shuffled copy of the array
 *
 * @example
 * ```typescript
 * const array = [1, 2, 3, 4, 5];
 * getRandomItems(array); // [3, 1, 5, 2, 4], maybe? it's random ;-)
 * ```
 */
export function getRandomItems<Value>(array: Value[]): Value[];

export function getRandomItems<Value>(array: Value[], amount?: number): Value[] {
	if (!Array.isArray(array) || array.length === 0 || amount === 0) {
		return [];
	}

	if (array.length < 2) {
		return array;
	}

	if (amount === 1) {
		return [array[getRandomInteger(0, array.length - 1)]];
	}

	return typeof amount !== 'number' || amount <= 0 || amount >= array.length
		? shuffle(array)
		: shuffle(array).slice(0, amount);
}

// #endregion

// #region Exports

export {
	getRandom,
	getRandomFloatingNumber as getRandomFloat,
	getRandomInteger,
} from './internal/random';

// #endregion
