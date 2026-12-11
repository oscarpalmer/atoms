import {isPlainObject} from '../internal/is';
import {floor} from '../internal/math/misc';
import {lowerCase} from '../internal/string/case';
import {getString} from '../internal/string/misc';
import type {PlainObject} from '../models/misc.model';
import {
	FUZZY_BOUNDARY_BONUS,
	FUZZY_BOUNDARY_SEPARATOR,
	FUZZY_DISTANCE_DIVISOR,
	FUZZY_LENGTH_DIVISOR,
	FUZZY_MESSAGE_ARRAY,
	FUZZY_MESSAGE_HANDLER,
	FUZZY_PROXIMITY_THRESHOLD,
	FUZZY_SYMBOL,
	type Fuzzy,
	type FuzzyConfiguration,
	type FuzzyHandleSpecialsParameters,
	type FuzzyItem,
	type FuzzyOptions,
	type FuzzyRanked,
	type FuzzyResult,
	type FuzzyResultParameters,
	type FuzzyState,
	type FuzzyString,
	type InternalFuzzy,
} from '../models/string/string.fuzzy.model';

// #region Instances

function Fuzzy(this: InternalFuzzy, state: FuzzyState<unknown>): void {
	this[FUZZY_SYMBOL] = state;
}

Fuzzy.prototype.search = search;

Object.defineProperties(Fuzzy.prototype, {
	items: {
		enumerable: true,
		get: getItems,
		set: setItems,
	},
	strings: {
		enumerable: true,
		get: getStrings,
	},
});

// #endregion

// #region Functions

function compareItem<Item>(
	sorter: (first: string, second: string) => number,
): (first: FuzzyItem<Item>, second: FuzzyItem<Item>) => number {
	return (first: FuzzyItem<Item>, second: FuzzyItem<Item>) =>
		sorter(first.string.original, second.string.original);
}

function compareRanked<Item>(
	sorter: (first: string, second: string) => number,
): (first: FuzzyRanked<Item>, second: FuzzyRanked<Item>) => number {
	return (first: FuzzyRanked<Item>, second: FuzzyRanked<Item>) =>
		first.rank - second.rank ||
		first.position - second.position ||
		sorter(first.string.original, second.string.original);
}

function createItems<Item>(state: FuzzyState<Item>, items: Item[]): void {
	state.items.original = items.map(item => ({
		data: item,
		string: createString(state.handler(item)),
	}));

	state.items.sorted = undefined;
}

function createOptions<Item>(input: unknown, state?: FuzzyState<Item>): Required<FuzzyOptions> {
	const options: FuzzyOptions = {};

	const original = isPlainObject(input) ? input : {};

	const limit = typeof input === 'number' ? input : original.limit;

	if (typeof limit === 'number' && !Number.isNaN(limit) && limit >= 1) {
		options.limit = floor(limit);
	} else {
		options.limit = state?.limit ?? Number.POSITIVE_INFINITY;
	}

	options.tolerance = getTolerance(original.tolerance, state);

	return options as Required<FuzzyOptions>;
}

function createRanked<Item>(
	item: FuzzyItem<Item>,
	needle: string,
	position: number,
): FuzzyRanked<Item> {
	let boundary = position;

	// Prefer the first occurrence that starts a word, e.g. `map` in `bitmap-map`
	while (boundary > -1 && !isBoundary(item.string, boundary)) {
		boundary = item.string.lowercase.indexOf(needle, boundary + 1);
	}

	if (boundary === -1) {
		return {
			...item,
			position,
			rank: 2,
		};
	}

	return {
		...item,
		position: boundary,
		rank: boundary === 0 ? 0 : 1,
	};
}

function createState<Item>(items: Item[], input: unknown): FuzzyState<Item> {
	const handler = getHandler(input);
	const options = createOptions(input);
	const sorter = getComparator(input);

	const state = {
		compare: {
			item: compareItem(sorter),
			ranked: compareRanked(sorter),
		},
		handler,
		items: {
			original: [],
		},
		limit: options.limit,
		tolerance: options.tolerance,
	} satisfies FuzzyState<Item>;

	createItems(state, items);

	return state;
}

