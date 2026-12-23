import {expect, test} from 'vite-plus/test';
import {
	collect,
	error,
	isAsyncResult,
	isError,
	isOk,
	isLazy,
	isResult,
	lazy,
	ok,
	parseResult,
	run,
	tap,
	tapError,
	type Result,
} from '../../src';
import {
	RESULT_MESSAGE_COLLECT_ITEM,
	RESULT_MESSAGE_COLLECT_ITEMS,
	RESULT_MESSAGE_TAP,
	RESULT_MESSAGE_TAP_ERROR,
} from '../../src/models/result.model';

test('async: chain', async () => {
	const calls: unknown[] = [];

	const chained = ok(Promise.resolve(1))
		.map(value => value + 1)
		.and(value => ok(value * 2))
		.tap(value => {
			calls.push(value);
		})
		.map(async value => `${value}!`);

	expect(isAsyncResult(chained)).toBe(true);
	expect(await chained).toEqual(ok('4!'));
	expect(calls).toEqual([4]);

	// The settled result decides which callbacks to run, not what the chain started as
	const switched = ok(Promise.resolve(1))
		.and(() => error('failure'))
		.map(() => calls.push('map'))
		.tapError(value => {
			calls.push(value);
		})
		.mapError(value => `${String(value)}!`);

	expect(await switched).toEqual(error('failure!'));
	expect(calls).toEqual([4, 'failure']);

	expect(await switched.or(value => `${value}?`)).toEqual(ok('failure!?'));

	expect(await error(Promise.resolve('failure'))).toEqual(error('failure'));
});

test('async: ignored', async () => {
	const pending = error(new Promise<string>(resolve => setTimeout(() => resolve('failure'), 20)));

	// Rejects before the result has settled, and would fail the run if unhandled
	const ignored = pending.and(Promise.reject(new Error('ignored')));

	expect(await ignored).toEqual(error('failure'));

	const used = ok(Promise.resolve(1)).and(Promise.reject(new Error('used')));

	await expect(used).rejects.toThrow('used');
});

test('async: is', () => {
	for (const value of [
		ok(Promise.resolve(1)),
		error(Promise.resolve(1)),
		ok(1).map(async () => 2),
	]) {
		expect(isAsyncResult(value)).toBe(true);
		expect(isError(value)).toBe(false);
		expect(isOk(value)).toBe(false);
		expect(isResult(value)).toBe(false);
	}

	for (const value of [undefined, null, 1, {}, ok(1), error(1), Promise.resolve(ok(1))]) {
		expect(isAsyncResult(value)).toBe(false);
	}
});

test('async: lazy', async () => {
	let called = 0;

	const chained = ok(1)
		.map(async value => {
			called += 1;

			return value;
		})
		.map(value => {
			called += 1;

			return value + 1;
		})
		.tap(() => {
			called += 1;
		});

	const matched = chained.match(
		value => value,
		() => 0,
	);

	const unwrapped = chained.unwrap();

	expect(isLazy(chained)).toBe(true);
	expect(isLazy(matched)).toBe(true);
	expect(isLazy(unwrapped)).toBe(true);

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(called).toBe(0);

	expect(await chained).toEqual(ok(2));
	expect(await chained).toEqual(ok(2));
	expect(await matched).toBe(2);
	expect(await unwrapped).toBe(2);

	expect(called).toBe(3);
});

test('async: match & unwrap', async () => {
	const e = error(Promise.resolve('failure'));
	const v = ok(Promise.resolve('success'));

	const handlers = {
		error: (value: unknown) => `error: ${String(value)}`,
		ok: (value: unknown) => `ok: ${String(value)}`,
	};

	expect(await e.match(handlers)).toBe('error: failure');
	expect(await v.match(handlers)).toBe('ok: success');
	expect(await e.match(handlers.ok, handlers.error)).toBe('error: failure');
	expect(await v.match(handlers.ok, handlers.error)).toBe('ok: success');

	expect(await v.unwrap()).toBe('success');
	expect(await v.unwrap('fallback')).toBe('success');
	expect(await e.unwrap('fallback')).toBe('fallback');
	expect(await e.unwrap(value => `${value}!`)).toBe('failure!');
	expect(await e.unwrap(undefined)).toBeUndefined();

	await expect(e.unwrap()).rejects.toThrow();
});

