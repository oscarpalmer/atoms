import type {
	ArrayOrPlainObject,
	Constructor,
	PlainObject,
	TypedArray,
} from '../../models/misc.model';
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
	type EqualParameters,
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
	return equalValue(first, second, {
		options: this[EQUAL_SYMBOL],
	});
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
	return equalValue(first, second, {
		options: createEqualOptions(options),
	});
}

function equalArray(first: unknown[], second: unknown[], parameters: EqualParameters): boolean {
	const {length} = first;

	if (length !== second.length) {
		return false;
	}

	let offset = 0;

	if (length >= EQUAL_ARRAY_THRESHOLD) {
		offset = round(length / EQUAL_ARRAY_PEEK_PERCENTAGE);
		offset = Math.min(offset, EQUAL_ARRAY_THRESHOLD);

		for (let index = 0; index < offset; index += 1) {
			if (!(
				equalValue(first[index], second[index], parameters) &&
				equalValue(first[length - index - 1], second[length - index - 1], parameters)
			)) {
				return false;
			}
		}
	}

	const end = length - offset;

	for (let index = offset; index < end; index += 1) {
		if (!equalValue(first[index], second[index], parameters)) {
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
	const {size} = first;

	if (size !== second.size) {
		return false;
	}

	const firstKeys = [...first.keys()];

	for (let index = 0; index < size; index += 1) {
		const key = firstKeys[index];

		if (!second.has(key) || !equalValue(first.get(key), second.get(key), parameters)) {
			return false;
		}
	}

	return true;
}

function equalObject(first: object, second: object, parameters: EqualParameters): boolean {
	switch (true) {
		case Array.isArray(first) && Array.isArray(second):
			return equalArray(first, second, parameters);

		case isPlainObject(first) && isPlainObject(second):
			return equalPlainObject(first, second, parameters);

		case isInstanceOfConstructor(ArrayBuffer, first) &&
			isInstanceOfConstructor(ArrayBuffer, second):
		// Only defined in cross-origin isolated browser contexts, so it may not exist at all
		case typeof SharedArrayBuffer === 'function' &&
			isInstanceOfConstructor(SharedArrayBuffer, first) &&
			isInstanceOfConstructor(SharedArrayBuffer, second):
			return equalArrayBuffer(first, second);

		case isInstanceOfConstructor(Date, first) && isInstanceOfConstructor(Date, second):
			return Object.is(first.getTime(), (second as Date).getTime());

		case isInstanceOfConstructor(DataView, first) && isInstanceOfConstructor(DataView, second):
			return equalDataView(first, second);

		case isInstanceOfConstructor(Error, first) && isInstanceOfConstructor(Error, second):
			return equalProperties(first, second, EQUAL_ERROR_PROPERTIES, parameters);

		case isInstanceOfConstructor(Map, first) && isInstanceOfConstructor(Map, second):
			return equalMap(first, second, parameters);

		case isInstanceOfConstructor(RegExp, first) && isInstanceOfConstructor(RegExp, second):
			return equalProperties(first, second, EQUAL_EXPRESSION_PROPERTIES, parameters);

		case isInstanceOfConstructor(Set, first) && isInstanceOfConstructor(Set, second):
			return equalSet(first, second, parameters);

		case isTypedArray(first) && isTypedArray(second):
			return equalTypedArray(first, second);

		default:
			return equalHandler.handle(first, second, parameters);
	}
}

function equalPlainObject(
	first: ArrayOrPlainObject,
	second: ArrayOrPlainObject,
	parameters: EqualParameters,
): boolean {
	let firstKeys = [...Object.keys(first), ...Object.getOwnPropertySymbols(first)];
	let secondKeys = [...Object.keys(second), ...Object.getOwnPropertySymbols(second)];

	if (parameters.options.ignoreKeys.enabled || parameters.options.ignoreExpressions.enabled) {
		firstKeys = firstKeys.filter(key => filterKey(key, parameters.options));
		secondKeys = secondKeys.filter(key => filterKey(key, parameters.options));
	}

	const useSet = secondKeys.length >= EQUAL_MINIMUM_LENGTH_FOR_SET;
	const secondSet = useSet ? new Set(secondKeys) : undefined;

	const {length} = firstKeys;

	if (length !== secondKeys.length) {
		return false;
	}

	const firstAsPlainObject = first as PlainObject;
	const secondAsPlainObject = second as PlainObject;

	for (let index = 0; index < length; index += 1) {
		const key = firstKeys[index];

		if (
			!(secondSet?.has(key) ?? secondKeys.includes(key)) ||
			!equalValue(firstAsPlainObject[key], secondAsPlainObject[key], parameters)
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
	parameters: EqualParameters,
): boolean {
	const {length} = properties;

	for (let index = 0; index < length; index += 1) {
		const property = properties[index];

		if (
			!equalValue(
				(first as keyof typeof first)[property],
				(second as keyof typeof second)[property],
				parameters,
			)
		) {
			return false;
		}
	}

	return true;
}

function equalReferences(first: object, second: object, parameters: EqualParameters): boolean {
	parameters.references ??= new WeakMap();

	let comparing = parameters.references.get(first);

	if (comparing == null) {
		comparing = new Set();

		parameters.references.set(first, comparing);
	}

	// Only marked while in progress, so a failed comparison _(e.g., a set candidate)_ is never reused as a match
	comparing.add(second);

	const result = equalObject(first, second, parameters);

	comparing.delete(second);

	return result;
}

function equalSet(first: Set<unknown>, second: Set<unknown>, parameters: EqualParameters): boolean {
	if (first.size !== second.size) {
		return false;
	}

	const pool = new Set<unknown>();

	for (const value of second) {
		if (!isPrimitive(value)) {
			pool.add(value);
		}
	}

	for (const value of first) {
		if (isPrimitive(value)) {
			if (!second.has(value)) {
				return false;
			}

			continue;
		}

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

	for (let index = 0; index < length; index += 1) {
		if (!Object.is(first[index], second[index])) {
			return false;
		}
	}

	return true;
}

function equalValue(first: unknown, second: unknown, parameters: EqualParameters): boolean {
	if (parameters.options.relaxedNullish && first == null && second == null) {
		return true;
	}

	switch (true) {
		case Object.is(first, second):
			return true;

		case first == null || second == null:
			return first === second;

		case typeof first !== typeof second:
			return false;

		case typeof first === 'string' && parameters.options.ignoreCase === true:
			return Object.is(first.toLocaleLowerCase(), (second as string).toLocaleLowerCase());

		case typeof first !== 'function' && typeof first !== 'object':
			return false;

		case isComparing(first as object, second as object, parameters):
			return true;

		default:
			return equalReferences(first as object, second as object, parameters);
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

function isComparing(first: object, second: object, parameters: EqualParameters): boolean {
	return parameters.references?.get(first)?.has(second) ?? false;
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
		if (equalValue(value, candidate, parameters)) {
			pool.delete(candidate);

			return true;
		}
	}

	return false;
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
