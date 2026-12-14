import type {PlainObject} from '../../models/misc.model';
import type {ResultLike} from '../../models/result.model';
import {
	VALUE_MISC_BRACKET_EXPRESSION,
	VALUE_MISC_BRACKET_REPLACEMENT,
	VALUE_MISC_EXPRESSION_DOTS,
	VALUE_MISC_EXPRESSION_NESTED,
	VALUE_MISC_NESTED_MESSAGE_INPUT,
	VALUE_MISC_NESTED_MESSAGE_MISSING,
	VALUE_MISC_NESTED_MESSAGE_PATH,
	VALUE_MISC_NESTED_MESSAGE_UNSAFE,
} from '../../models/value/value.misc.model';
import {SizedMap} from '../sized/map';
import {ignoreKey} from '../string/misc';

// #region Functions

export function findKey(needle: string, haystack: object): string {
	const lowercased = needle.toLowerCase();
	const keys = Object.keys(haystack);
	const {length} = keys;

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];

		if (key.toLowerCase() === lowercased) {
			return key;
		}
	}

	return needle;
}

export function getNestedValue(
	data: object,
	path: string,
	ignoreCase: boolean,
): ResultLike<unknown, string> {
	if (typeof data !== 'object' || data === null) {
		return {
			error: VALUE_MISC_NESTED_MESSAGE_INPUT,
			ok: false,
		};
	}

	if (typeof path !== 'string' || path.trim().length === 0) {
		return {
			error: VALUE_MISC_NESTED_MESSAGE_PATH,
			ok: false,
		};
	}

	const shouldIgnoreCase = ignoreCase === true;
	const paths = getPaths(path, shouldIgnoreCase);

	if (typeof paths === 'string') {
		return handleValue(data, paths, null, true, shouldIgnoreCase);
	}

	const {length} = paths;

	let current = data;

	for (let index = 0; index < length; index += 1) {
		const part = paths[index];

		const handled = handleValue(current, part, null, true, shouldIgnoreCase);

		if (!handled.ok) {
			return handled;
		}

		current = handled.value;
	}

	return {
		ok: true,
		value: current,
	};
}

export function getPaths(path: string, lowercase: boolean): string | string[] {
	const normalized = lowercase ? path.toLowerCase() : path;

	pathCache ??= new SizedMap(1024);

	let paths = pathCache.get(normalized);

	if (paths == null) {
		paths = VALUE_MISC_EXPRESSION_NESTED.test(normalized)
			? normalized
					.replace(VALUE_MISC_BRACKET_EXPRESSION, VALUE_MISC_BRACKET_REPLACEMENT)
					.replace(VALUE_MISC_EXPRESSION_DOTS, '')
					.split('.')
			: normalized;

		pathCache.set(normalized, paths);
	}

	return paths;
}

export function handleValue(
	data: object,
	path: string,
	value: unknown,
	get: true,
	ignoreCase: boolean,
): ResultLike<object, string>;

export function handleValue(
	data: object,
	path: string,
	value: unknown,
	get: false,
	ignoreCase: boolean,
): void;

export function handleValue(
	data: object,
	path: string,
	value: unknown,
	get: boolean,
	ignoreCase: boolean,
): ResultLike<unknown, string> | void {
	if (typeof data === 'object' && data !== null) {
		if (ignoreKey(path)) {
			return {
				error: VALUE_MISC_NESTED_MESSAGE_UNSAFE,
				ok: false,
			};
		}

		const dataObject = data as PlainObject;
		const key = ignoreCase ? findKey(path, dataObject) : path;

		if (get) {
			return key in dataObject
				? {value: dataObject[key], ok: true}
				: {error: VALUE_MISC_NESTED_MESSAGE_MISSING, ok: false};
		}

		dataObject[key] = typeof value === 'function' ? value(dataObject[key]) : value;
	}

	if (get) {
		return {
			error: VALUE_MISC_NESTED_MESSAGE_MISSING,
			ok: false,
		};
	}
}

// #endregion

// #region Variables

let pathCache: SizedMap<string, string | string[]> | undefined;

// #endregion