test('async: rejected', async () => {
	let called = 0;

	const rejected = ok(Promise.reject(new Error('rejected')));

	expect(await rejected.catch(reason => (reason as Error).message)).toBe('rejected');

	const settled = await ok(Promise.resolve(1)).finally(() => {
		called += 1;
	});

	expect(settled).toEqual(ok(1));
	expect(called).toBe(1);

	const thrown = ok(Promise.resolve(1)).map(() => {
		throw new Error('thrown');
	});

	await expect(thrown).rejects.toThrow('thrown');
});

test('async: started', async () => {
	let asynchronous = 0;
	let synchronous = 0;

	const started = ok(Promise.resolve(1));

	const increment = async () => {
		asynchronous += 1;
	};

	void started.map(() => {
		synchronous += 1;
	});

	// Taps are never deferred
	void started.tap(async () => {
		synchronous += 1;
	});

	const deferred = [
		started.and(lazy(increment)),
		started.map(increment),
		started.match(increment, () => {}),
		started.match({error: () => {}, ok: increment}),
	];

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(asynchronous).toBe(0);
	expect(synchronous).toBe(2);

	await Promise.all(deferred);

	expect(asynchronous).toBe(4);
});

test('collect: array', () => {
	expect(collect([ok(1), ok('two'), ok(undefined)])).toEqual(ok([1, 'two', undefined]));

	expect(collect([ok(1), error('first'), ok(3), error('second')])).toEqual(error('first'));
});

test('collect: empty', () => {
	expect(collect([])).toEqual(ok([]));
	expect(collect({})).toEqual(ok({}));
});

test('collect: invalid', () => {
	for (const value of [undefined, null, 123, 'blah', () => {}, new Map(), new Set()]) {
		expect(() => collect(value as never)).toThrow(RESULT_MESSAGE_COLLECT_ITEMS);
	}

	for (const value of [undefined, null, 123, 'blah', {}, {ok: true}, {ok: false}]) {
		expect(() => collect([ok(1), value] as never)).toThrow(RESULT_MESSAGE_COLLECT_ITEM);

		expect(() => collect({one: ok(1), two: value} as never)).toThrow(RESULT_MESSAGE_COLLECT_ITEM);
	}
});

test('collect: keyed', () => {
	expect(collect({one: ok(1), two: ok('two'), three: ok(undefined)})).toEqual(
		ok({one: 1, two: 'two', three: undefined}),
	);

	expect(collect({one: ok(1), two: error('first'), three: ok(3), four: error('second')})).toEqual(
		error('first'),
	);
});

test('collect: result-like', () => {
	expect(collect([ok(1), {ok: true, value: 'two'}])).toEqual(ok([1, 'two']));
	expect(collect([ok(1), {ok: false, error: 'first'}, error('second')])).toEqual(error('first'));

	expect(collect({one: ok(1), two: {ok: true, value: 'two'}})).toEqual(ok({one: 1, two: 'two'}));
	expect(collect({one: ok(1), two: {ok: false, error: 'first'}})).toEqual(error('first'));
});

test('error', () => {
	const basic = error('basic');

	expect(isError(basic)).toBe(true);
	expect(isOk(basic)).toBe(false);
	expect(isResult(basic)).toBe(true);
	expect(basic.error).toBe('basic');
	expect(basic.ok).toBe(false);
	expect((basic as any).original).toBeUndefined();
	expect((basic as any).value).toBeUndefined();
});

