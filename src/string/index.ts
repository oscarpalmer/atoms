import {EXPRESSION_NUMERICAL_PREFIX} from '../internal/constants';
import {isTemplateStringsArray} from '../internal/is';
import {interpolate} from '../internal/string/misc';
import {
	STRING_DELIMITER_HYPHEN,
	STRING_DELIMITER_UNDERSCORE,
} from '../models/string/string.case.model';
import {
	STRING_NEWLINE,
	STRING_SURROGATE_HIGH_MAXIMUM,
	STRING_SURROGATE_HIGH_MINIMUM,
} from '../models/string/string.misc.model';

// #region Functions

/**
 * Dedent a string template, removing common leading whitespace from each line
 *
 * @returns Dedented string
 */
export function dedent(strings: TemplateStringsArray, ...values: unknown[]): string;

/**
 * Dedent a string, removing common leading whitespace from each line
 *
 * @param value String to dedent
 * @returns Dedented string
 */
export function dedent(value: string): string;

export function dedent(value: string | TemplateStringsArray, ...values: unknown[]): string {
	let actual: string;

	if (isTemplateStringsArray(value)) {
		actual = interpolate(value, values);
	} else {
		actual = value;
	}

	if (typeof actual !== 'string') {
		return '';
	}

	const lines = actual.split(STRING_NEWLINE);
	const {length} = lines;

	if (length === 1) {
		return actual.trim();
	}

	let first = -1;
	let minimum = Number.POSITIVE_INFINITY;

	for (let index = 0; index < length; index += 1) {
		const line = lines[index];
		const indentation = line.length - line.trimStart().length;

		if (indentation === line.length) {
			continue;
		}

		if (first === -1) {
			first = index;
		}

		if (indentation > 0 && indentation < minimum) {
			minimum = indentation;
		}
	}

	if (first === -1) {
		return '';
	}

	let result = '';

	for (let index = first; index < length; index += 1) {
		const line = lines[index];
		const indentation = line.length - line.trimStart().length;

		if (index > first) {
			result += STRING_NEWLINE;
		}

		if (indentation === line.length) {
			continue;
		}

		result += indentation > 0 ? line.slice(minimum) : line;
	}

	return result.trimEnd();
}

/**
 * Get a new _UUID_ string _(version 4)_ for use in _HTML_
 *
 * @param html Use _HTML_-friendly format
 * @returns _UUID_ string
 */
export function getUuid(html: true): string;

/**
 * Get a new _UUID_ string _(version 4)_
 *
 * @returns _UUID_ string
 */
export function getUuid(): string;

/**
 * Get a new _UUID_ string _(version 4)_
 *
 * @returns _UUID_ string
 */
export function getUuid(html?: unknown): string {
	if (html !== true) {
		return crypto.randomUUID();
	}

	while (true) {
		const uuid = crypto.randomUUID();

		if (!EXPRESSION_NUMERICAL_PREFIX.test(uuid)) {
			return uuid.replaceAll(STRING_DELIMITER_HYPHEN, STRING_DELIMITER_UNDERSCORE);
		}
	}
}

/**
 * Parse a _JSON_ string into its proper value _(or `undefined` if it fails)_
 *
 * @param value _JSON_ string to parse
 * @param reviver Reviver function to transform the parsed values
 * @returns Parsed value, or `undefined` if parsing fails
 */
export function parse(
	value: string,
	reviver?: (this: unknown, key: string, value: unknown) => unknown,
): unknown {
	try {
		return JSON.parse(value, reviver);
	} catch {
		return undefined;
	}
}

/**
 * Trim a string _(removing whitespace from both ends)_
 *
 * @param value String to trim
 * @returns Trimmed string
 *
 * @example
 * ```typescript
 * trim('  this is a test  '); // => 'this is a test'
 * trim('this is a test');     // => 'this is a test'
 * trim('   ');                // => ''
 * trim('');                   // => ''
 * ```
 */
export function trim(value: string): string {
	return typeof value === 'string' ? value.trim() : '';
}

/**
 * Truncate a string to a specified length
 *
 * @param value String to truncate
 * @param length Maximum length of the string after truncation
 * @param suffix Suffix to append to the truncated string
 * @returns Truncated string
 *
 * @example
 * ```typescript
 * truncate('this is a test', 7);          // => 'this is'
 * truncate('this is a test', 7, '...');   // => 'this ...'
 * truncate('this is a test', 20);         // => 'this is a test'
 * truncate('this is a test', 0);          // => ''
 * ```
 */
export function truncate(value: string, length: number, suffix?: string): string {
	if (
		typeof value !== 'string' ||
		typeof length !== 'number' ||
		Number.isNaN(length) ||
		length <= 0
	) {
		return '';
	}

	if (length >= value.length) {
		return value;
	}

	const actualLength = Math.floor(length);
	const actualSuffix = typeof suffix === 'string' ? suffix : '';

	if (actualLength <= actualSuffix.length) {
		return actualSuffix.slice(0, actualLength);
	}

	let end = actualLength - actualSuffix.length;

	// Needs the raw UTF-16 code unit; `codePointAt` returns the combined code point for a full pair
	const code = value.charCodeAt(end - 1);

	if (code >= STRING_SURROGATE_HIGH_MINIMUM && code <= STRING_SURROGATE_HIGH_MAXIMUM) {
		end -= 1;
	}

	return `${value.slice(0, end)}${actualSuffix}`;
}

// #endregion

// #endregion

// #region Exports

export {getString, join, words} from '../internal/string/misc';

// #endregion