function createString(original: string): FuzzyString {
	const lowercase = lowerCase(original);

	return {
		lowercase,
		original,
		boundaries: undefined,
		length: lowercase.length,
	};
}

/**
 * Create a fuzzy searcher for an array of items
 *
 * @param items Items to search through
 * @param key Key to use to stringify items
 * @returns Fuzzy searcher
 */
export function fuzzy<Item extends PlainObject, ItemKey extends keyof Item>(
	items: Item[],
	key?: ItemKey,
): Fuzzy<Item>;

/**
 * Create a fuzzy searcher for an array of items
 *
 * @param items Items to search through
 * @param handler Handler to stringify items
 * @returns Fuzzy searcher
 */
export function fuzzy<Item>(items: Item[], handler?: (item: Item) => string): Fuzzy<Item>;

/**
 * Create a fuzzy searcher for an array of items
 *
 * @param items Items to search through
 * @param configuration Fuzzy configuration
 * @returns Fuzzy searcher
 */
export function fuzzy<Item>(items: Item[], configuration?: FuzzyConfiguration<Item>): Fuzzy<Item>;

export function fuzzy(items: unknown[], configuration?: unknown): Fuzzy<unknown> {
	if (!Array.isArray(items)) {
		throw new TypeError(FUZZY_MESSAGE_ARRAY);
	}

	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Fuzzy(createState(items, configuration));
}

/**
 * Does the needle match the haystack in a fuzzy way?
 *
 * _Available as `fuzzyMatch` and `fuzzy.match`_
 *
 * @param haystack Haystack to search through
 * @param needle Needle to search for
 * @returns `true` if the needle matches the haystack in a fuzzy way, otherwise `false`
 */
export function fuzzyMatch(haystack: string, needle: string): boolean {
	if (typeof haystack !== 'string' || typeof needle !== 'string') {
		return false;
	}

	const trimmed = needle.trim();

	const lowercaseHaystack = lowerCase(haystack);
	const lowercaseNeedle = lowerCase(trimmed);

	if (lowercaseHaystack.includes(lowercaseNeedle)) {
		return true;
	}

	const haystackString: FuzzyString = {
		boundaries: undefined,
		original: haystack,
		length: lowercaseHaystack.length,
		lowercase: lowercaseHaystack,
	};

	const needleString: FuzzyString = {
		boundaries: undefined,
		original: trimmed,
		length: lowercaseNeedle.length,
		lowercase: lowercaseNeedle,
	};

	const score = getScore(haystackString, needleString);

	if (score > -1) {
		return true;
	}

	return (
		getDistance(
			haystackString,
			needleString,
			floor(needleString.length / FUZZY_DISTANCE_DIVISOR),
			getRows(needleString.length),
		) > -1
	);
}

function getBoundaries(string: FuzzyString): Uint8Array {
	const {lowercase, original} = string;
	const {length} = lowercase;

	const boundaries = new Uint8Array(length);

	// Lowercasing can change the length of some strings (e.g. `İ`), which misaligns indices
	const aligned = original.length === length;

	for (let index = 0; index < length; index += 1) {
		const boundary =
			index === 0 ||
			FUZZY_BOUNDARY_SEPARATOR.test(lowercase[index - 1]) ||
			// Uppercase character after a non-uppercase character, e.g. the `B` in `fooBar`
			(aligned &&
				original[index] !== lowercase[index] &&
				original[index - 1] === lowercase[index - 1]);

		boundaries[index] = boundary ? 1 : 0;
	}

	return boundaries;
}

function getComparator(input: unknown): (first: string, second: string) => number {
	if (isPlainObject(input) && typeof input.compare === 'function') {
		return input.compare as (first: string, second: string) => number;
	}

	defaultSorter ??= Intl.Collator().compare;

	return defaultSorter;
}

