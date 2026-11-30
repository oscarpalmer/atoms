import type {ArrayOrPlainObject, Constructor, TypedArray} from '../../models/misc.model';
import {
	EQUAL_ARRAY_PEEK_PERCENTAGE,
	EQUAL_ARRAY_THRESHOLD,
	EQUAL_ERROR_PROPERTIES,
	EQUAL_EXPRESSION_PROPERTIES,
	EQUAL_MINIMUM_LENGTH_FOR_SET,
	EQUAL_SYMBOL,
	type Equalizer,
	type EqualizerOptions,
	type EqualOptions,
	type InternalEqualizer,
} from '../../models/value/value.equal.model';
import type {CompareHandler} from '../../models/value/value.handler.model';
import {
	isInstanceOfConstructor,
	isNonPlainObject,
	isPlainObject,
	isPrimitive,
	isTypedArray,
} from '../is';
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

function createEqualOptions(input?: boolean | EqualOptions): EqualizerOptions {
	const options: EqualizerOptions = {
		ignoreCase: false,
		ignoreExpressions: {
			enabled: false,
			values: [],
		},
		ignoreKeys: {
			enabled: false,
			values: new Set(),
		},
		relaxedNullish: false,
	};

	if (typeof input === 'boolean') {
		options.ignoreCase = input;

		return options;
	}

	if (isNonPlainObject(input)) {
		return options;
	}

	options.ignoreCase = typeof input.ignoreCase === 'boolean' ? input.ignoreCase : false;

	options.ignoreExpressions.values = (
		Array.isArray(input.ignoreKeys) ? input.ignoreKeys : [input.ignoreKeys]
	).filter(key => isInstanceOfConstructor(RegExp, key));

	options.ignoreKeys.values = new Set(
		(Array.isArray(input.ignoreKeys) ? input.ignoreKeys : [input.ignoreKeys]).filter(
			key => typeof key === 'string',
		),
	);

	options.ignoreExpressions.enabled = options.ignoreExpressions.values.length > 0;

	options.ignoreKeys.enabled = options.ignoreKeys.values.size > 0;

	options.relaxedNullish = input.relaxedNullish === true;

	return options;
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

function equalArray(first: unknown[], second: unknown[], options: EqualizerOptions): boolean {
	const {length} = first;

	if (length !== second.length) {
		return false;
	}

	let offset = 0;

	if (length >= EQUAL_ARRAY_THRESHOLD) {
		offset = round(length / EQUAL_ARRAY_PEEK_PERCENTAGE);
		offset = Math.min(offset, EQUAL_ARRAY_THRESHOLD);

		for (let index = 0; index < offset; index += 1) {
			if (
				!(
					equalValue(first[index], second[index], options) &&
					equalValue(first[length - index - 1], second[length - index - 1], options)
				)
			) {
				return false;
			}
		}
	}

	const end = length - offset;

	for (let index = offset; index < end; index += 1) {
		if (!equalValue(first[index], second[index], options)) {
			return false;
		}
	}

	return true;
}

function equalArrayBuffer(
	first: ArrayBuffer,
	second: ArrayBuffer,
	options: EqualizerOptions,
): boolean {
	return first.byteLength === second.byteLength
		? equalArray(new Uint8Array(first) as never, new Uint8Array(second) as never, options)
		: false;
}

function equalDataView(first: DataView, second: DataView, options: EqualizerOptions): boolean {
	return first.byteOffset === second.byteOffset
		? equalArrayBuffer(first.buffer as ArrayBuffer, second.buffer as ArrayBuffer, options)
		: false;
}

function equalMap(
	first: Map<unknown, unknown>,
	second: Map<unknown, unknown>,
	options: EqualizerOptions,
): boolean {
	const {size} = first;

	if (size !== second.size) {
		return false;
	}

	const firstKeys = [...first.keys()];

	for (let index = 0; index < size; index += 1) {
		const key = firstKeys[index];

		if (!second.has(key) || !equalValue(first.get(key), second.get(key), options)) {
			return false;
		}
	}

	return true;
}

function equalPlainObject(
	first: ArrayOrPlainObject,
	second: ArrayOrPlainObject,
	options: EqualizerOptions,
): boolean {
	let firstKeys = [...Object.keys(first), ...Object.getOwnPropertySymbols(first)];
	let secondKeys = [...Object.keys(second), ...Object.getOwnPropertySymbols(second)];

	if (options.ignoreKeys.enabled || options.ignoreExpressions.enabled) {
		firstKeys = firstKeys.filter(key => filterKey(key, options));
		secondKeys = secondKeys.filter(key => filterKey(key, options));
	}

	const useSet = secondKeys.length >= EQUAL_MINIMUM_LENGTH_FOR_SET;
	const secondSet = useSet ? new Set(secondKeys) : undefined;

	const {length} = firstKeys;

	if (length !== secondKeys.length) {
		return false;
	}

	for (let index = 0; index < length; index += 1) {
		const key = firstKeys[index];

		if (
			!(secondSet?.has(key) ?? secondKeys.includes(key)) ||
			!equalValue(first[key as never], second[key as never], options)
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
): boolean {
	const {length} = properties;

	for (let index = 0; index < length; index += 1) {
		const property = properties[index];

		if (
			!equalValue(
				(first as keyof typeof first)[property],
				(second as keyof typeof second)[property],
				options,
			)
		) {
			return false;
		}
	}

	return true;
}

function equalSet(first: Set<unknown>, second: Set<unknown>, options: EqualizerOptions): boolean {
	const {size} = first;

	if (size !== second.size) {
		return false;
	}

	const firstValues = [...first];
	const secondValues = [...second];

	for (let index = 0; index < size; index += 1) {
		const firstValue = firstValues[index];

		if (
			isPrimitive(firstValue)
				? !second.has(firstValue)
				: !secondValues.some(secondValue => equalValue(firstValue, secondValue, options))
		) {
			return false;
		}
	}

	return true;
}

function equalTypedArray(first: TypedArray, second: TypedArray): boolean {
	if (first.constructor !== second.constructor) {
		return false;
	}

	if (first.byteLength !== second.byteLength) {
		return false;
	}

	const {length} = first;

	for (let index = 0; index < length; index += 1) {
		if (first[index] !== second[index]) {
			return false;
		}
	}

	return true;
}

function equalValue(first: unknown, second: unknown, options: EqualizerOptions): boolean {
	if (options.relaxedNullish && first == null && second == null) {
		return true;
	}

	switch (true) {
		case Object.is(first, second):
			return true;

		case first == null || second == null:
			return first === second;

		case typeof first !== typeof second:
			return false;

		case typeof first === 'string' && options.ignoreCase === true:
			return Object.is(first.toLocaleLowerCase(), (second as string).toLocaleLowerCase());

		case typeof first !== 'function' && typeof first !== 'object':
			return false;

		case Array.isArray(first) && Array.isArray(second):
			return equalArray(first, second, options);

		case isPlainObject(first) && isPlainObject(second):
			return equalPlainObject(first, second, options);

		case isInstanceOfConstructor(ArrayBuffer, first) &&
			isInstanceOfConstructor(ArrayBuffer, second):
			return equalArrayBuffer(first, second, options);

		case isInstanceOfConstructor(Date, first) && isInstanceOfConstructor(Date, second):
			return Object.is(first.getTime(), (second as Date).getTime());

		case isInstanceOfConstructor(DataView, first) && isInstanceOfConstructor(DataView, second):
			return equalDataView(first, second, options);

		case isInstanceOfConstructor(Error, first) && isInstanceOfConstructor(Error, second):
			return equalProperties(first, second, EQUAL_ERROR_PROPERTIES, options);

		case isInstanceOfConstructor(Map, first) && isInstanceOfConstructor(Map, second):
			return equalMap(first, second, options);

		case isInstanceOfConstructor(RegExp, first) && isInstanceOfConstructor(RegExp, second):
			return equalProperties(first, second, EQUAL_EXPRESSION_PROPERTIES, options);

		case isInstanceOfConstructor(Set, first) && isInstanceOfConstructor(Set, second):
			return equalSet(first, second, options);

		case isTypedArray(first) && isTypedArray(second):
			return equalTypedArray(first, second);

		default:
			return equalHandler.handle(first, second, options);
	}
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

// #endregion

// #region Variables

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
