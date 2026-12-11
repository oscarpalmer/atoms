import type {Constructor, PlainObject, TypedArray} from '../../models/misc.model';
import {
	EQUAL_ARRAY_PEEK_PERCENTAGE,
	EQUAL_ARRAY_THRESHOLD,
	EQUAL_DEFAULT_OPTIONS,
	EQUAL_ERROR_PROPERTIES,
	EQUAL_EXPRESSION_PROPERTIES,
	EQUAL_IGNORE_CASE_OPTIONS,
	EQUAL_NESTED_ARRAY,
	EQUAL_NESTED_ERROR,
	EQUAL_NESTED_MAP,
	EQUAL_NESTED_OBJECT,
	EQUAL_NESTED_SET,
	EQUAL_SYMBOL,
	type EqualNestedType,
	type Equalizer,
	type EqualizerOptions,
	type EqualOptions,
	type EqualParameters,
	type InternalEqualizer,
} from '../../models/value/value.equal.model';
import type {CompareHandler} from '../../models/value/value.handler.model';
import {isNonPlainObject, isPlainObject, isPrimitive, isTypedArray} from '../is';
import {round} from '../math/misc';
import {createCompareHandler} from './handlers';

// #region Instances

function Equalizer(this: InternalEqualizer, options: EqualizerOptions): void {
	this[EQUAL_SYMBOL] = options;
}

Equalizer.prototype.compare = compare;
Equalizer.prototype.deregister = deregisterEqualizer;
Equalizer.prototype.register = registerEqualizer;

// #endregion

// #region Functions

function compare(this: InternalEqualizer, first: unknown, second: unknown): boolean {
	return equalValue(first, second, this[EQUAL_SYMBOL]);
}

function countKeys(keys: string[], options: EqualizerOptions): number {
	const {length} = keys;

	let count = 0;

	for (let index = 0; index < length; index += 1) {
		if (filterKey(keys[index], options)) {
			count += 1;
		}
	}

	return count;
}

function createEqualOptions(input?: boolean | EqualOptions): EqualizerOptions {
	if (typeof input === 'boolean') {
		return input ? EQUAL_IGNORE_CASE_OPTIONS : EQUAL_DEFAULT_OPTIONS;
	}

	if (isNonPlainObject(input)) {
		return EQUAL_DEFAULT_OPTIONS;
	}

	const keys = Array.isArray(input.ignoreKeys) ? input.ignoreKeys : [input.ignoreKeys];

	const expressions = keys.filter(key => key instanceof RegExp);
	const names = new Set(keys.filter(key => typeof key === 'string'));

	return {
		ignoreCase: input.ignoreCase === true,
		ignoreExpressions: {
			enabled: expressions.length > 0,
			values: expressions,
		},
		ignoreKeys: {
			enabled: names.size > 0,
			values: names,
		},
		relaxedNullish: input.relaxedNullish === true,
	};
}

/**
 * Deregister a equality comparison handler for a specific class
 *
 * _Available as `deregisterEqualizer` and `equal.deregister`_
 *
 * @param constructor Class constructor
 */
export function deregisterEqualizer<Instance>(constructor: Constructor<Instance>): void {
	equalHandler.base.deregister(constructor);
}

function filterKey(key: string | symbol, options: EqualizerOptions): boolean {
	if (typeof key !== 'string') {
		return true;
	}

	if (
		options.ignoreExpressions.enabled &&
		options.ignoreExpressions.values.some(expression => expression.test(key))
	) {
		return false;
	}

	if (options.ignoreKeys.enabled && options.ignoreKeys.values.has(key)) {
		return false;
	}

	return true;
}

/**
 * Are two strings equal?
 *
 * @param first First string
 * @param second Second string
 * @param ignoreCase If `true`, comparison will be case-insensitive
 * @returns `true` if the strings are equal, otherwise `false`
 *
 * @example
 * ```typescript
 * equal('Hello', 'hello');       // => false
 * equal('Hello', 'hello', true); // => false
 * ```
 */
export function equal(first: string, second: string, ignoreCase?: boolean): boolean;

/**
 * Are two values equal?
 *
 * @param first First value
 * @param second Second value
 * @param options Comparison options
 * @returns `true` if the values are equal, otherwise `false`
 */
export function equal(first: unknown, second: unknown, options?: EqualOptions): boolean;

