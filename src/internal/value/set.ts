import type {NestedKeys, NestedValue, PlainObject} from '../../models/misc.model';
import {EXPRESSION_INTEGER} from '../constants';
import {ignoreKey} from '../string/misc';
import {findKey, getPaths, handleValue} from './handle';

// #region Types

/**
 * Value to set for a path, or a function to update it _(anything is allowed for unknown paths)_
 *
 * _(Checks for `string` first, so that it's also allowed when `Data` is generic)_
 */
type SetValue<Data extends PlainObject, Path extends string> = string extends Path
	? unknown
	: Path extends NestedKeys<Data>
		? NestedValue<Data, Path> | ((current: NestedValue<Data, Path>) => NestedValue<Data, Path>)
		: unknown;

// #endregion

// #region Functions

/**
 * Update the value in an object using a known path
 *
 * @param data Object to set value in
 * @param path Path for value, e.g., `foo.bar.baz`
 * @param updater Function to update the current value
 * @returns Updated object
 *
 * @example
 * ```typescript
 * const data = {foo: {bar: {baz: 42}}};
 *
 * setValue(data, 'foo.bar.baz', (current) => current + 1); // => {foo: {bar: {baz: 43}}}
 * ```
 */
export function setValue<Data extends PlainObject, Path extends NestedKeys<Data>>(
	data: Data,
	path: Path,
	updater: (current: NestedValue<Data, Path>) => NestedValue<Data, Path>,
): Data;

/**
 * Set the value in an object using a known path
 *
 * @param data Object to set value in
 * @param path Path for value, e.g., `foo.bar.baz`
 * @param value Value to set
 * @returns Updated object
 *
 * @example
 * ```typescript
 * const data = {foo: {bar: {baz: 42}}};
 *
 * setValue(data, 'foo.bar.baz', 99); // => {foo: {bar: {baz: 99}}}
 * ```
 */
export function setValue<Data extends PlainObject, Path extends NestedKeys<Data>>(
	data: Data,
	path: Path,
	value: NestedValue<Data, Path>,
): Data;

/**
 * Set the value in an object using an unknown path
 *
 * @param data Object to set value in
 * @param path Path for value, e.g., `foo.bar.baz`
 * @param value Value to set
 * @param ignoreCase Ignore case when matching the path?
 * @returns Updated object
 *
 * @example
 * ```typescript
 * const data = {foo: {bar: {baz: 42}}};
 *
 * setValue(data, 'Foo.Bar.Baz', 99, true); // => {foo: {bar: {baz: 99}}}
 * ```
 */
export function setValue<Data extends PlainObject, Path extends string>(
	data: Data,
	path: Path,
	value: SetValue<Data, Path>,
	ignoreCase?: boolean,
): Data;

export function setValue(data: object, path: string, value: unknown, ignoreCase?: boolean): object {
	if (
		typeof data !== 'object' ||
		data === null ||
		typeof path !== 'string' ||
		path.trim().length === 0
	) {
		return data;
	}

	const shouldIgnoreCase = ignoreCase === true;
	const paths = getPaths(path, shouldIgnoreCase);

	if (typeof paths === 'string') {
		handleValue(data, paths, value, false, shouldIgnoreCase);

		return data;
	}

	if (paths.some(currentPath => ignoreKey(currentPath))) {
		return data;
	}

	const {length} = paths;
	const lastIndex = length - 1;

	let target = data;

	for (let index = 0; index < length; index += 1) {
		const currentPath = paths[index];

		if (index === lastIndex) {
			handleValue(target, currentPath, value, false, shouldIgnoreCase);

			break;
		}

		const key = shouldIgnoreCase ? findKey(currentPath, target) : currentPath;

		let next = (target as PlainObject)[key] as object | undefined;

		if (typeof next !== 'object' || next === null) {
			const nextPath = paths[index + 1];

			next = EXPRESSION_INTEGER.test(nextPath) ? [] : {};

			(target as PlainObject)[key] = next;
		}

		target = next;
	}

	return data;
}

// #endregion