test('error.and & ok.and', async () => {
	const e = error('failure');
	const v = ok('success');

	const next = ok(456);
	const nope = error('nope');

	const eAnd = e.and(123);
	const vAnd = v.and(123);

	expect(eAnd).toBe(e);
	expect(vAnd.ok && vAnd.value).toBe(123);

	expect(e.and(next)).toBe(e);
	expect(v.and(next)).toBe(next);
	expect(v.and(nope)).toBe(nope);

	let called = 0;

	const eCallback = e.and(() => {
		called += 1;

		return 789;
	});

	const vCallback = v.and(value => {
		called += 1;

		return `${value}!`;
	});

	expect(called).toBe(1);
	expect(eCallback).toBe(e);
	expect(vCallback.ok && vCallback.value).toBe('success!');

	expect(v.and(() => next)).toBe(next);
	expect(v.and(() => nope)).toBe(nope);

	const ePromise = e.and(Promise.resolve(123));
	const vPromise = v.and(Promise.resolve(123));

	expect(ePromise).toBe(e);
	expect(isAsyncResult(vPromise)).toBe(true);

	const vPromised = await vPromise;

	expect(vPromised.ok && vPromised.value).toBe(123);

	const vAsync = await v.and(async value => `${value}?`);

	expect(vAsync.ok && vAsync.value).toBe('success?');

	expect(await v.and(Promise.resolve(next))).toBe(next);
	expect(await v.and(async () => nope)).toBe(nope);

	expect(e.and(Promise.reject(new Error('ignored')))).toBe(e);

	await expect(v.and(Promise.reject(new Error('rejected')))).rejects.toThrow('rejected');
});

test('error.clone && ok.clone', () => {
	const firstError = error('first');
	const firstOk = ok('first');

	const clonedError = firstError.clone();
	const clonedOk = firstOk.clone();

	expect(clonedError).not.toBe(firstError);
	expect(clonedError.error).toBe('first');
	expect(clonedError.isError()).toBe(true);
	expect(clonedError.isOk()).toBe(false);
	expect(clonedError.ok).toBe(false);

	expect(clonedOk).not.toBe(firstOk);
	expect(clonedOk.isError()).toBe(false);
	expect(clonedOk.isOk()).toBe(true);
	expect(clonedOk.ok).toBe(true);
	expect(clonedOk.value).toBe('first');
});

test('error.isError & ok.isError', () => {
	const e = error('failure');
	const v = ok('success');

	expect(e.isError()).toBe(true);
	expect(v.isError()).toBe(false);

	expect(e.isError(value => value === 'failure')).toBe(true);
	expect(e.isError(value => value === 'success')).toBe(false);
	expect(v.isError(() => true)).toBe(false);
});

test('error.isOk & ok.isOk', () => {
	const e = error('failure');
	const v = ok('success');

	expect(e.isOk()).toBe(false);
	expect(v.isOk()).toBe(true);

	expect(v.isOk(value => value === 'success')).toBe(true);
	expect(v.isOk(value => value === 'failure')).toBe(false);
	expect(e.isOk(() => true)).toBe(false);
});

test('error.iterator & ok.iterator', async () => {
	const e = error('failure');
	const v = ok('success');

	const eIterator = e[Symbol.iterator]();
	const vIterator = v[Symbol.iterator]();

	const eFirst = eIterator.next();
	const eSecond = eIterator.next();
	const vFirst = vIterator.next();

	expect(eFirst.done).toBe(false);
	expect(eFirst.value).toBe(e);
	expect(eSecond.done).toBe(true);
	expect(eSecond.value).toBeUndefined();

	expect(vFirst.done).toBe(true);
	expect(vFirst.value).toBe('success');

	const eAsyncIterator = e[Symbol.asyncIterator]();
	const vAsyncIterator = ok(Promise.resolve('promised'))[Symbol.asyncIterator]();

	const eAsyncFirst = await eAsyncIterator.next();
	const eAsyncSecond = await eAsyncIterator.next();
	const vAsyncFirst = await vAsyncIterator.next();

	expect(eAsyncFirst.done).toBe(false);
	expect(eAsyncFirst.value).toBe(e);
	expect(eAsyncSecond.done).toBe(true);
	expect(eAsyncSecond.value).toBeUndefined();

	expect(vAsyncFirst.done).toBe(true);
	expect(vAsyncFirst.value).toBe('promised');

	expect(
		run(function* () {
			const value = yield* v;

			return `${value}!`;
		}),
	).toBe('success!');

	await expect(
		run(async function* () {
			const value = yield* ok(Promise.resolve('promised'));

			return `${value}!`;
		}),
	).resolves.toBe('promised!');
});