function getDistance(
	haystack: FuzzyString,
	needle: FuzzyString,
	maximum: number,
	rows: number[][],
): number {
	// Too short to match, even when every allowed edit is spent on missing characters
	if (maximum === 0 || haystack.length < needle.length - maximum) {
		return -1;
	}

	// Each row holds the distances for the first `x` needle characters _(index `0` being an empty needle)_, for a stretch of haystack ending at the current, previous, or second-to-previous haystack character
	let [currentRow, previousRow, transpositionRow] = rows;

	// Matching the first `x` needle characters against nothing costs `x` edits
	for (let needleIndex = 0; needleIndex <= needle.length; needleIndex += 1) {
		previousRow[needleIndex] = needleIndex;
	}

	let best = maximum + 1;

	// Character codes, since indexing strings may allocate a new string for each character
	for (let haystackIndex = 0; haystackIndex < haystack.length; haystackIndex += 1) {
		const haystackCharacter = haystack.lowercase.charCodeAt(haystackIndex);

		// `NaN` for the first character, which never matches, so swaps need no extra guard
		const previousHaystackCharacter = haystack.lowercase.charCodeAt(haystackIndex - 1);

		// The needle may start anywhere in the haystack, so starting here is free
		currentRow[0] = 0;

		// 1-based, since index `0` _(the empty needle)_ is already set
		for (let needleIndex = 1; needleIndex <= needle.length; needleIndex += 1) {
			const needleCharacter = needle.lowercase.charCodeAt(needleIndex - 1);

			let distance = Math.min(
				// Match _(free)_ or substitute _(+1)_
				previousRow[needleIndex - 1] + (haystackCharacter === needleCharacter ? 0 : 1),
				// Skip an extra haystack character
				previousRow[needleIndex] + 1,
				// Skip a missing needle character
				currentRow[needleIndex - 1] + 1,
			);

			// Swapped pair, e.g. `el` in `appel` vs. `le` in `apple`
			if (
				needleIndex > 1 &&
				haystackCharacter === needle.lowercase.charCodeAt(needleIndex - 2) &&
				previousHaystackCharacter === needleCharacter
			) {
				distance = Math.min(distance, transpositionRow[needleIndex - 2] + 1);
			}

			currentRow[needleIndex] = distance;
		}

		// The needle may end anywhere in the haystack, so keep the best distance for the full needle
		if (currentRow[needle.length] < best) {
			best = currentRow[needle.length];

			// Exact matches are caught by `indexOf`/`includes` before this, so `1` is the best possible
			if (best <= 1) {
				break;
			}
		}

		// Recycle the oldest row as the next current row, instead of allocating a new one
		const recycled = transpositionRow;

		transpositionRow = previousRow;
		previousRow = currentRow;
		currentRow = recycled;
	}

	return best <= maximum ? best : -1;
}

function getHandler<Item>(input: unknown): (item: Item) => string {
	if (input == null || input === getString) {
		return getString;
	}

	switch (typeof input) {
		case 'function':
			return (item: Item) => getString(input(item));

		case 'number':
		case 'string':
		case 'symbol':
			return (item: Item) => getString((item as PlainObject)?.[input]);

		default: {
			if (isPlainObject(input)) {
				return getHandler(
					(input as FuzzyConfiguration<PlainObject>).key ??
						(input as FuzzyConfiguration<Item>).handler,
				);
			}

			throw new TypeError(FUZZY_MESSAGE_HANDLER);
		}
	}
}

function getItems(this: InternalFuzzy): unknown[] {
	return this[FUZZY_SYMBOL].items.original.map(item => item.data);
}

function getMatchEnd(haystack: string, needle: string, cursor: number): number {
	const haystackLength = haystack.length;
	const needleLength = needle.length;

	let needleIndex = 0;

	for (let index = cursor; index < haystackLength; index += 1) {
		if (haystack[index] === needle[needleIndex]) {
			needleIndex += 1;

			if (needleIndex === needleLength) {
				return index;
			}
		}
	}

	return -1;
}