export function equal(first: unknown, second: unknown, options?: boolean | EqualOptions): boolean {
	return equalValue(first, second, createEqualOptions(options));
}

function equalArray(first: unknown[], second: unknown[], parameters: EqualParameters): boolean {
	const {length} = first;

	if (length !== second.length) {
		return false;
	}

	const {options} = parameters;

	let offset = 0;

	if (length >= EQUAL_ARRAY_THRESHOLD) {
		offset = round(length / EQUAL_ARRAY_PEEK_PERCENTAGE);
		offset = Math.min(offset, EQUAL_ARRAY_THRESHOLD);

		for (let index = 0; index < offset; index += 1) {
			if (!(
				equalValue(first[index], second[index], options, parameters) &&
				equalValue(first[length - index - 1], second[length - index - 1], options, parameters)
			)) {
				return false;
			}
		}
	}

	const end = length - offset;

	for (let index = offset; index < end; index += 1) {
		if (!equalValue(first[index], second[index], options, parameters)) {
			return false;
		}
	}

	return true;
}

function equalArrayBuffer(
	first: ArrayBuffer | SharedArrayBuffer,
	second: ArrayBuffer | SharedArrayBuffer,
): boolean {
	return equalBytes(new Uint8Array(first), new Uint8Array(second));
}

function equalBytes(first: Uint8Array, second: Uint8Array): boolean {
	const {length} = first;

	if (length !== second.length) {
		return false;
	}

	for (let index = 0; index < length; index += 1) {
		if (first[index] !== second[index]) {
			return false;
		}
	}

	return true;
}

function equalDataView(first: DataView, second: DataView): boolean {
	return equalBytes(
		new Uint8Array(first.buffer, first.byteOffset, first.byteLength),
		new Uint8Array(second.buffer, second.byteOffset, second.byteLength),
	);
}

function equalMap(
	first: Map<unknown, unknown>,
	second: Map<unknown, unknown>,
	parameters: EqualParameters,
): boolean {
	if (first.size !== second.size) {
		return false;
	}

	for (const [key, value] of first) {
		const other = second.get(key);

		if (
			(other === undefined && !second.has(key)) ||
			!equalValue(value, other, parameters.options, parameters)
		) {
			return false;
		}
	}

	return true;
}

function equalNested(
	first: object,
	second: object,
	type: EqualNestedType,
	options: EqualizerOptions,
	parameters?: EqualParameters,
): boolean {
	parameters ??= {
		firsts: [],
		options,
		seconds: [],
	};

	if (isComparing(first, second, parameters)) {
		return true;
	}

	// Only marked while in progress, so a failed comparison _(e.g., a set candidate)_ is never reused as a match
	parameters.firsts.push(first);
	parameters.seconds.push(second);

	let result: boolean;

	switch (type) {
		case EQUAL_NESTED_ARRAY:
			result = equalArray(first as unknown[], second as unknown[], parameters);
			break;

		case EQUAL_NESTED_ERROR:
			result = equalProperties(first, second, EQUAL_ERROR_PROPERTIES, options, parameters);
			break;

		case EQUAL_NESTED_MAP:
			result = equalMap(
				first as Map<unknown, unknown>,
				second as Map<unknown, unknown>,
				parameters,
			);
			break;

		case EQUAL_NESTED_OBJECT:
			result = equalPlainObject(first as PlainObject, second as PlainObject, parameters);
			break;

		default:
			result = equalSet(first as Set<unknown>, second as Set<unknown>, parameters);
			break;
	}

	parameters.firsts.pop();
	parameters.seconds.pop();

	return result;
}

