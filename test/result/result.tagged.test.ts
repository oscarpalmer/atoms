import {expect, test} from 'vite-plus/test';
import {error, isTaggedError, taggedError, type PlainObject} from '../../src';
import {
	RESULT_MESSAGE_TAGGED_PROPERTIES_KEY,
	RESULT_MESSAGE_TAGGED_PROPERTIES_OBJECT,
	RESULT_MESSAGE_TAGGED_TAG_INVALID,
	RESULT_MESSAGE_TAGGED_TAG_TYPE,
	RESULT_MESSAGE_TEMPLATE,
} from '../../src/models/result.model';
import {isFixture} from '../.fixtures/is.fixture';
import {TestNotFoundError, TestTimeoutError} from '../.fixtures/result.fixture';

const {length, values} = isFixture;

test('isTaggedError', () => {
	const notFound: unknown = new TestNotFoundError({id: 1});
	const timeout: unknown = new TestTimeoutError();

	expect(isTaggedError(notFound)).toBe(true);
	expect(isTaggedError(notFound, 'NotFound')).toBe(true);
	expect(isTaggedError(notFound, 'Timeout')).toBe(false);

	expect(isTaggedError(timeout)).toBe(true);
	expect(isTaggedError(timeout, 'NotFound')).toBe(false);
	expect(isTaggedError(timeout, 'Timeout')).toBe(true);

	for (let index = 0; index < length; index += 1) {
		expect(isTaggedError(values[index])).toBe(false);
	}

	expect(isTaggedError(error(notFound))).toBe(false);
	expect(isTaggedError(new Error('NotFound'))).toBe(false);
	expect(isTaggedError({name: 'NotFound', tag: 'NotFound'})).toBe(false);
	expect(isTaggedError({name: 'NotFound', tag: 'NotFound'}, 'NotFound')).toBe(false);
});

test('taggedError', () => {
	const Basic = taggedError('Basic');

	const basic = new Basic();

	expect(basic).toBeInstanceOf(Basic);
	expect(basic).toBeInstanceOf(Error);
	expect(basic.message).toBe('');
	expect(basic.name).toBe('Basic');
	expect(basic.tag).toBe('Basic');

	const inferred = new Basic({value: 'abc'});

	expect(inferred.value).toBe('abc');

	const cause = new Error('cause');
	const notFound = new TestNotFoundError({cause, id: 123, message: 'Not found'});

	expect(notFound).toBeInstanceOf(TestNotFoundError);
	expect(notFound).toBeInstanceOf(Error);
	expect(notFound).not.toBeInstanceOf(TestTimeoutError);
	expect(notFound.cause).toBe(cause);
	expect(notFound.id).toBe(123);
	expect(notFound.message).toBe('Not found');
	expect(notFound.name).toBe('NotFound');
	expect(notFound.tag).toBe('NotFound');
	expect(String(notFound)).toBe('NotFound: Not found');

	expect(new TestTimeoutError().duration).toBeUndefined();
	expect(new TestTimeoutError({duration: 456}).duration).toBe(456);
});

test('taggedError: invalid properties', () => {
	const Basic = taggedError('Basic');

	for (const value of ['abc', 123, true, [], () => {}, new Map()]) {
		expect(() => new Basic(value as never)).toThrow(RESULT_MESSAGE_TAGGED_PROPERTIES_OBJECT);
	}

	for (const key of ['__proto__', 'name', 'stack', 'tag', 'toJSON']) {
		// Parsed, as `__proto__` in an object literal sets the prototype instead of creating a key
		const properties = JSON.parse(`{"${key}": {"tag": "Other"}}`);

		expect(() => new Basic(properties)).toThrow(
			RESULT_MESSAGE_TAGGED_PROPERTIES_KEY.replace(RESULT_MESSAGE_TEMPLATE, key),
		);
	}
});

test('taggedError: invalid tag', () => {
	for (const tag of [undefined, null, 123, {}, Symbol('tag')]) {
		expect(() => taggedError(tag as never)).toThrow(RESULT_MESSAGE_TAGGED_TAG_TYPE);
	}

	for (const tag of ['error', 'ok']) {
		expect(() => taggedError(tag as never)).toThrow(
			RESULT_MESSAGE_TAGGED_TAG_INVALID.replace(RESULT_MESSAGE_TEMPLATE, tag),
		);
	}
});

test('taggedError.toJSON', () => {
	function getJson(value: unknown): PlainObject {
		return JSON.parse(JSON.stringify(value));
	}

	expect(getJson(new TestNotFoundError({id: 123}))).toEqual({
		id: 123,
		message: '',
		name: 'NotFound',
		tag: 'NotFound',
	});

	// Errors are converted, both as causes and as regular properties
	const Failed = taggedError('Failed');

	const failed = new Failed({
		cause: new TestNotFoundError({id: 456, message: 'Not found'}),
		message: 'Failed',
		original: new TypeError('Original'),
	});

	expect(getJson(failed)).toEqual({
		cause: {
			id: 456,
			message: 'Not found',
			name: 'NotFound',
			tag: 'NotFound',
		},
		message: 'Failed',
		name: 'Failed',
		original: {
			message: 'Original',
			name: 'TypeError',
		},
		tag: 'Failed',
	});

	class Extended extends taggedError('Extended') {
		extra = 789;
	}

	expect(getJson(new Extended())).toEqual({
		extra: 789,
		message: '',
		name: 'Extended',
		tag: 'Extended',
	});

	expect(getJson(error(new TestNotFoundError({id: 123})))).toEqual({
		error: {
			id: 123,
			message: '',
			name: 'NotFound',
			tag: 'NotFound',
		},
		ok: false,
	});
});
