import {expectTypeOf, test} from 'vite-plus/test';
import {flow, pipe, type Result} from '../../src';
import {
	returnsAny,
	returnsBoolean,
	returnsMixed,
	returnsNever,
} from '../.fixtures/callback.fixture';

declare function getResult(value: number): Result<number, RangeError>;

const increment = (value: number): number => value + 1;
const incrementAsync = async (value: number): Promise<number> => value + 1;
const stringify = (value: number): string => String(value);

test('flow: asynchronous', () => {
	const first = flow(incrementAsync, stringify);
	const middle = flow(increment, incrementAsync, stringify);

	expectTypeOf(first).parameters.toEqualTypeOf<[value: number]>();
	expectTypeOf(first(123)).toEqualTypeOf<Promise<string>>();
	expectTypeOf(middle(123)).toEqualTypeOf<Promise<string>>();
});

test('flow: synchronous', () => {
	const basic = flow(increment, stringify);

	expectTypeOf(basic).parameters.toEqualTypeOf<[value: number]>();
	expectTypeOf(basic(123)).toEqualTypeOf<string>();
	expectTypeOf(flow(getResult, stringify)(123)).toEqualTypeOf<string>();
	expectTypeOf(flow(increment, returnsAny)(123)).toEqualTypeOf<any>();
	expectTypeOf(flow(increment, returnsBoolean)(123)).toEqualTypeOf<boolean>();
	expectTypeOf(flow(increment, returnsNever)(123)).toEqualTypeOf<never>();
});

test('pipe: asynchronous', () => {
	expectTypeOf(pipe(123, incrementAsync, stringify)).toEqualTypeOf<Promise<string>>();
	expectTypeOf(pipe(123, returnsMixed)).toEqualTypeOf<Promise<number>>();
	expectTypeOf(pipe(Promise.resolve(123), stringify)).toEqualTypeOf<Promise<string>>();
});

test('pipe: synchronous', () => {
	expectTypeOf(pipe(123, increment, stringify)).toEqualTypeOf<string>();
	expectTypeOf(pipe(() => 123, stringify)).toEqualTypeOf<string>();
	expectTypeOf(pipe(getResult(123), stringify)).toEqualTypeOf<string>();
	expectTypeOf(pipe(123, returnsAny)).toEqualTypeOf<any>();
	expectTypeOf(pipe(123, returnsBoolean)).toEqualTypeOf<boolean>();
	expectTypeOf(pipe(123, returnsNever)).toEqualTypeOf<never>();
});

test('tap', () => {
	const tappedFlow = flow(
		increment,
		flow.tap(value => {
			expectTypeOf(value).toEqualTypeOf<number>();
		}),
		stringify,
	);

	const tappedPipe = pipe(
		123,
		pipe.tap(value => {
			expectTypeOf(value).toEqualTypeOf<number>();
		}),
	);

	expectTypeOf(tappedFlow(123)).toEqualTypeOf<string>();
	expectTypeOf(tappedPipe).toEqualTypeOf<number>();
	expectTypeOf(flow(increment, flow.tap(incrementAsync))(123)).toEqualTypeOf<number>();
	expectTypeOf(pipe(123, pipe.tap(incrementAsync), stringify)).toEqualTypeOf<string>();
	expectTypeOf(pipe(123, incrementAsync, pipe.tap(stringify))).toEqualTypeOf<Promise<number>>();
});
