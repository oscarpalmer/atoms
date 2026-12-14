import {isPlainObject} from './internal/is';
import {ignoreKey, join, tryEncode} from './internal/string/misc';
import {setValue} from './internal/value/set';
import type {ArrayOrPlainObject, PlainObject} from './models/misc.model';
import {
	QUERY_AMPERSAND,
	QUERY_EXPRESSION_ARRAY_SUFFIX,
	QUERY_EXPRESSION_BOOLEAN,
	QUERY_TRUE,
	QUERY_TYPES,
	type QueryGroup,
	type QueryOptions,
} from './models/query.model';

// #region Functions

/**
 * Convert a query string to a plain _(nested)_ object
 *
 * - Repeated keys are collected into an array, and keys ending with `[]` always become an array
 * - Values are coerced by default, so a string like `'123'` becomes a number; set `coercion` to `false` to keep all values as strings
 *
 * @param query Query string to convert
 * @param options Query options
 * @returns Plain object representation of the query string
 *
 * @example
 * ```typescript
 * fromQuery('?a=1&b.c=true');              // => {a: 1, b: {c: true}}
 * fromQuery('a=1&a=2&b[]=3');              // => {a: [1, 2], b: [3]}
 * fromQuery('a=1&b=00123');                // => {a: 1, b: '00123'}
 * fromQuery('a=1&b=2', {coercion: false}); // => {a: '1', b: '2'}
 * ```
 */
export function fromQuery(query: string, options?: QueryOptions): PlainObject {
	if (typeof query !== 'string' || query.trim().length === 0) {
		return {};
	}

	const {coercion} = getQueryOptions(options);

	const grouped = new Map<string, QueryGroup>();

	for (const [key, value] of new URLSearchParams(query)) {
		const array = QUERY_EXPRESSION_ARRAY_SUFFIX.test(key);
		const name = array ? key.replace(QUERY_EXPRESSION_ARRAY_SUFFIX, '') : key;

		let group = grouped.get(name);

		if (group == null) {
			group = {array, values: []};

			grouped.set(name, group);
		}

		group.array ||= array;

		group.values.push(value);
	}

	const parameters: PlainObject = {};

	for (const [name, {array, values}] of grouped) {
		if (!ignoreName(name)) {
			setParameterValue(parameters, name, values, coercion, array);
		}
	}

	return parameters;
}

function getQueryOptions(input?: unknown): Required<QueryOptions> {
	const options = typeof input === 'object' && input !== null ? (input as QueryOptions) : {};

	return {
		coercion: options.coercion !== false,
	};
}

function getParts(input: ArrayOrPlainObject, prefix?: string): string[] {
	const inputAsObject = input as PlainObject;

	const keys = Object.keys(inputAsObject);
	const {length} = keys;

	const parts: string[] = [];

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];
		const value = inputAsObject[key];
		const isArray = Array.isArray(value);

		const fullKey = prefix == null ? key : `${prefix}.${key}`;

		const encodedKey = String(tryEncode(fullKey));

		if (isArray || isPlainObject(value)) {
			const valueParts = getParts(value, fullKey);
			const valuePartsLength = valueParts.length;

			for (let valuePartsIndex = 0; valuePartsIndex < valuePartsLength; valuePartsIndex += 1) {
				parts.push(valueParts[valuePartsIndex]);
			}
		} else if (isDecodable(value)) {
			parts.push(`${encodedKey}=${String(tryEncode(value))}`);
		} else if (value instanceof Date) {
			parts.push(`${encodedKey}=${value.toJSON()}`);
		}
	}

	return parts;
}

function getQueryValue(value: string): unknown {
	if (QUERY_EXPRESSION_BOOLEAN.test(value)) {
		return value === QUERY_TRUE;
	}

	const asNumber = Number(value);

	if (Number.isFinite(asNumber) && String(asNumber) === value) {
		if (Number.isInteger(asNumber)) {
			return Number.isSafeInteger(asNumber) ? asNumber : value;
		}

		return asNumber;
	}

	// `toJSON` always ends with `Z`, so other values can skip the slower date parsing
	if (!value.endsWith('Z')) {
		return value;
	}

	const parsed = Date.parse(value);

	if (Number.isNaN(parsed)) {
		return value;
	}

	const date = new Date(parsed);

	return date.toJSON() === value ? date : value;
}

function ignoreName(name: string): boolean {
	return name.trim().length === 0 || ignoreKey(name);
}

function isDecodable(value: unknown): value is boolean | number | string {
	return QUERY_TYPES.has(typeof value);
}

function setParameterValue(
	parameters: PlainObject,
	name: string,
	values: string[],
	coercion: boolean,
	array: boolean,
): void {
	const mapped = values.map(item => (coercion ? getQueryValue(item) : item));

	setValue(parameters, name, array || mapped.length > 1 ? mapped : mapped[0]);
}

/**
 * Convert a plain _(nested)_ object to a query string
 *
 * @param parameters Plain object to convert
 * @returns Query string
 */
export function toQuery(parameters: PlainObject): string {
	return isPlainObject(parameters)
		? join(
				getParts(parameters).filter(part => part.length > 0),
				QUERY_AMPERSAND,
			)
		: '';
}

// #endregion

// #region Exports

export type {QueryOptions};

// #endregion