function equalObject(
	first: object,
	second: object,
	options: EqualizerOptions,
	parameters?: EqualParameters,
): boolean {
	switch (true) {
		case Array.isArray(first):
			return (
				Array.isArray(second) && equalNested(first, second, EQUAL_NESTED_ARRAY, options, parameters)
			);

		case isPlainObject(first):
			return (
				isPlainObject(second) &&
				equalNested(first, second, EQUAL_NESTED_OBJECT, options, parameters)
			);

		case first instanceof Date:
			return second instanceof Date && Object.is(first.getTime(), second.getTime());

		case first instanceof Map:
			return (
				second instanceof Map && equalNested(first, second, EQUAL_NESTED_MAP, options, parameters)
			);

		case first instanceof Set:
			return (
				second instanceof Set && equalNested(first, second, EQUAL_NESTED_SET, options, parameters)
			);

		case first instanceof ArrayBuffer:
			return second instanceof ArrayBuffer && equalArrayBuffer(first, second);

		// Only defined in cross-origin isolated browser contexts, so it may not exist at all
		case HAS_SHARED_ARRAY_BUFFER && first instanceof SharedArrayBuffer:
			return second instanceof SharedArrayBuffer && equalArrayBuffer(first, second);

		case first instanceof DataView:
			return second instanceof DataView && equalDataView(first, second);

		case first instanceof Error:
			return (
				second instanceof Error &&
				equalNested(first, second, EQUAL_NESTED_ERROR, options, parameters)
			);

		case first instanceof RegExp:
			return (
				second instanceof RegExp &&
				equalProperties(first, second, EQUAL_EXPRESSION_PROPERTIES, options, parameters)
			);

		case isTypedArray(first):
			return isTypedArray(second) && equalTypedArray(first, second);

		default:
			return equalHandler.handle(first, second);
	}
}

function equalPlainObject(
	first: PlainObject,
	second: PlainObject,
	parameters: EqualParameters,
): boolean {
	const {options} = parameters;

	const firstSymbols = getEnumerableSymbols(first);
	const secondSymbols = getEnumerableSymbols(second);

	// Symbols are never ignored, so their counts must match
	if (firstSymbols.length !== secondSymbols.length) {
		return false;
	}

	const firstKeys = Object.keys(first);
	const secondKeys = Object.keys(second);

	const filter = options.ignoreKeys.enabled || options.ignoreExpressions.enabled;

	// Ignoring a key depends only on the key, so when the counts match and every key in `first`
	// is also in `second`, both objects have the same keys
	if (
		filter
			? countKeys(firstKeys, options) !== countKeys(secondKeys, options)
			: firstKeys.length !== secondKeys.length
	) {
		return false;
	}

	let {length} = firstKeys;

	for (let index = 0; index < length; index += 1) {
		const key = firstKeys[index];

		if (filter && !filterKey(key, options)) {
			continue;
		}

		// The same key at the same position proves that `second` has it _(the common case for objects
		// with the same shape)_, so the slower check is only needed when the key orders differ
		if (
			(secondKeys[index] !== key && !Object.prototype.propertyIsEnumerable.call(second, key)) ||
			!equalValue(first[key], second[key], options, parameters)
		) {
			return false;
		}
	}

	length = firstSymbols.length;

	for (let index = 0; index < length; index += 1) {
		const symbol = firstSymbols[index];

		if (
			(secondSymbols[index] !== symbol &&
				!Object.prototype.propertyIsEnumerable.call(second, symbol)) ||
			!equalValue(first[symbol as never], second[symbol as never], options, parameters)
		) {
			return false;
		}
	}

	return true;
}

function equalProperties(
	first: object,
	second: object,
	properties: string[],
	options: EqualizerOptions,
	parameters?: EqualParameters,
): boolean {
	const {length} = properties;

	for (let index = 0; index < length; index += 1) {
		const property = properties[index];

		if (
			!equalValue(
				(first as keyof typeof first)[property],
				(second as keyof typeof second)[property],
				options,
				parameters,
			)
		) {
			return false;
		}
	}

	return true;
}

function equalSet(first: Set<unknown>, second: Set<unknown>, parameters: EqualParameters): boolean {
	if (first.size !== second.size) {
		return false;
	}

	const {options} = parameters;

	let pool: Set<unknown> | undefined;

	for (const value of first) {
		if (!isMatchedByEquality(value, options)) {
			if (!second.has(value)) {
				return false;
			}

			continue;
		}

		// Only needed when there is something to match by equality, so created lazily
		pool ??= getSetPool(second, options);

		if (!(pool.delete(value) || takeEqual(pool, value, parameters))) {
			return false;
		}
	}

	return true;
}

function equalTypedArray(first: TypedArray, second: TypedArray): boolean {
	if (!Object.is(first.constructor, second.constructor)) {
		return false;
	}

	if (!Object.is(first.byteLength, second.byteLength)) {
		return false;
	}

	const {length} = first;

	// Only float arrays can hold `NaN` and `-0`, which need `Object.is`; `===` is faster for the rest
	if (isFloatArray(first)) {
		for (let index = 0; index < length; index += 1) {
			if (!Object.is(first[index], second[index])) {
				return false;
			}
		}
	} else {
		for (let index = 0; index < length; index += 1) {
			if (first[index] !== second[index]) {
				return false;
			}
		}
	}

	return true;
}

