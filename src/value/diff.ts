import {isArrayOrPlainObject} from '../internal/is';
import {initializeEqualizer} from '../internal/value/equal';
import type {PlainObject} from '../models/misc.model';
import {
	DIFF_FULL,
	DIFF_NONE,
	DIFF_PARTIAL,
	type DiffKeyedValue,
	type DiffOptions,
	type DiffParameters,
	type DiffResult,
} from '../models/value/value.diff.model';
import type {Equalizer} from '../models/value/value.equal.model';

// #region Functions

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

	const diffs = getDiffs(first, second, getEqualizer(relaxedNullish));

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
): DiffKeyedValue[] {
	for (let outerIndex = 0; outerIndex < 2; outerIndex += 1) {
		const value = (outerIndex === 0 ? first : second) ?? {};

		const keys = [...Object.keys(value), ...Object.getOwnPropertySymbols(value)];

		const {length} = keys;

		for (let innerIndex = 0; innerIndex < length; innerIndex += 1) {
			const key = keys[innerIndex];

			if (checked.has(key)) {
				continue;
			}

			checked.add(key);

			setChanges({
				changes,
				equalizer,
				key,
				prefix,
				values: {first, second},
			});
		}
	}

	return changes;
}

function getDiffs(
	first: unknown,
	second: unknown,
	equalizer: Equalizer,
	prefix?: string,
): DiffKeyedValue[] {
	const changes: DiffKeyedValue[] = [];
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
				const nested = getDiffs(from, to, equalizer, prefixed);
				const nestedLength = nested.length;

				for (let nestedIndex = 0; nestedIndex < nestedLength; nestedIndex += 1) {
					changes.push(nested[nestedIndex]);
				}
			}
		}
	}

	return getChanges(changes, checked, first, second, equalizer, prefix);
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

function setChanges(parameters: DiffParameters): void {
	const {changes, equalizer, key, prefix, values} = parameters;

	const prefixed = prefix == null ? String(key) : `${prefix}.${String(key)}`;

	const from: unknown = (values.first as PlainObject)?.[key];
	const to: unknown = (values.second as PlainObject)?.[key];

	const nested = isArrayOrPlainObject(from) || isArrayOrPlainObject(to);
	const diffs = nested ? getDiffs(from, to, equalizer, prefixed) : [];

	if (nested ? diffs.length === 0 : equalizer.compare(from, to)) {
		return;
	}

	const change = {
		from,
		to,
		key: prefixed,
	};

	changes.push(change);

	const diffsLength = diffs.length;

	for (let diffIndex = 0; diffIndex < diffsLength; diffIndex += 1) {
		changes.push(diffs[diffIndex]);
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
