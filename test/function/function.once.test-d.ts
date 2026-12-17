import {expectTypeOf, test} from 'vite-plus/test';
import {once} from '../../src';
import type {AsyncOnce, Once} from '../../src/models/function/once.model';
import {
	returnsAny,
	returnsBoolean,
	returnsMixed,
	returnsNever,
	returnsNeverAsync,
} from '../.fixtures/callback.fixture';

test('any', () => {
	expectTypeOf(once(returnsAny)).toEqualTypeOf<AsyncOnce<() => any>>();
});

test('boolean', () => {
	expectTypeOf(once(returnsBoolean)).toEqualTypeOf<Once<() => boolean>>();
});

test('mixed', () => {
	// @ts-expect-error Testing callback that may return a promise
	once(returnsMixed);
});

test('never', () => {
	expectTypeOf(once(returnsNever)).toEqualTypeOf<Once<() => never>>();
	expectTypeOf(once(returnsNeverAsync)).toEqualTypeOf<AsyncOnce<() => Promise<never>>>();
});

test('nested promise', () => {
	expectTypeOf(once(async () => new Promise(resolve => resolve(1)))).toEqualTypeOf<
		AsyncOnce<() => Promise<unknown>>
	>();
});
