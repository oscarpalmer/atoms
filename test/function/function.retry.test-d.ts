import {expectTypeOf, test} from 'vite-plus/test';
import {retry} from '../../src';
import {
	returnsAny,
	returnsBoolean,
	returnsMixed,
	returnsNever,
	returnsNeverAsync,
} from '../.fixtures/callback.fixture';

test('any', () => {
	expectTypeOf(retry(returnsAny)).toEqualTypeOf<Promise<any>>();
});

test('boolean', () => {
	expectTypeOf(retry(returnsBoolean)).toEqualTypeOf<boolean>();
});

test('mixed', () => {
	// @ts-expect-error Testing callback that may return a promise
	retry(returnsMixed);
});

test('never', () => {
	expectTypeOf(retry(returnsNever)).toEqualTypeOf<never>();
	expectTypeOf(retry(returnsNeverAsync)).toEqualTypeOf<Promise<never>>();
});

test('nested promise', () => {
	expectTypeOf(retry(async () => new Promise(resolve => resolve(1)))).toEqualTypeOf<
		Promise<unknown>
	>();
});
