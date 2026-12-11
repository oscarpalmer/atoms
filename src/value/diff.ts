import {isArrayOrPlainObject} from '../internal/is';
import {initializeEqualizer} from '../internal/value/equal';
import type {PlainObject} from '../models/misc.model';
import {
	DIFF_FULL,
	DIFF_NONE,
	DIFF_PARTIAL,
	type DiffKeyedValue,
	type DiffOptions,
	type DiffResult,
} from '../models/value/value.diff.model';
import type {Equalizer} from '../models/value/value.equal.model';

// #region Functions

function addChanges(
	changes: DiffKeyedValue[],
	checked: Set<PropertyKey>,
	keys: PropertyKey[],
	first: unknown,
	second: unknown,
	equalizer: Equalizer,
	prefix?: string,
): void {
	const {length} = keys;

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];

		if (!checked.has(key)) {
			checked.add(key);

			setChanges(changes, first, second, key, equalizer, prefix);
		}
	}
}

/**
 * Find the differences between two values
 *
 * @param first First value
 * @param second Second value
 * @param options Comparison options
 * @returns Difference result
 */
export function diff<First, Second = First>(
	first: First,
	second: Second,
	options?: DiffOptions,
): DiffResult<First, Second> {
	const relaxedNullish = typeof options === 'object' && options?.relaxedNullish === true;

	const diffResult: DiffResult<First, Second> = {
		original: {
			from: first,
			to: second,
		},
		type: DIFF_PARTIAL,
		values: {},
	};

	const same = (relaxedNullish && first == null && second == null) || Object.is(first, second);

	const firstIsArrayOrObject = isArrayOrPlainObject(first);
	const secondIsArrayOrObject = isArrayOrPlainObject(second);

	if (same || !(firstIsArrayOrObject || secondIsArrayOrObject)) {
		diffResult.type = same ? DIFF_NONE : DIFF_FULL;

		return diffResult;
	}

	if (firstIsArrayOrObject !== secondIsArrayOrObject) {
		diffResult.type = DIFF_FULL;

		return diffResult;
	}

	const diffs: DiffKeyedValue[] = [];

	getDiffs(diffs, first, second, getEqualizer(relaxedNullish));

	const {length} = diffs;

	if (length === 0) {
		diffResult.type = DIFF_NONE;
	}

	for (let index = 0; index < length; index += 1) {
		const differences = diffs[index];

		diffResult.values[differences.key] = {from: differences.from, to: differences.to};
	}

	return diffResult;
}

function getChanges(
	changes: DiffKeyedValue[],
	checked: Set<PropertyKey>,
	first: unknown,
	second: unknown,
	equalizer: Equalizer,
	prefix?: string,
): void {
	for (let index = 0; index < 2; index += 1) {
		const value = index === 0 ? first : second;

		if (value != null) {
			addChanges(changes, checked, Object.keys(value), first, second, equalizer, prefix);

			addChanges(
				changes,
				checked,
				Object.getOwnPropertySymbols(value),
				first,
				second,
				equalizer,
				prefix,
			);
		}
	}
}

function getDiffs(
	changes: DiffKeyedValue[],
	first: unknown,
	second: unknown,
	equalizer: Equalizer,
	prefix?: string,
): void {
	const checked = new Set<PropertyKey>();

	if (Array.isArray(first) && Array.isArray(second)) {
		const maximumLength = Math.max(first.length, second.length);
		const minimumLength = Math.min(first.length, second.length);

		for (let index = minimumLength; index < maximumLength; index += 1) {
			const key = String(index);
			const prefixed = prefix == null ? key : `${prefix}.${key}`;

			const from: unknown = first[index];
			const to: unknown = second[index];

			checked.add(key);
			changes.push({from, to, key: prefixed});

			if (isArrayOrPlainObject(from) || isArrayOrPlainObject(to)) {
				getDiffs(changes, from, to, equalizer, prefixed);
			}
		}
	}

	getChanges(changes, checked, first, second, equalizer, prefix);
}

function getEqualizer(relaxed: boolean): Equalizer {
	if (relaxed) {
		relaxedEqualizer ??= initializeEqualizer({
			relaxedNullish: true,
		});

		return relaxedEqualizer;
	}

	strictEqualizer ??= initializeEqualizer();

	return strictEqualizer;
}

function setChanges(
	changes: DiffKeyedValue[],
	first: unknown,
	second: unknown,
	key: PropertyKey,
	equalizer: Equalizer,
	prefix?: string,
): void {
	const from: unknown = (first as PlainObject)?.[key as never];
	const to: unknown = (second as PlainObject)?.[key as never];

	if (Object.is(from, to)) {
		return;
	}

	const prefixed = prefix == null ? String(key) : `${prefix}.${String(key)}`;

	if (!(isArrayOrPlainObject(from) || isArrayOrPlainObject(to))) {
		if (!equalizer.compare(from, to)) {
			changes.push({from, to, key: prefixed});
		}

		return;
	}

	// Added before its nested changes _(to keep the order)_, and removed again if there are none
	const position = changes.length;

	changes.push({from, to, key: prefixed});

	getDiffs(changes, from, to, equalizer, prefixed);

	if (changes.length === position + 1) {
		changes.pop();
	}
}

// #endregion

// #region Variables

let relaxedEqualizer: Equalizer;
let strictEqualizer: Equalizer;

// #endregion

// #region Exports

export type {DiffOptions, DiffResult};

// #endregion