test('error.map & ok.map', async () => {
	const e = error('failure');
	const v = ok('success');

	let called = 0;

	const eMapped = e.map(() => {
		called += 1;

		return 123;
	});

	const vMapped = v.map(value => {
		called += 1;

		return value.length;
	});

	expect(called).toBe(1);
	expect(eMapped).toBe(e);
	expect(vMapped.ok && vMapped.value).toBe(7);

	const nope = error('nope');
	const nested = v.map(() => nope);

	expect(nested.ok && nested.value).toBe(nope);

	const plain = v.map(123 as never);

	expect(plain.ok && plain.value).toBe(123);

	const vPromise = v.map(async value => value.toUpperCase());

	expect(isLazy(vPromise)).toBe(true);

	const vPromised = await vPromise;

	expect(vPromised.ok && vPromised.value).toBe('SUCCESS');

	expect(e.map(async () => 123)).toBe(e);
	expect(e.map(Promise.reject(new Error('ignored')) as never)).toBe(e);

	await expect(
		v.map(async () => {
			throw new Error('rejected');
		}),
	).rejects.toThrow('rejected');
});

test('error.mapError & ok.mapError', async () => {
	const e = error('failure');
	const v = ok('success');

	let called = 0;

	const eMapped = e.mapError(value => {
		called += 1;

		return value.length;
	});

	const vMapped = v.mapError(() => {
		called += 1;

		return 123;
	});

	expect(called).toBe(1);
	expect(eMapped.ok).toBe(false);
	expect(eMapped.error).toBe(7);
	expect(vMapped).toBe(v);

	const next = ok('next');
	const nested = e.mapError(() => next);

	expect(nested.ok).toBe(false);
	expect(nested.error).toBe(next);

	const plain = e.mapError(123 as never);

	expect(plain.ok).toBe(false);
	expect(plain.error).toBe(123);

	const ePromise = e.mapError(async value => value.toUpperCase());

	expect(isLazy(ePromise)).toBe(true);

	const ePromised = await ePromise;

	expect(ePromised.ok).toBe(false);
	expect(ePromised.error).toBe('FAILURE');

	expect(v.mapError(async () => 123)).toBe(v);
	expect(v.mapError(Promise.reject(new Error('ignored')) as never)).toBe(v);

	await expect(
		e.mapError(async () => {
			throw new Error('rejected');
		}),
	).rejects.toThrow('rejected');
});

test('error.match & ok.match', async () => {
	const e = error('failure');
	const v = ok('success');

	const handler = {
		error(value: string) {
			return `${value}!`;
		},
		ok(value: string) {
			return `${value}?`;
		},
	};

	expect(e.match(handler)).toBe('failure!');
	expect(v.match(handler)).toBe('success?');

	expect(e.match(handler.ok, handler.error)).toBe('failure!');
	expect(v.match(handler.ok, handler.error)).toBe('success?');

	const eAsync = e.match(
		() => 0,
		async value => value.length,
	);

	const vAsync = v.match(
		async value => value.length,
		() => 0,
	);

	expect(isLazy(eAsync)).toBe(true);
	expect(isLazy(vAsync)).toBe(true);

	expect(await eAsync).toBe(7);
	expect(await vAsync).toBe(7);

	expect(() => e.match('blah' as never, 'blah' as never)).toThrow(TypeError);
	expect(() => v.match('blah' as never, 'blah' as never)).toThrow(TypeError);
});

test('error.or & ok.or', async () => {
	const e = error('failure');
	const v = ok('success');

	const next = ok(456);
	const nope = error('nope');

	const eOr = e.or(123);
	const vOr = v.or(123);

	expect(eOr.ok && eOr.value).toBe(123);
	expect(vOr).toBe(v);

	expect(e.or(next)).toBe(next);
	expect(e.or(nope)).toBe(nope);
	expect(v.or(next)).toBe(v);

	let called = 0;

	const eCallback = e.or(value => {
		called += 1;

		return `${value}!`;
	});

	const vCallback = v.or(() => {
		called += 1;

		return 789;
	});

	expect(called).toBe(1);
	expect(eCallback.ok && eCallback.value).toBe('failure!');
	expect(vCallback).toBe(v);

	expect(e.or(() => next)).toBe(next);
	expect(e.or(() => nope)).toBe(nope);

	const ePromise = e.or(Promise.resolve(123));
	const vPromise = v.or(Promise.resolve(123));

	expect(isAsyncResult(ePromise)).toBe(true);
	expect(vPromise).toBe(v);

	const ePromised = await ePromise;

	expect(ePromised.ok && ePromised.value).toBe(123);

	const eAsync = await e.or(async value => `${value}?`);

	expect(eAsync.ok && eAsync.value).toBe('failure?');

	expect(await e.or(Promise.resolve(next))).toBe(next);
	expect(await e.or(async () => nope)).toBe(nope);

	expect(v.or(Promise.reject(new Error('ignored')))).toBe(v);

	await expect(e.or(Promise.reject(new Error('rejected')))).rejects.toThrow('rejected');
});

