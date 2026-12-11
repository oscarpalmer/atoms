import type {Constructor} from '../../models/misc.model';
import type {CompareHandler} from '../../models/value/value.handler.model';
import {
	COMPARE_NAME,
	type ComparisonCached,
	type ComparisonHandler,
} from '../../models/value/value.misc.model';
import {getString, words} from '../string/misc';
import {createCompareHandler} from './handlers';

// #region Functions

/**
 * Compare two values _(for sorting purposes)_
 *
 * @param first First value
 * @param second Second value
 * @returns `0` if equal; `-1` if first comes before second; `1` if first comes after second
 */
export function compare(first: unknown, second: unknown): number {
	return compareWith(first, second, getComparisonParts);
}

function compareNumbers(first: bigint | number, second: bigint | number): number {
	if (Object.is(first, second)) {
		return 0;
	}

	if (Number.isNaN(first)) {
		return -1;
	}

	if (Number.isNaN(second)) {
		return 1;
	}

	return first > second ? 1 : -1;
}

function compareParts(firstParts: unknown[], secondParts: unknown[]): number {
	const length = Math.max(firstParts.length, secondParts.length);

	for (let index = 0; index < length; index += 1) {
		const firstPart = firstParts[index];
		const secondPart = secondParts[index];

		// Strings are primitives, so they can never have a registered handler
		const comparison =
			typeof firstPart === 'string' && typeof secondPart === 'string'
				? compareStrings(firstPart, secondPart)
				: (compareValue(firstPart, secondPart, true) as number);

		if (comparison !== 0) {
			return comparison;
		}
	}

	return 0;
}

function compareStrings(first: string, second: string): number {
	collator ??= new Intl.Collator();

	return collator.compare(first, second);
}

function compareSymbols(first: symbol, second: symbol): number {
	return compareStrings(
		first.description ?? getString(first),
		second.description ?? getString(second),
	);
}

function compareValue(first: unknown, second: unknown, strings: boolean): number | undefined {
	const type = typeof first;

	if (type === typeof second) {
		switch (type) {
			case 'bigint':
			case 'number':
				return compareNumbers(first as number, second as number);

			case 'boolean':
				return compareNumbers(first ? 1 : 0, second ? 1 : 0);

			case 'symbol':
				return compareSymbols(first as symbol, second as symbol);
		}
	}

	if (first instanceof Date && second instanceof Date) {
		return compareNumbers(first.getTime(), second.getTime());
	}

	return compare.handler.handle(first, second, strings);
}

/**
 * Compare two values, reusing _(and storing)_ their comparison parts, so values compared many times _(e.g., when sorting)_ only need to compute them once
 *
 * @internal
 */
export function compareCached(first: ComparisonCached, second: ComparisonCached): number {
	first.parts ??= getComparisonParts(first.value);
	second.parts ??= getComparisonParts(second.value);

	return compareInitial(first.value, second.value) ?? compareParts(first.parts, second.parts);
}

function compareInitial(first: unknown, second: unknown): number | undefined {
	if (Object.is(first, second)) {
		return 0;
	}

	if (first == null) {
		return -1;
	}

	if (second == null) {
		return 1;
	}

	return compareValue(first, second, false);
}

export function compareWith(
	first: unknown,
	second: unknown,
	getParts: (value: unknown) => unknown[],
): number {
	return compareInitial(first, second) ?? compareParts(getParts(first), getParts(second));
}

/**
 * Deregister a custom comparison handler for a class
 *
 * _Available as `deregisterComparator` and `compare.deregister`_
 *
 * @param constructor Class constructor
 */
export function deregisterComparator<Instance>(constructor: Constructor<Instance>): void {
	compare.handler.base.deregister(constructor);
}

function getComparisonParts(value: unknown): unknown[] {
	if (Array.isArray(value)) {
		return value;
	}

	return typeof value === 'object' ? [value] : words(getString(value));
}

/**
 * Register a custom comparison handler for a class
 *
 * _Available as `registerComparator` and `compare.register`_
 *
 * @param constructor Class constructor
 * @param handler Method name or comparison function _(defaults to `compare`)_
 */
export function registerComparator<Instance>(
	constructor: Constructor<Instance>,
	handler?: string | ComparisonHandler<Instance>,
): void {
	compare.handler.base.register(constructor, handler);
}

// #endregion

// #region Variables

const compareHandler: CompareHandler<number> = createCompareHandler<number>(compare, {
	callback: (first: unknown, second: unknown, strings: boolean): unknown =>
		strings ? compareStrings(getString(first), getString(second)) : undefined,
	method: COMPARE_NAME,
});

let collator: Intl.Collator | undefined;

// #endregion

// #region Namespace

export declare namespace compare {
	export var deregister: typeof deregisterComparator;
	export var handler: CompareHandler<number>;
	export var register: typeof registerComparator;
}

// #endregion

// #region Initialization

compare.deregister = deregisterComparator;
compare.handler = compareHandler;
compare.register = registerComparator;

// #endregion
