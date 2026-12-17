import {expectTypeOf, test} from 'vite-plus/test';
import {debounce, type AsyncLimiter, type Limiter} from '../../src';
import {
	returnsAny,
	returnsBoolean,
	returnsMixed,
	returnsNever,
	returnsNeverAsync,
} from '../.fixtures/callback.fixture';

test('any', () => {
	expectTypeOf(debounce(returnsAny)).toEqualTypeOf<AsyncLimiter<() => any>>();
});

test('boolean', () => {
	expectTypeOf(debounce(returnsBoolean)).toEqualTypeOf<Limiter<() => boolean>>();
});

test('mixed', () => {
	// @ts-expect-error Testing callback that may return a promise
	debounce(returnsMixed);
});

test('never', () => {
	expectTypeOf(debounce(returnsNever)).toEqualTypeOf<Limiter<() => never>>();
	expectTypeOf(debounce(returnsNeverAsync)).toEqualTypeOf<AsyncLimiter<() => Promise<never>>>();
});

test('nested promise', () => {
	expectTypeOf(debounce(async () => new Promise(resolve => resolve(1)))).toEqualTypeOf<
		AsyncLimiter<() => Promise<unknown>>
	>();
});
