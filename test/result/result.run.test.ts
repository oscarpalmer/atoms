import {expect, test} from 'vite-plus/test';
import {
	attempt,
	error,
	isAsyncResult,
	isError,
	isOk,
	isResult,
	lazy,
	ok,
	type Result,
} from '../../src';

test('asynchronous', async () => {
	const rejected = await attempt(
		async () =>
			new Promise<void>((_, reject) =>
				setTimeout(() => {
					reject(new Error('failure'));
				}, 50),
			),
	);

	const resolved = await attempt(
		async () =>
			new Promise<string>(resolve =>
				setTimeout(() => {
					resolve('success: basic');
				}, 50),
			),
	);

	const resolvedPromise = await attempt(
		new Promise<string>(resolve => {
			setTimeout(() => {
				resolve('success: promise');
			}, 50);
		}),
	);

	expect(isError(rejected)).toBe(true);
	expect(isOk(rejected)).toBe(false);

	expect(isError(resolved)).toBe(false);
	expect(isOk(resolved)).toBe(true);

	expect(isError(resolvedPromise)).toBe(false);
	expect(isOk(resolvedPromise)).toBe(true);

	expect((rejected as any).error).toBeInstanceOf(Error);
	expect((rejected as any).error.message).toBe('failure');
	expect((rejected as any).original).toBeUndefined();
	expect((rejected as any).value).toBeUndefined();

	expect((resolved as any).error).toBeUndefined();
	expect((resolved as any).original).toBeUndefined();
	expect((resolved as any).value).toBe('success: basic');

	expect((resolvedPromise as any).error).toBeUndefined();
	expect((resolvedPromise as any).original).toBeUndefined();
	expect((resolvedPromise as any).value).toBe('success: promise');
});

test('chain', async () => {
	const fromCallback = attempt(async () => 1).map(value => value + 1);
	const fromPromise = attempt(Promise.resolve(1)).map(value => value + 1);

	expect(isAsyncResult(fromCallback)).toBe(true);
	expect(isAsyncResult(fromPromise)).toBe(true);

	expect(await fromCallback).toEqual(ok(2));
	expect(await fromPromise).toEqual(ok(2));

	const rejected = attempt(Promise.reject('failure'), error => `Handled error: ${String(error)}`)
		.map(() => 'mapped')
		.mapError(value => `${value}!`);

	expect(await rejected).toEqual(error('Handled error: failure!'));
	expect(await rejected.unwrap('fallback')).toBe('fallback');
});

test('error', async () =>
	new Promise<void>(async done => {
		const first = attempt(
			() => {
				throw 123;
			},
			error => `Handled error: ${String(error)}`,
		);

		expect(isError(first)).toBe(true);
		expect((first as any).error).toBe('Handled error: 123');

		const second = await attempt(
			async () => {
				throw 456;
			},
			error => `Handled error: ${String(error)}`,
		);

		expect(isError(second)).toBe(true);
		expect((second as any).error).toBe('Handled error: 456');

		const third = await attempt(
			() => Promise.reject(789),
			error => `Handled error: ${String(error)}`,
		);

		expect(isError(third)).toBe(true);
		expect((third as any).error).toBe('Handled error: 789');

		done();
	}));

test('lazy', async () => {
	let called = 0;

	const fromCallback = attempt(async () => {
		called += 1;

		return 'callback';
	});

	const fromLazy = attempt(
		lazy(async () => {
			called += 1;

			return 'lazy';
		}),
	);

	const fromReturned = attempt(() =>
		lazy(async () => {
			called += 1;

			return 'returned';
		}),
	);

	const handled = attempt(
		lazy(async () => {
			called += 1;

			throw 123;
		}),
		error => `Handled error: ${String(error)}`,
	);

	const unhandled = attempt(
		lazy(async () => {
			called += 1;

			throw 456;
		}),
	);

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(called).toBe(0);

	expect(await fromCallback).toEqual(ok('callback'));
	expect(await fromLazy).toEqual(ok('lazy'));
	expect(await fromReturned).toEqual(ok('returned'));
	expect(await handled).toEqual(error('Handled error: 123'));
	expect(await unhandled).toEqual(error(456));

	expect(called).toBe(5);
});

test('multiple: abort', async () => {
	const controller = new AbortController();

	let received: AbortSignal | undefined;

	const promised = attempt(
		[
			new Promise<number>(resolve => setTimeout(() => resolve(1), 200)),
			signal => {
				received = signal;

				return new Promise<number>(resolve => setTimeout(() => resolve(2), 200));
			},
		],
		controller.signal,
	);

	setTimeout(() => {
		controller.abort('Aborted!');
	}, 25);

	await expect(promised).rejects.toBe('Aborted!');

	expect(received?.aborted).toBe(true);
	expect(received?.reason).toBe('Aborted!');
});

test('multiple: aborted', async () => {
	let called = false;

	// Should reject, not throw synchronously
	const promised = attempt(
		[
			() => {
				called = true;
			},
		],
		AbortSignal.abort('Aborted!'),
	);

	expect(promised).toBeInstanceOf(Promise);

	await expect(promised).rejects.toBe('Aborted!');

	expect(called).toBe(false);
});

