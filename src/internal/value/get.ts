import type {NestedKeys, NestedValue, PlainObject} from '../../models/misc.model';
import type {Ok} from '../../models/result.model';
import {getNestedValue} from './handle';

// #region Functions

/**
 * Get the value from an object using a known path
 *
 * @param data Object to get value from
 * @param path Path for value
 * @returns Found value, or `undefined`
 *
 * @example
 * ```typescript
 * const data = {foo: {bar: {baz: 42}}};
 *
 * getValue(data, 'foo');         // => {bar: {baz: 42}}
 * getValue(data, 'foo.bar');     // => {baz: 42}
 * getValue(data, 'foo.bar.baz'); // => 42
 * getValue(data, 'foo.nope');    // => undefined
 * ```
 */
export function getValue<Data extends PlainObject, Path extends NestedKeys<Data>>(
	data: Data,
	path: Path,
): NestedValue<Data, Path>;

/**
 * Get the value from an object using an unknown path
 *
 * @param data Object to get value from
 * @param path Path for value
 * @param ignoreCase If `true`, path matching is case-insensitive
 * @returns Found value, or `undefined`
 *
 * @example
 * ```typescript
 * const data = {foo: {bar: {baz: 42}}};
 *
 * getValue(data, 'foo');               // => {bar: {baz: 42}}
 * getValue(data, 'foo.bar');           // => {baz: 42}
 * getValue(data, 'Foo.Bar.Baz', true); // => 42
 * getValue(data, 'foo.nope');          // => undefined
 * ```
 */
export function getValue<Data extends PlainObject>(
	data: Data,
	path: string,
	ignoreCase?: boolean,
): unknown;

export function getValue(data: PlainObject, path: string, ignoreCase?: boolean): unknown {
	return (getNestedValue(data, path, ignoreCase === true) as Ok<unknown>).value;
}

// #endregion