test('error.tap & ok.tap', async () => {
	const e: Result<string, string> = error('failure');
	const v: Result<string, string> = ok('success');

	const calls: string[] = [];

	const onError = (value: string) => {
		calls.push(`error: ${value}`);
	};

	const onOk = (value: string) => {
		calls.push(`ok: ${value}`);
	};

	// A single callback is only for ok results
	expect(e.tap(onOk)).toBe(e);
	expect(calls).toEqual([]);

	expect(v.tap(onOk)).toBe(v);
	expect(calls).toEqual(['ok: success']);

	expect(e.tap(onOk, onError)).toBe(e);
	expect(v.tap(onOk, onError)).toBe(v);
	expect(calls).toEqual(['ok: success', 'error: failure', 'ok: success']);

	// The returned value is ignored
	expect(v.tap(() => ok('other'))).toBe(v);

	expect(e.tap('blah' as never, 'blah' as never)).toBe(e);
	expect(v.tap('blah' as never, 'blah' as never)).toBe(v);

	const ePromise = e.tap(onOk, async () => 123);
	const vPromise = v.tap(async () => 123);

	expect(isAsyncResult(ePromise)).toBe(true);
	expect(isAsyncResult(vPromise)).toBe(true);

	expect(await ePromise).toBe(e);
	expect(await vPromise).toBe(v);

	expect(e.tap(async () => 123)).toBe(e);
	expect(v.tap(onOk, async () => 123)).toBe(v);

	expect(() =>
		v.tap(() => {
			throw new Error('thrown');
		}),
	).toThrow('thrown');

	await expect(
		v.tap(async () => {
			throw new Error('rejected');
		}),
	).rejects.toThrow('rejected');
});

test('error.tapError & ok.tapError', async () => {
	const e: Result<string, string> = error('failure');
	const v: Result<string, string> = ok('success');

	const calls: string[] = [];

	const onError = (value: string) => {
		calls.push(value);
	};

	expect(e.tapError(onError)).toBe(e);
	expect(v.tapError(onError)).toBe(v);
	expect(calls).toEqual(['failure']);

	// The returned value is ignored
	expect(e.tapError(() => error('other'))).toBe(e);

	expect(e.tapError('blah' as never)).toBe(e);
	expect(v.tapError('blah' as never)).toBe(v);

	const ePromise = e.tapError(async () => 123);

	expect(isAsyncResult(ePromise)).toBe(true);
	expect(await ePromise).toBe(e);

	expect(v.tapError(async () => 123)).toBe(v);

	expect(() =>
		e.tapError(() => {
			throw new Error('thrown');
		}),
	).toThrow('thrown');

	await expect(
		e.tapError(async () => {
			throw new Error('rejected');
		}),
	).rejects.toThrow('rejected');
});

