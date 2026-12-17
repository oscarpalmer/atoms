import {expectTypeOf, test} from 'vite-plus/test';
import {attempt, attemptFlow, attemptPipe, type Result} from '../../src';
import {returnsAny, returnsBoolean, returnsNever} from '../.fixtures/callback.fixture';

declare function getResult(value: number): Result<number, string>;

const increment = (value: number): number => value + 1;
const incrementAsync = async (value: number): Promise<number> => value + 1;
const stringify = (value: number): string => String(value);

test('flow: asynchronous', () => {
	expectTypeOf(attemptFlow(incrementAsync, stringify)(123)).toEqualTypeOf<
		Promise<Result<string>>
	>();
});

test('flow: synchronous', () => {
	expectTypeOf(attemptFlow(increment, stringify)(123)).toEqualTypeOf<Result<string>>();
	expectTypeOf(attemptFlow(increment, returnsAny)(123)).toEqualTypeOf<Result<any>>();
	expectTypeOf(attemptFlow(increment, returnsBoolean)(123)).toEqualTypeOf<Result<boolean>>();
	expectTypeOf(attemptFlow(increment, returnsNever)(123)).toEqualTypeOf<Result<never>>();

	// Errors are collected from every function, not only the last one
	expectTypeOf(attemptFlow(getResult, stringify)(123)).toEqualTypeOf<
		Result<string, Error | string>
	>();
});

test('pipe: asynchronous', () => {
	expectTypeOf(attemptPipe(123, incrementAsync, stringify)).toEqualTypeOf<
		Promise<Result<string>>
	>();
});

test('pipe: never', () => {
	expectTypeOf(attemptPipe(123, returnsNever)).toEqualTypeOf<Result<never>>();
	expectTypeOf(attemptPipe(attempt(returnsNever))).toEqualTypeOf<Result<never>>();
});

test('pipe: synchronous', () => {
	expectTypeOf(attemptPipe(123, increment, stringify)).toEqualTypeOf<Result<string>>();
	expectTypeOf(attemptPipe(123, returnsAny)).toEqualTypeOf<Result<any>>();
	expectTypeOf(attemptPipe(123, returnsBoolean)).toEqualTypeOf<Result<boolean>>();

	// Errors are collected from every function, not only the last one
	expectTypeOf(attemptPipe(123, getResult, stringify)).toEqualTypeOf<
		Result<string, Error | string>
	>();
});