test('multiple: array', () =>
	new Promise<void>(done => {
		const errors: unknown[] = [];
		const values: Array<Array<Result<unknown>>> = [];

		void attempt([
			new Promise<number>(resolve => resolve(1)),
			new Promise<string>(resolve => resolve('2')),
			new Promise<boolean>((_, reject) => reject(new Error('Nope!'))),
		])
			.then(results => {
				values[0] = results;
			})
			.catch(error => {
				errors[0] = error;
			});

		void attempt([
			new Promise<number>(resolve => resolve(1)),
			new Promise<string>(resolve => resolve('2')),
			new Promise<boolean>((_, reject) => reject(new Error('Nope!'))),
			new Promise<bigint[]>(resolve => resolve([1n, 2n])),
		])
			.then(results => {
				values[1] = results;
			})
			.catch(error => {
				errors[1] = error;
			});

		setTimeout(() => {
			expect(errors.length).toBe(0);
			expect(values.length).toBe(2);

			expect(errors[0]).toBeUndefined();
			expect(errors[1]).toBeUndefined();

			expect(values[0][0].ok && values[0][0].value === 1).toBe(true);
			expect(values[0][1].ok && values[0][1].value === '2').toBe(true);
			expect(values[0][2].ok === false && values[0][2].error?.message === 'Nope!').toBe(true);

			expect(values[1][0].ok && values[1][0].value === 1).toBe(true);
			expect(values[1][1].ok && values[1][1].value === '2').toBe(true);
			expect(values[1][2].ok === false && values[1][2].error?.message === 'Nope!').toBe(true);

			expect(
				values[1][3].ok &&
					Array.isArray(values[1][3].value) &&
					values[1][3].value[0] === 1n &&
					values[1][3].value[1] === 2n,
			).toBe(true);

			done();
		}, 500);
	}));

test('multiple: concurrency', async () => {
	const delays = [30, 5, 20, 10, 15];

	let peak = 0;
	let running = 0;

	const callbacks = delays.map((delay, index) => async () => {
		running += 1;
		peak = Math.max(peak, running);

		await new Promise(resolve => setTimeout(resolve, delay));

		running -= 1;

		return index;
	});

	expect(await attempt(callbacks, {concurrency: 3})).toEqual(delays.map((_, index) => ok(index)));
	expect(peak).toBe(3);
});

test('multiple: empty', async () => {
	const array = attempt([]);
	const keyed = attempt({});

	expect(array).toBeInstanceOf(Promise);
	expect(keyed).toBeInstanceOf(Promise);

	expect(await array).toEqual([]);
	expect(await keyed).toEqual({});
});

test('multiple: keyed', () =>
	new Promise<void>(done => {
		const errors: unknown[] = [];
		const values: Array<Record<string, Result<unknown>>> = [];

		void attempt({
			one: new Promise<number>(resolve => resolve(1)),
			two: new Promise<string>(resolve => resolve('2')),
			three: new Promise<boolean>((_, reject) => reject(new Error('Nope!'))),
		})
			.then(results => {
				values[0] = results;
			})
			.catch(error => {
				errors[0] = error;
			});

		void attempt({
			one: new Promise<number>(resolve => resolve(1)),
			two: new Promise<string>(resolve => resolve('2')),
			three: new Promise<boolean>((_, reject) => reject(new Error('Nope!'))),
			four: new Promise<bigint[]>(resolve => resolve([1n, 2n])),
		})
			.then(results => {
				values[1] = results;
			})
			.catch(error => {
				errors[1] = error;
			});

		setTimeout(() => {
			expect(errors.length).toBe(0);
			expect(values.length).toBe(2);

			expect(errors[0]).toBeUndefined();
			expect(errors[1]).toBeUndefined();

			expect(values[0].one.ok && values[0].one.value === 1).toBe(true);
			expect(values[0].two.ok && values[0].two.value === '2').toBe(true);
			expect(values[0].three.ok === false && values[0].three.error?.message === 'Nope!').toBe(true);

			expect(values[1].one.ok && values[1].one.value === 1).toBe(true);
			expect(values[1].two.ok && values[1].two.value === '2').toBe(true);
			expect(values[1].three.ok === false && values[1].three.error?.message === 'Nope!').toBe(true);

			expect(
				values[1].four.ok &&
					Array.isArray(values[1].four.value) &&
					values[1].four.value[0] === 1n &&
					values[1].four.value[1] === 2n,
			).toBe(true);

			done();
		}, 500);
	}));

test('synchronous', () => {
	const failure = attempt(() => {
		throw new Error('failure');
	});

	const success = attempt(() => 'success');

	expect(isResult(failure)).toBe(true);
	expect(isResult(success)).toBe(true);

	expect(isError(failure)).toBe(true);
	expect(isError(success)).toBe(false);

	expect(isOk(failure)).toBe(false);
	expect(isOk(success)).toBe(true);

	expect((failure as any).error).toBeInstanceOf(Error);
	expect((failure as any).error.message).toBe('failure');
	expect((failure as any).original).toBeUndefined();

	expect((failure as any).value).toBeUndefined();
	expect((success as any).value).toBe('success');

	expect(() => attempt(123 as never)).toThrow();
});

test('thenables', async () => {
	function thenable(then: (resolve: (value: unknown) => void) => void): Promise<unknown> {
		// Testing thenable behavior
		// oxlint-disable-next-line unicorn/no-thenable
		return {then} as never;
	}

	const resolved = attempt(() => thenable(resolve => resolve(123)));

	expect(isAsyncResult(resolved)).toBe(true);
	expect(await resolved).toEqual(ok(123));

	// Plain thenables are not keyed items
	expect(await attempt(thenable(resolve => resolve(123)))).toEqual(ok(123));

	const nested = await attempt(() => thenable(resolve => resolve(Promise.resolve(456))));

	expect(nested).toEqual(ok(456));

	const rejected = await attempt(() =>
		thenable(resolve => resolve(Promise.reject(new Error('nested')))),
	);

	expect(rejected).toEqual(error(new Error('nested')));

	const thrown = await attempt(() =>
		thenable(() => {
			throw new Error('thrown');
		}),
	);

	expect(thrown).toEqual(error(new Error('thrown')));
});
