import {PROPERTY_PROTO} from '../internal/constants';
import {isArrayOrPlainObject} from '../internal/is';
import type {ArrayOrPlainObject, PlainObject, UnionToIntersection} from '../models/misc.model';
import {
	type AssignOptions,
	type Assigner,
	type InternalAssigner,
	type InternalMerger,
	type MergeOptions,
	type MergeParameters,
	type MergeReplaceableObjectsCallback,
	type Merger,
	type MergingOptions,
	MERGE_SYMBOL_ASSIGN,
	MERGE_SYMBOL_MERGE,
} from '../models/value/value.merge.model';

// #region Instances

function Assigner(this: InternalAssigner, options: MergingOptions): void {
	this[MERGE_SYMBOL_ASSIGN] = {
		...options,
		assignValues: true,
	};
}

Assigner.prototype.assign = assignFromAssigner;

function Merger(this: InternalMerger, options: MergingOptions): void {
	this[MERGE_SYMBOL_MERGE] = options;
}

Merger.prototype.merge = mergeFromMerger;

// #endregion

// #region Functions

/**
 * Assign values from one or more objects to the first one
 *
 * @param to Value to assign to
 * @param from Values to assign
 * @param options Assigning options
 * @returns Assigned value
 */
export function assign<To extends PlainObject, From extends PlainObject[]>(
	to: To,
	from: [...From],
	options?: AssignOptions,
): To & UnionToIntersection<From[number]>;

/**
 * Assign values from one object to another
 *
 * @param to Value to assign to
 * @param from Value to assign
 * @param options Assigning options
 * @returns Assigned value
 */
export function assign<To extends PlainObject, From extends PlainObject>(
	to: To,
	from: From,
	options?: AssignOptions,
): To & From;

export function assign(to: PlainObject, from: unknown, options?: AssignOptions): PlainObject {
	const actual = createMergingOptions(options);

	actual.assignValues = true;

	return mergeValues(getAssignValues(to, from), actual) as PlainObject;
}

function assignFromAssigner(this: InternalAssigner, to: PlainObject, from: unknown) {
	return mergeValues(getAssignValues(to, from), this[MERGE_SYMBOL_ASSIGN]);
}

function createMergingOptions(input?: unknown): MergingOptions {
	const actual: MergingOptions = {
		assignValues: false,
		replaceableObjects: undefined,
		skipNullableAny: false,
		skipNullableInArrays: false,
	};

	if (typeof input !== 'object' || input == null) {
		return actual;
	}

	const options = input as PlainObject;

	actual.replaceableObjects = getReplaceableObjects(options.replaceableObjects);

	actual.assignValues = options.assignValues === true;
	actual.skipNullableAny = options.skipNullableAny === true;
	actual.skipNullableInArrays = options.skipNullableInArrays === true;

	return actual;
}

function getAssignValues(to: unknown, from: unknown): unknown[] {
	if (!Array.isArray(from)) {
		return [to, from];
	}

	const {length} = from;
	const values: unknown[] = [to];

	for (let index = 0; index < length; index += 1) {
		values.push(from[index]);
	}

	return values;
}

function getFullKey(
	prefix: string | undefined,
	key: string | symbol,
	options: MergingOptions,
): string | undefined {
	let full: string | undefined;

	if (options.replaceableObjects == null) {
		full = undefined;
	} else {
		full = prefix == null ? String(key) : `${prefix}.${String(key)}`;
	}

	return full;
}

function getKeys(value: PlainObject): Array<string | symbol> {
	const keys: Array<string | symbol> = Object.keys(value);
	const symbols = Object.getOwnPropertySymbols(value);
	const {length} = symbols;

	for (let index = 0; index < length; index += 1) {
		const symbol = symbols[index];

		if (Object.prototype.propertyIsEnumerable.call(value, symbol)) {
			keys.push(symbol);
		}
	}

	return keys;
}

function getParameters(
	values: ArrayOrPlainObject[],
	destination?: ArrayOrPlainObject,
): MergeParameters {
	const isArray = Array.isArray(destination ?? values[0]);

	return {
		isArray,
		merged: (destination ?? (isArray ? [] : {})) as PlainObject,
		offset: destination == null ? 0 : 1,
	};
}

function getReplaceableObjects(value: unknown): MergeReplaceableObjectsCallback | undefined {
	const items = (Array.isArray(value) ? value : [value]).filter(
		item => typeof item === 'string' || item instanceof RegExp,
	);

	if (items.length === 0) {
		return undefined;
	}

	return (name: string) =>
		items.some(item => (typeof item === 'string' ? item === name : item.test(name)));
}

