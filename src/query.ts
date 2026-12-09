import {isInstanceOfConstructor, isPlainObject} from './internal/is';
import {getNumber} from './internal/number';
import {ignoreKey, join, tryDecode, tryEncode} from './internal/string/misc';
import {setValue} from './internal/value/set';
import type {ArrayOrPlainObject, PlainObject} from './models/misc.model';
import {
	QUERY_AMPERSAND,
	QUERY_DOT,
	QUERY_EQUAL,
	QUERY_EXPRESSION_ARRAY_SUFFIX,
	QUERY_EXPRESSION_BOOLEAN,
	QUERY_TRUE,
	QUERY_TYPES,
} from './models/query.model';

// #region Functions

/**
 * Convert a query string to a plain _(nested)_ object
 *
 * @param query Query string to convert
 * @returns Plain object representation of the query string
 */
export function fromQuery(query: string): PlainObject {
	if (typeof query !== 'string' || query.trim().length === 0) {
		return {};
	}

	const parts = query
		.split(QUERY_AMPERSAND)
		.map(part => part.split(QUERY_EQUAL).map(tryDecode))
		.sort(([first], [second]) => first.localeCompare(second));

	const {length} = parts;

	const parameters: PlainObject = {};

	let position = 0;
	let array: string | undefined;

	for (let index = 0; index < length; index += 1) {
		const [key, value] = parts[index];

		if (QUERY_EXPRESSION_ARRAY_SUFFIX.test(key)) {
			const named = key.replace(QUERY_EXPRESSION_ARRAY_SUFFIX, '');

			if (named !== array) {
				array = named;
				position = 0;
			}
		} else {
			array = undefined;
			position = 0;
		}

		const full = array == null ? key : `${array}.${position}`;

		if (!ignoreKey(full)) {
			setValue(parameters, full, getQueryValue(value));
		}

		position += 1;
	}

	return parameters;
}

function getParts(input: ArrayOrPlainObject, fromArray: boolean, prefix?: string): string[] {
	const inputAsObject = input as PlainObject;

	const keys = Object.keys(inputAsObject);
	const {length} = keys;

	const parts: string[] = [];

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];
		const value = inputAsObject[key];
		const isArray = Array.isArray(value);

		const fullKey = join([prefix, fromArray ? undefined : key], QUERY_DOT);

		const encodedKey = String(tryEncode(fullKey));
		const prefixedKey = fromArray ? join([encodedKey, index], QUERY_DOT) : encodedKey;

		if (isArray || isPlainObject(value)) {
			const valueParts = getParts(value, isArray, fullKey);
			const valuePartsLength = valueParts.length;

			for (let valuePartsIndex = 0; valuePartsIndex < valuePartsLength; valuePartsIndex += 1) {
				parts.push(valueParts[valuePartsIndex]);
			}
		} else if (isDecodable(value)) {
			parts.push(`${prefixedKey}=${String(tryEncode(value))}`);
		} else if (isInstanceOfConstructor(Date, value)) {
			parts.push(`${prefixedKey}=${value.toJSON()}`);
		}
	}

	return parts;
}

function getQueryValue(value: string): unknown {
	if (QUERY_EXPRESSION_BOOLEAN.test(value)) {
		return value === QUERY_TRUE;
	}

	const asNumber = getNumber(value);

	if (!Number.isNaN(asNumber)) {
		return asNumber;
	}

	const parsed = Date.parse(value);

	if (Number.isNaN(parsed)) {
		return value;
	}

	const date = new Date(parsed);

	return date.toJSON() === value ? date : value;
}

function isDecodable(value: unknown): value is boolean | number | string {
	return QUERY_TYPES.has(typeof value);
}

/**
 * Convert a plain _(nested)_ object to a query string
 *
 * @param parameters Plain object to convert
 * @returns Query string representation of the object
 */
export function toQuery(parameters: PlainObject): string {
	return isPlainObject(parameters)
		? join(
				getParts(parameters, false).filter(part => part.length > 0),
				QUERY_AMPERSAND,
			)
		: '';
}

// #endregion
