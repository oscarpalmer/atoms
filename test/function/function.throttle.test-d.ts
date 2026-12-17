import {expectTypeOf, test} from 'vite-plus/test';
import {throttle, type AsyncLimiter, type Limiter} from '../../src';
import {
	returnsAny,
	returnsBoolean,
	returnsMixed,
	returnsNever,
	returnsNeverAsync,
} from '../.fixtures/callback.fixture';

test('any', () => {
	expectTypeOf(throttle(returnsAny)).toEqualTypeOf<AsyncLimiter<() => any>>();
});

test('boolean', () => {
	expectTypeOf(throttle(returnsBoolean)).toEqualTypeOf<Limiter<() => boolean>>();
});

test('mixed', () => {
	// @ts-expect-error Testing callback that may return a promise
	throttle(returnsMixed);
});

test('never', () => {
	expectTypeOf(throttle(returnsNever)).toEqualTypeOf<Limiter<() => never>>();
	expectTypeOf(throttle(returnsNeverAsync)).toEqualTypeOf<AsyncLimiter<() => Promise<never>>>();
});

test('nested promise', () => {
	expectTypeOf(throttle(async () => new Promise(resolve => resolve(1)))).toEqualTypeOf<
		AsyncLimiter<() => Promise<unknown>>
	>();
});