/**
 * Create an assigner with predefined options
 *
 * _Available as `initializeAssigner` and `assign.initialize`_
 *
 * @param options Assigning options
 * @returns _Assigner_ instance
 */
export function initializeAssigner(options?: AssignOptions): Assigner {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Assigner(createMergingOptions(options));
}

/**
 * Create a merger with predefined options
 *
 * _Available as `initializeMerger` and `merge.initialize`_
 *
 * @param options Merging options
 * @returns _Merger_ instance
 */
export function initializeMerger(options?: MergeOptions): Merger {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Merger(createMergingOptions(options));
}

function isMergeable(
	next: unknown,
	previous: unknown,
	options: MergingOptions,
	full?: string,
): boolean {
	return (
		isArrayOrPlainObject(next) &&
		isArrayOrPlainObject(previous) &&
		!(options.replaceableObjects?.(full!) ?? false)
	);
}

/**
 * Merge multiple arrays or objects into a single one
 *
 * @param values Values to merge
 * @param options Merging options
 * @returns Merged value
 */
export function merge<Values extends ArrayOrPlainObject[]>(
	values: [...Values],
	options?: MergeOptions,
): UnionToIntersection<Values[number]> {
	return mergeValues(values, createMergingOptions(options)) as UnionToIntersection<Values[number]>;
}

function mergeFromMerger(this: InternalMerger, values: ArrayOrPlainObject[]): ArrayOrPlainObject {
	return mergeValues(values, this[MERGE_SYMBOL_MERGE]);
}

function mergeObjects(
	values: ArrayOrPlainObject[],
	options: MergingOptions,
	destination: ArrayOrPlainObject | undefined,
	created: Set<unknown> | undefined,
	prefix?: string,
): ArrayOrPlainObject {
	const {isArray, merged, offset} = getParameters(values, destination);
	const {length} = values;

	for (let outerIndex = offset; outerIndex < length; outerIndex += 1) {
		const item = values[outerIndex] as PlainObject;
		const keys = getKeys(item);
		const size = keys.length;

		for (let innerIndex = 0; innerIndex < size; innerIndex += 1) {
			const key = keys[innerIndex];

			const next = item[key];
			const previous = merged[key];

			if (key === PROPERTY_PROTO || skipMerge(next, options, isArray)) {
				continue;
			}

			const fullKey = getFullKey(prefix, key, options);

			if (isMergeable(next, previous, options, fullKey)) {
				const target =
					options.assignValues || created?.has(previous) === true
						? (previous as ArrayOrPlainObject)
						: undefined;

				const nested = mergeObjects(
					[previous as ArrayOrPlainObject, next as ArrayOrPlainObject],
					options,
					target,
					created,
					fullKey,
				);

				if (target == null) {
					created?.add(nested);
				}

				merged[key] = nested;
			} else {
				merged[key] = next;
			}
		}
	}

	return merged;
}

function mergeValues(
	values: unknown[],
	options: MergingOptions,
	prefix?: string,
): ArrayOrPlainObject {
	if (!Array.isArray(values)) {
		return {};
	}

	const actual = values.filter(isArrayOrPlainObject);

	if (actual.length === 0) {
		return {};
	}

	if (actual.length > 1) {
		return mergeObjects(
			actual,
			options,
			options.assignValues ? actual[0] : undefined,
			// With more than two values, a nested value may be merged into more than once; and when it was created by this merge, it can be merged into directly instead of being copied again
			options.assignValues || actual.length < 3 ? undefined : new Set(),
			prefix,
		);
	}

	if (options.assignValues) {
		return actual[0];
	}

	return Array.isArray(actual[0]) ? actual[0].slice() : {...actual[0]};
}

function skipMerge(next: unknown, options: MergingOptions, isArray: boolean): boolean {
	return next == null && (options.skipNullableAny || (isArray && options.skipNullableInArrays));
}

// #endregion

// #region Namespace

export declare namespace assign {
	export var initialize: typeof initializeAssigner;
}

export declare namespace merge {
	export var initialize: typeof initializeMerger;
}

// #endregion

// #region Initialization

assign.initialize = initializeAssigner;
merge.initialize = initializeMerger;

// #endregion

// #region Exports

export type {AssignOptions, Assigner, MergeOptions, Merger};

// #endregion