test('error.toJSON & ok.toJSON', () => {
	function roundTrip(result: unknown): unknown {
		return JSON.parse(JSON.stringify(result));
	}

	expect(ok(123).toJSON()).toEqual({ok: true, value: 123});
	expect(error('failure').toJSON()).toEqual({ok: false, error: 'failure'});

	// `undefined` becomes `null`, so the property survives serialization
	expect(roundTrip(ok(undefined))).toStrictEqual({ok: true, value: null});
	expect(roundTrip(error(undefined))).toStrictEqual({ok: false, error: null});

	expect(roundTrip(ok(error('nested')))).toStrictEqual({
		ok: true,
		value: {ok: false, error: 'nested'},
	});

	expect(parseResult(roundTrip(ok(123)))).toEqual(ok(123));
	expect(parseResult(roundTrip(error('failure')))).toEqual(error('failure'));
	expect(parseResult(roundTrip(ok(undefined)))).toEqual(ok(null));
	expect(parseResult(roundTrip(error(undefined)))).toEqual(error(null));

	expect(roundTrip(error(new TypeError('failure')))).toStrictEqual({
		ok: false,
		error: {message: 'failure', name: 'TypeError'},
	});

	expect(roundTrip(error(new Error('outer', {cause: new Error('inner')})))).toStrictEqual({
		ok: false,
		error: {cause: {message: 'inner', name: 'Error'}, message: 'outer', name: 'Error'},
	});

	// Circular causes are cut off
	const first = new Error('first');
	const second = new Error('second', {cause: first});

	first.cause = second;

	expect(roundTrip(error(first))).toStrictEqual({
		ok: false,
		error: {cause: {message: 'second', name: 'Error'}, message: 'first', name: 'Error'},
	});

	// A non-error with `toJSON` is converted too, without needing `JSON.stringify`
	expect(error({toJSON: () => 'converted'}).toJSON()).toEqual({ok: false, error: 'converted'});

	// An error's own `toJSON` takes precedence
	class CustomError extends Error {
		toJSON() {
			return {custom: this.message};
		}
	}

	expect(error(new CustomError('failure')).toJSON()).toEqual({
		ok: false,
		error: {custom: 'failure'},
	});

	expect(roundTrip(error(new Error('outer', {cause: new CustomError('inner')})))).toStrictEqual({
		ok: false,
		error: {cause: {custom: 'inner'}, message: 'outer', name: 'Error'},
	});
});

test('error.unwrap & ok.unwrap', () => {
	const e = error('failure');
	const v = ok('success');

	expect(v.unwrap()).toBe('success');
	expect(v.unwrap('fallback')).toBe('success');
	expect(v.unwrap(() => 'fallback')).toBe('success');

	expect(e.unwrap('fallback')).toBe('fallback');
	expect(e.unwrap(value => `${value}!`)).toBe('failure!');
	expect(e.unwrap(undefined)).toBeUndefined();

	expect(() => e.unwrap()).toThrow();

	const original = new Error('original');

	let thrown: unknown;

	try {
		e.unwrap();
	} catch (caught) {
		thrown = caught;
	}

	expect(thrown).toBeInstanceOf(Error);
	expect((thrown as Error).cause).toBe('failure');

	try {
		error(original).unwrap();
	} catch (caught) {
		thrown = caught;
	}

	expect(thrown).toBe(original);
});

test('lazy', async () => {
	let called = 0;

	const create = (value: number) =>
		lazy(async () => {
			called += 1;

			return value;
		});

	const e = error(0);
	const v = ok(0);

	// Ignored lazy promises are never started
	expect(e.and(create(1))).toBe(e);
	expect(v.or(create(2))).toBe(v);

	const vAnd = v.and(create(3));

	const eOr = e.or(async () => {
		called += 1;

		return 4;
	});

	const vMap = v.map(async () => {
		called += 1;

		return 5;
	});

	const eMapError = e.mapError(async () => {
		called += 1;

		return 6;
	});

	const vReturned = v.map(() => create(7));

	const vMatch = v.match(
		async () => {
			called += 1;

			return 8;
		},
		() => 0,
	);

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(called).toBe(0);

	expect(await vAnd).toEqual(ok(3));
	expect(await eOr).toEqual(ok(4));
	expect(await vMap).toEqual(ok(5));
	expect(await eMapError).toEqual(error(6));
	expect(await vReturned).toEqual(ok(7));
	expect(await vMatch).toBe(8);

	expect(called).toBe(6);

	// Taps are executed immediately, and start returned lazy promises
	let tapped = 0;

	const vTap = v.tap(async () => {
		tapped += 1;
	});

	const eTapError = e.tapError(async () => {
		tapped += 1;
	});

	const vTapReturned = v.tap(() => create(9));

	expect(tapped).toBe(2);

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(called).toBe(7);

	expect(await vTap).toBe(v);
	expect(await eTapError).toBe(e);
	expect(await vTapReturned).toBe(v);
});

test('ok', () => {
	const item = ok('success');

	expect(isOk(item)).toBe(true);
	expect(isError(item)).toBe(false);
	expect(isResult(item)).toBe(true);
	expect(ok.is(item)).toBe(true);
	expect(error.is(item)).toBe(false);
	expect(item.ok).toBe(true);
	expect(item.value).toBe('success');
});