function getResult<Item>(parameters: FuzzyResultParameters<Item>): FuzzyResult<Item> {
	const {distanced, exact, included, scored, options, state} = parameters;

	const result: FuzzyResult<Item> = {
		all: [],
		exact: [],
		included: [],
		similar: [],
	};

	handleSimple(result.all, result.exact, exact, options.limit, state.compare.item);

	if (result.all.length >= options.limit) {
		return result;
	}

	handleSimple(
		result.all,
		result.included,
		included,
		options.limit - result.all.length,
		state.compare.ranked,
	);

	if (result.all.length >= options.limit) {
		return result;
	}

	let keys = Object.keys(scored);
	let length = keys.length;

	if (length > 0) {
		handleSpecial({
			length,
			result,
			bucket: scored,
			original: parameters,
			tolerance: options.tolerance,
			values: keys.map(Number).sort((first, second) => second - first),
		});
	}

	keys = Object.keys(distanced);
	length = keys.length;

	if (length > 0 && result.all.length < options.limit) {
		handleSpecial({
			length,
			result,
			bucket: distanced,
			original: parameters,
			tolerance: Number.POSITIVE_INFINITY,
			values: keys.map(Number).sort((first, second) => first - second),
		});
	}

	return result;
}

function getRows(length: number): number[][] {
	// One extra slot for the empty needle at index `0`
	const size = length + 1;

	return [
		Array.from({length: size}, () => 0),
		Array.from({length: size}, () => 0),
		Array.from({length: size}, () => 0),
	];
}

function getScore(haystack: FuzzyString, needle: FuzzyString): number {
	if (needle.length > haystack.length) {
		return -1;
	}

	let best = -1;
	let cursor = 0;

	// Check each possible window of matches, keeping the best score
	while (cursor < haystack.length) {
		const end = getMatchEnd(haystack.lowercase, needle.lowercase, cursor);

		if (end === -1) {
			break;
		}

		// Walk back from the end to find the tightest start for this window
		let index = end;
		let needleIndex = needle.length - 1;
		let next = -1;
		let score = 0;
		let start = end;

		// Safe, since all needle characters are known to exist between the cursor and the end
		while (needleIndex >= 0) {
			if (haystack.lowercase[index] === needle.lowercase[needleIndex]) {
				// +1 for each matched character
				score += 1;

				// Proximity bonus: decays as gap between consecutive matches widens
				if (next !== -1) {
					score += Math.max(0, FUZZY_PROXIMITY_THRESHOLD - (next - index - 1));
				}

				// Bonus for matching at the start of a word
				if (isBoundary(haystack, index)) {
					score += FUZZY_BOUNDARY_BONUS;
				}

				next = index;
				start = index;

				needleIndex -= 1;
			}

			index -= 1;
		}

		// Bonus for matching at the start of the string
		if (start === 0) {
			score += 1;
		}

		if (score > best) {
			best = score;
		}

		// Move past this window's start to look for a tighter one
		cursor = start + 1;
	}

	if (best === -1) {
		return -1;
	}

	// Penalty for longer strings to favor tighter matches
	return Math.max(0, best - Math.floor(haystack.length / FUZZY_LENGTH_DIVISOR));
}

function getStrings(this: InternalFuzzy): string[] {
	return this[FUZZY_SYMBOL].items.original.map(item => item.string.original);
}

function getTolerance<Item>(input: unknown, state?: FuzzyState<Item>): number {
	if (typeof input === 'number' && !Number.isNaN(input)) {
		return input < 0 ? 0 : floor(input);
	}

	return state?.tolerance ?? FUZZY_PROXIMITY_THRESHOLD;
}

function handleSimple<Data, Item extends FuzzyItem<Data> | FuzzyRanked<Data>>(
	all: Data[],
	specific: Data[],
	from: Item[],
	length: number,
	comparator: (first: Item, second: Item) => number,
): void {
	from.sort(comparator);

	for (let index = 0; index < length; index += 1) {
		const item = from[index];

		if (item == null) {
			break;
		}

		const {data} = item;

		all.push(data);
		specific.push(data);
	}
}

