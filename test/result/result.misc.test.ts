import {expect, test, vi} from 'vite-plus/test';
import {
	attempt,
	error,
	expectUnwrap,
	isError,
	isErrorLike,
	isOk,
	isOkLike,
	isResult,
	isResultLike,
	ok,
	parseError,
	parseOk,
	parseResult,
	toPromise,
	unwrap,
} from '../../src';
import {RESULT_MESSAGE_PROMISE, RESULT_MESSAGE_UNWRAP_INVALID} from '../../src/models/result.model';
import {isFixture} from '../.fixtures/is.fixture';
import {resultFixture} from '../.fixtures/result.fixture';

const {values, length} = isFixture;
const {is, parse} = resultFixture;

test('expectUnwrap', () => {
	const failure = attempt(() => {
		throw new Error('Failure');
	});

	const success = attempt(() => 'Hello, world!');

	expect(() => unwrap.expect(success, 'Oh no…')).not.toThrow();
	expect(() => unwrap.expect(failure, 'Oh no…')).toThrow();

	expect(unwrap.expect).toBe(expectUnwrap);

	expect(expectUnwrap(success, 'Oh no…')).toBe('Hello, world!');
	expect(expectUnwrap({ok: true, value: undefined}, 'Oh no…')).toBeUndefined();

	const original = new Error('Original');

	expect(() => expectUnwrap(error(original), 'Oh no…')).toThrow(
		expect.objectContaining({cause: original, message: 'Oh no…'}),
	);

	expect(() => expectUnwrap({ok: false, error: 'An error'}, 'Oh no…')).toThrow(
		expect.objectContaining({cause: 'An error', message: 'Oh no…'}),
	);

	expect(() => expectUnwrap(123 as never, 'Oh no…')).toThrow(TypeError);
	expect(() => expectUnwrap(123 as never, 'Oh no…')).toThrow(RESULT_MESSAGE_UNWRAP_INVALID);
});

test('is', () => {
	expect(error.is).toBe(isError);
	expect(error.like).toBe(isErrorLike);
	expect(ok.is).toBe(isOk);
	expect(ok.like).toBe(isOkLike);

	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isError(value)).toBe(false);
		expect(isErrorLike(value)).toBe(false);
		expect(isOk(value)).toBe(false);
		expect(isOkLike(value)).toBe(false);
		expect(isResult(value)).toBe(false);
		expect(isResultLike(value)).toBe(false);
	}

	for (let index = 0; index < is.length; index += 1) {
		const [value, expected] = is.values[index];

		expect(isError(value)).toBe(expected.isError);
		expect(isErrorLike(value)).toBe(expected.isErrorLike);
		expect(isOk(value)).toBe(expected.isOk);
		expect(isOkLike(value)).toBe(expected.isOkLike);
		expect(isResult(value)).toBe(expected.isResult);
		expect(isResultLike(value)).toBe(expected.isResultLike);
	}
});

test('parse', () => {
	expect(error.parse).toBe(parseError);
	expect(ok.parse).toBe(parseOk);

	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(parseError(value)).toBeUndefined();
		expect(parseOk(value)).toBeUndefined();
		expect(parseResult(value)).toBeUndefined();
	}

	for (let index = 0; index < parse.length; index += 1) {
		const [value, expected] = parse.values[index];

		const parsedError = parseError(value);
		const parsedOk = parseOk(value);
		const parsedResult = parseResult(value);

		expect(parsedError).toEqual(expected.parseError);
		expect(parsedOk).toEqual(expected.parseOk);
		expect(parsedResult).toEqual(expected.parseResult);

		// Real results are returned as-is; like-values are turned into new instances
		const isSame = isResult(value);

		expect(parsedError === value).toBe(isSame && parsedError != null);
		expect(parsedOk === value).toBe(isSame && parsedOk != null);
		expect(parsedResult === value).toBe(isSame && parsedResult != null);

		expect(isError(parsedError)).toBe(parsedError != null);
		expect(isError(parsedOk)).toBe(false);

		expect(isOk(parsedError)).toBe(false);
		expect(isOk(parsedOk)).toBe(parsedOk != null);

		expect(isResult(parsedError)).toBe(parsedError != null);
		expect(isResult(parsedOk)).toBe(parsedOk != null);
		expect(isResult(parsedResult)).toBe(parsedResult != null);
	}
});

test('toPromise', async () => {
	const success = ok('Hello, world!');
	const failure = error('Something went wrong!');

	await expect(toPromise(success)).resolves.toBe('Hello, world!');
	await expect(toPromise(failure)).rejects.toBe('Something went wrong!');

	await expect(toPromise(() => success)).resolves.toBe('Hello, world!');
	await expect(toPromise(() => failure)).rejects.toBe('Something went wrong!');

	await expect(toPromise({ok: true, value: 123})).resolves.toBe(123);
	await expect(toPromise(() => ({ok: false, error: 'An error'}))).rejects.toBe('An error');

	await expect(toPromise('blah' as never)).rejects.toThrow(RESULT_MESSAGE_PROMISE);

	await expect(toPromise(() => 'blah' as never)).rejects.toThrow(RESULT_MESSAGE_PROMISE);
});

test('unwrap', () => {
	const failure = attempt(() => {
		throw new Error('Failure');
	});

	const success = attempt(() => 'Hello, world!');

	expect(unwrap(success, () => 'Oh no…')).toBe('Hello, world!');
	expect(unwrap(failure, error => `${error.message}!`)).toBe('Failure!');

	expect(unwrap({ok: true, value: 'Hello, world!'})).toBe('Hello, world!');
	expect(unwrap({ok: false, error: 'An error'}, () => 'Fallback')).toBe('Fallback');

	expect(() => unwrap(123 as never, 456 as never)).toThrow();

	expect(unwrap(success, 'Oh no…')).toBe('Hello, world!');
	expect(unwrap(failure, 'Oh no…')).toBe('Oh no…');

	expect(() =>
		unwrap({
			error: 'An error',
			ok: false,
		}),
	).toThrow();

	expect(unwrap(success)).toBe('Hello, world!');
	expect(() => unwrap(failure)).toThrow();
	expect(() => unwrap(123 as never)).toThrow();

	expect(unwrap({ok: false, error: 'An error'}, error => `${error}!`)).toBe('An error!');
	expect(unwrap(failure, undefined)).toBeUndefined();

	const asynchronous = attempt(async () => 'Hello, world!');
	const handler = vi.fn();

	const invalid = [123, null, undefined, {ok: false}, {ok: true}, asynchronous];

	for (const value of invalid) {
		expect(() => unwrap(value as never)).toThrow(TypeError);
		expect(() => unwrap(value as never, 'Oh no…')).toThrow(TypeError);
		expect(() => unwrap(value as never, handler)).toThrow(TypeError);
	}

	expect(handler).not.toHaveBeenCalled();
});