function equalValue(
	first: unknown,
	second: unknown,
	options: EqualizerOptions,
	parameters?: EqualParameters,
): boolean {
	if (Object.is(first, second)) {
		return true;
	}

	if (first == null || second == null) {
		return options.relaxedNullish && first == null && second == null;
	}

	const type = typeof first;

	if (type !== typeof second) {
		return false;
	}

	switch (type) {
		case 'object':
			return equalObject(first as object, second as object, options, parameters);

		case 'string':
			return (
				options.ignoreCase &&
				Object.is((first as string).toLocaleLowerCase(), (second as string).toLocaleLowerCase())
			);

		// Includes functions, since handlers only apply to objects _(and different functions are never equal)_
		default:
			return false;
	}
}

/**
 * Get the enumerable symbol keys of an object _(like `Object.keys` does for string keys, and like `clone` copies them)_
 */
function getEnumerableSymbols(value: object): symbol[] {
	const symbols = Object.getOwnPropertySymbols(value);

	// Most objects have no symbol keys, so they skip filtering entirely
	return symbols.length === 0
		? symbols
		: symbols.filter(symbol => Object.prototype.propertyIsEnumerable.call(value, symbol));
}

function getSetPool(set: Set<unknown>, options: EqualizerOptions): Set<unknown> {
	const pool = new Set<unknown>();

	for (const value of set) {
		if (isMatchedByEquality(value, options)) {
			pool.add(value);
		}
	}

	return pool;
}

/**
 * Create an equalizer with predefined options
 *
 * _Available as `initializeEqualizer` and `equal.initialize`_
 *
 * @param options Comparison options
 * @returns _Equalizer_ instance
 */
export function initializeEqualizer(options?: EqualOptions): Equalizer {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Equalizer(createEqualOptions(options));
}

function isComparing(first: object, second: object, parameters: EqualParameters): boolean {
	const {firsts, seconds} = parameters;

	// Searched from the top, since a circular reference most likely points to a recent ancestor
	for (let index = firsts.length - 1; index >= 0; index -= 1) {
		if (firsts[index] === first && seconds[index] === second) {
			return true;
		}
	}

	return false;
}

function isFloatArray(value: TypedArray): boolean {
	return value instanceof Float64Array || value instanceof Float32Array;
}

/**
 * Must a value in a set be matched by equality, instead of by identity?
 *
 * Objects always must, and so must strings and nullish values when options make them equal to other values
 */
function isMatchedByEquality(value: unknown, options: EqualizerOptions): boolean {
	return (
		!isPrimitive(value) ||
		(options.ignoreCase && typeof value === 'string') ||
		(options.relaxedNullish && value == null)
	);
}

/**
 * Register a equality comparison function for a specific class
 *
 * _Available as `registerEqualizer` and `equal.register`_
 *
 * @param constructor Class constructor
 * @param handler Comparison function
 */
export function registerEqualizer<Instance>(
	constructor: Constructor<Instance>,
	handler: (first: Instance, second: Instance) => boolean,
): void {
	equalHandler.base.register(constructor, handler);
}

function takeEqual(pool: Set<unknown>, value: unknown, parameters: EqualParameters): boolean {
	for (const candidate of pool) {
		if (equalValue(value, candidate, parameters.options, parameters)) {
			pool.delete(candidate);

			return true;
		}
	}

	return false;
}

// #endregion

// #region Variables

const HAS_SHARED_ARRAY_BUFFER = typeof SharedArrayBuffer === 'function';

const equalHandler: CompareHandler<boolean> = createCompareHandler<boolean>(equal, {
	callback: Object.is,
});

// #endregion

// #region Namespace

export declare namespace equal {
	export var deregister: typeof deregisterEqualizer;
	export var handler: CompareHandler<boolean>;
	export var initialize: typeof initializeEqualizer;
	export var register: typeof registerEqualizer;
}

// #endregion

// #region Initialization

equal.deregister = deregisterEqualizer;
equal.handler = equalHandler;
equal.initialize = initializeEqualizer;
equal.register = registerEqualizer;

// #endregion

// #region Exports

export type {Equalizer, EqualOptions};

// #endregion