function handleSpecial<Item>(parameters: FuzzyHandleSpecialsParameters<Item>): void {
	const {bucket, length, original, result, tolerance, values} = parameters;
	const {options, state} = original;

	const first = values[0];

	outer: for (let index = 0; index < length; index += 1) {
		const value = values[index];

		if (first - value > tolerance) {
			break;
		}

		const keyed = bucket[value];
		const keyedLength = keyed.length;

		keyed.sort(state.compare.item);

		for (let keyedIndex = 0; keyedIndex < keyedLength; keyedIndex += 1) {
			const {data} = keyed[keyedIndex];

			result.all.push(data);
			result.similar.push(data);

			if (result.all.length >= options.limit) {
				break outer;
			}
		}
	}
}

function isBoundary(string: FuzzyString, index: number): boolean {
	string.boundaries ??= getBoundaries(string);

	return string.boundaries[index] === 1;
}

/**
 * Is the value a fuzzy searcher?
 *
 * _Available as `isFuzzy` and `fuzzy.is`_
 *
 * @param value Value to check
 * @returns `true` if the value is a fuzzy searcher, otherwise `false`
 */
export function isFuzzy<Item = unknown>(value: unknown): value is Fuzzy<Item> {
	return typeof value === 'object' && value !== null && FUZZY_SYMBOL in value;
}

function search<Item>(
	this: InternalFuzzy<Item>,
	input: string,
	option?: number | FuzzyOptions,
): FuzzyResult<Item> {
	const state = this[FUZZY_SYMBOL];

	const options = option == null ? state : createOptions(option, state);

	const value = typeof input === 'string' ? input.trim() : '';

	const lowercaseValue = lowerCase(value);

	if (value.length === 0) {
		state.items.sorted ??= state.items.original.slice().sort(state.compare.item);

		const exact = state.items.sorted.slice(0, options.limit).map(item => item.data);

		return {
			exact,
			all: exact.slice(),
			included: [],
			similar: [],
		};
	}

	const needle: FuzzyString = {
		boundaries: undefined,
		length: lowercaseValue.length,
		lowercase: lowercaseValue,
		original: value,
	};

	const parameters: FuzzyResultParameters<Item> = {
		options,
		state,
		distanced: {},
		exact: [],
		included: [],
		scored: {},
	};

	const {length} = state.items.original;

	let maximumDistance: number;
	let distanceRows: number[][];

	for (let index = 0; index < length; index += 1) {
		const item = state.items.original[index];
		const haystack = item.string;

		if (haystack.lowercase === lowercaseValue) {
			parameters.exact.push(item);

			continue;
		}

		const position = haystack.lowercase.indexOf(lowercaseValue);

		if (position > -1) {
			parameters.included.push(createRanked(item, lowercaseValue, position));

			continue;
		}

		const score = getScore(haystack, needle);

		if (score > -1) {
			parameters.scored[score] ??= [];

			parameters.scored[score].push(item);

			continue;
		}

		maximumDistance ??= floor(needle.length / FUZZY_DISTANCE_DIVISOR);
		distanceRows ??= getRows(needle.length);

		const distance = getDistance(haystack, needle, maximumDistance, distanceRows);

		if (distance > -1) {
			parameters.distanced[distance] ??= [];

			parameters.distanced[distance].push(item);
		}
	}

	return getResult(parameters);
}

function setItems(this: InternalFuzzy, value: unknown): void {
	if (!Array.isArray(value)) {
		throw new TypeError(FUZZY_MESSAGE_ARRAY);
	}

	createItems(this[FUZZY_SYMBOL], value);
}

// #endregion

// #region Variables

let defaultSorter: (first: string, second: string) => number;

// #endregion

// #region Namespace

export declare namespace fuzzy {
	export var is: typeof isFuzzy;
	export var match: typeof fuzzyMatch;
}

// #endregion

// #region Initialization

fuzzy.is = isFuzzy;
fuzzy.match = fuzzyMatch;

// #endregion

// #region Exports

export type {Fuzzy, FuzzyOptions, FuzzyResult};

// #endregion