test('tap', async () => {
	const e: Result<string, string> = error('failure');
	const v: Result<string, string> = ok('success');

	const calls: string[] = [];

	const onError = (value: string) => {
		calls.push(`error: ${value}`);
	};

	const onOk = (value: string) => {
		calls.push(`ok: ${value}`);
	};

	expect(tap(e, onOk)).toBe(e);
	expect(tap(v, onOk)).toBe(v);
	expect(tap(e, onOk, onError)).toBe(e);
	expect(tap(v, onOk, onError)).toBe(v);
	expect(calls).toEqual(['ok: success', 'error: failure', 'ok: success']);

	expect(await tap(e, onOk, async () => 123)).toBe(e);
	expect(await tap(v, async () => 123)).toBe(v);

	calls.length = 0;

	const tappedError = tap({ok: false, error: 'failure'}, onOk, onError);
	const tappedOk = tap({ok: true, value: 'success'}, onOk, onError);

	expect(isResult(tappedError)).toBe(true);
	expect(isResult(tappedOk)).toBe(true);
	expect(tappedError).toEqual(e);
	expect(tappedOk).toEqual(v);
	expect(calls).toEqual(['error: failure', 'ok: success']);

	const mapped = tap({ok: true, value: 1}, async () => 123).map(value => value + 1);

	expect(await mapped).toEqual(ok(2));

	const promised = {ok: true, value: Promise.resolve(1)};

	for (const value of [undefined, null, 123, 'blah', {}, {ok: true}, promised]) {
		expect(() => tap(value as never, onOk)).toThrow(RESULT_MESSAGE_TAP);
	}
});

test('tapError', async () => {
	const e: Result<string, string> = error('failure');
	const v: Result<string, string> = ok('success');

	const calls: string[] = [];

	const onError = (value: string) => {
		calls.push(value);
	};

	expect(tapError(e, onError)).toBe(e);
	expect(tapError(v, onError)).toBe(v);
	expect(calls).toEqual(['failure']);

	expect(await tapError(e, async () => 123)).toBe(e);

	const tappedError = tapError({ok: false, error: 'plain'}, onError);
	const tappedOk = tapError({ok: true, value: 'success'}, onError);

	expect(isResult(tappedError)).toBe(true);
	expect(isResult(tappedOk)).toBe(true);
	expect(tappedError).toEqual(error('plain'));
	expect(tappedOk).toEqual(v);
	expect(calls).toEqual(['failure', 'plain']);

	const promised = {ok: true, value: Promise.resolve(1)};

	for (const value of [undefined, null, 123, 'blah', {}, {ok: false}, promised]) {
		expect(() => tapError(value as never, onError)).toThrow(RESULT_MESSAGE_TAP_ERROR);
	}
});

test('thenables', async () => {
	// Foreign thenable: `then` returns nothing, so the result must be wrapped
	function thenable<Value>(value: Value): PromiseLike<Value> {
		return {
			// Testing thenable behavior
			// oxlint-disable-next-line unicorn/no-thenable
			then(resolve: (value: Value) => void): never {
				resolve(value);

				return undefined as never;
			},
		} as never;
	}

	const mapped = await ok(1).map(() => thenable(2));

	expect(mapped).toEqual(ok(2));

	const chained = await ok(1).and(() => thenable(3));

	expect(chained).toEqual(ok(3));

	const recovered = await error('nope').or(() => thenable(4));

	expect(recovered).toEqual(ok(4));

	const mappedError = await error('nope').mapError(() => thenable('mapped'));

	expect(mappedError).toEqual(error('mapped'));

	const failure = error('nope');
	const success = ok(1);

	expect(await success.tap(() => thenable(5))).toBe(success);
	expect(await failure.tapError(() => thenable(6))).toBe(failure);

	// Ignored thenables are swallowed
	const ignored = error('nope').map(() => Promise.reject(new Error('Test error')));

	expect(ignored).toEqual(error('nope'));

	const throws = {
		// Testing thenable behavior
		// oxlint-disable-next-line unicorn/no-thenable
		then() {
			throw new Error('thrown');
		},
	};

	expect(failure.map(throws as never)).toBe(failure);
	expect(failure.map(thenable(Promise.reject(new Error('nested'))) as never)).toBe(failure);

	await new Promise(resolve => setTimeout(resolve, 10));
});
