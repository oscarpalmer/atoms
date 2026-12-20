import {expect, test} from 'vite-plus/test';
import {type FulfilledPromise, lazy, type RejectedPromise, settle} from '../../src';

test('abort', () =>
	new Promise<void>(done => {
		const first = new AbortController();
		const second = new AbortController();
		const third = new AbortController();
		const fourth = new AbortController();

		const errors = {
			first: undefined,
			second: undefined,
			third: undefined,
			fourth: undefined,
		} as Record<string, string | undefined>;

		const values = {
			first: undefined,
			second: undefined,
			third: undefined,
			fourth: undefined,
		} as Record<string, unknown>;

		void settle(
			[
				new Promise<number>(resolve => setTimeout(() => resolve(1), 200)),
				() => new Promise<number>(resolve => setTimeout(() => resolve(2), 200)),
				new Promise<number>(resolve => setTimeout(() => resolve(3), 200)),
			],
			{
				signal: first.signal,
				strategy: 'bail',
			},
		)
			.then(value => {
				values.first = value;
			})
			.catch(error => {
				errors.first = error;
			});

		second.abort('Already aborted second!');

		void settle(
			[
				new Promise<number>(resolve => setTimeout(() => resolve(1), 200)),
				new Promise<number>(resolve => setTimeout(() => resolve(2), 200)),
				new Promise<number>(resolve => setTimeout(() => resolve(3), 200)),
			],
			{
				signal: second.signal,
			},
		)
			.then(value => {
				values.second = value;
			})
			.catch(error => {
				errors.second = error;
			});

		void settle(
			[
				new Promise<number>(resolve => setTimeout(() => resolve(1), 200)),
				new Promise<number>(resolve => setTimeout(() => resolve(2), 200)),
				new Promise<number>(resolve => setTimeout(() => resolve(3), 200)),
			],
			third.signal,
		)
			.then(value => {
				values.third = value;
			})
			.catch(error => {
				errors.third = error;
			});

		setTimeout(() => {
			first.abort('Aborted first during!');
			third.abort('Aborted third during!');
		}, 100);

		fourth.abort('Aborted fourth during!');

		void settle(
			[
				new Promise<number>(resolve => setTimeout(() => resolve(1), 200)),
				new Promise<number>(resolve => setTimeout(() => resolve(2), 200)),
				new Promise<number>(resolve => setTimeout(() => resolve(3), 200)),
			],
			fourth.signal,
		)
			.then(value => {
				values.fourth = value;
			})
			.catch(error => {
				errors.fourth = error;
			});

		setTimeout(() => {
			expect(errors.first).toBe('Aborted first during!');
			expect(errors.second).toBe('Already aborted second!');
			expect(errors.third).toBe('Aborted third during!');
			expect(errors.fourth).toBe('Aborted fourth during!');

			expect(values.first).toBeUndefined();
			expect(values.second).toBeUndefined();
			expect(values.third).toBeUndefined();
			expect(values.fourth).toBeUndefined();

			done();
		}, 300);
	}));

test('abort: callbacks', async () => {
	for (const strategy of ['bail', 'complete'] as const) {
		const controller = new AbortController();
		const signals: AbortSignal[] = [];

		const callback = (signal: AbortSignal) => {
			signals.push(signal);

			return new Promise<void>(() => {});
		};

		const promised = settle([callback, callback], {strategy, signal: controller.signal} as never);

		expect(signals.length).toBe(2);
		expect(signals[0]).toBeInstanceOf(AbortSignal);
		expect(signals[0]).toBe(signals[1]);
		expect(signals[0].aborted).toBe(false);

		controller.abort('Aborted!');

		expect(signals[0].aborted).toBe(true);

		await expect(promised).rejects.toBe('Aborted!');
	}
});

test('abort: callbacks, reason', async () => {
	const controller = new AbortController();

	let received: AbortSignal | undefined;

	const promised = settle(
		[
			(signal: AbortSignal) => {
				received = signal;

				return new Promise<void>(() => {});
			},
		],
		controller.signal,
	);

	controller.abort('Aborted!');

	await expect(promised).rejects.toBe('Aborted!');

	expect(received?.reason).toBe('Aborted!');
});

test('abort: callbacks, rejected', async () => {
	const error = new Error('Nope!');

	for (const strategy of ['bail', 'complete'] as const) {
		let received: AbortSignal | undefined;

		const promised = settle(
			{
				one: (signal: AbortSignal) => {
					received = signal;

					return new Promise<number>(resolve => setTimeout(() => resolve(1), 25));
				},
				two: () => Promise.reject(error),
			},
			strategy as never,
		);

		if (strategy === 'bail') {
			await expect(promised).rejects.toBe(error);

			expect(received?.aborted).toBe(true);
			expect(received?.reason).toBe(error);
		} else {
			expect(await promised).toEqual({
				one: {status: 'fulfilled', value: 1},
				two: {status: 'rejected', reason: error},
			});

			expect(received?.aborted).toBe(false);
		}
	}
});

test('abort: callbacks, settled', async () => {
	for (const strategy of ['bail', 'complete'] as const) {
		const controller = new AbortController();

		let received: AbortSignal | undefined;

		await settle(
			[
				(signal: AbortSignal) => {
					received = signal;

					return Promise.resolve(1);
				},
			],
			{strategy, signal: controller.signal} as never,
		);

		controller.abort('Aborted after!');

		expect(received?.aborted).toBe(false);
	}
});

test('abort: callbacks, starting', async () => {
	for (const strategy of ['bail', 'complete'] as const) {
		const controller = new AbortController();

		let received: AbortSignal | undefined;

		const promised = settle(
			[
				(signal: AbortSignal) => {
					received = signal;

					controller.abort('Aborted!');

					return Promise.resolve(1);
				},
				() => Promise.reject(new Error('Nope!')),
			],
			{strategy, signal: controller.signal} as never,
		);

		await expect(promised).rejects.toBe('Aborted!');

		expect(received?.aborted).toBe(true);
		expect(received?.reason).toBe('Aborted!');
	}
});

test('bail', () =>
	new Promise<void>(done => {
		const errors: unknown[] = [];
		const values: unknown[] = [];

		void settle(
			[new Promise<number>(resolve => resolve(1)), new Promise<string>(resolve => resolve('2'))],
			'bail',
		)
			.then(results => {
				errors.push(undefined);
				values.push(results);
			})
			.catch(error => {
				errors.push(error);
				values.push(undefined);
			});

		void settle(
			[
				new Promise<number>(resolve => resolve(1)),
				() => new Promise<string>(resolve => resolve('2')),
				new Promise<boolean>((_, reject) => reject(new Error('Nope!'))),
			],
			'bail',
		)
			.then(results => {
				errors.push(undefined);
				values.push(results);
			})
			.catch(error => {
				errors.push(error);
				values.push(undefined);
			});

		setTimeout(() => {
			expect(errors.length).toBe(2);
			expect(values.length).toBe(2);

			expect(errors[0]).toBeUndefined();
			expect(errors[1]).toBeInstanceOf(Error);
			expect((errors[1] as Error).message).toBe('Nope!');

			expect(values[0]).toEqual([1, '2']);
			expect(values[1]).toBeUndefined();

			done();
		}, 500);
	}));

test('concurrency', async () => {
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

	expect(await settle(callbacks, {concurrency: 2, strategy: 'bail'})).toEqual([0, 1, 2, 3, 4]);
	expect(peak).toBe(2);

	for (const concurrency of [undefined, 0, -1, Number.NaN, 'blah' as never]) {
		peak = 0;

		expect(await settle(callbacks, {concurrency, strategy: 'bail'})).toEqual([0, 1, 2, 3, 4]);
		expect(peak).toBe(5);
	}
});

test('concurrency: abort', async () => {
	const controller = new AbortController();

	let started = 0;

	const callback = (signal: AbortSignal) => {
		started += 1;

		return new Promise<void>((_, reject) => {
			signal.addEventListener('abort', () => reject(signal.reason));
		});
	};

	const promised = settle([callback, callback, callback], {
		concurrency: 1,
		signal: controller.signal,
	});

	controller.abort('Aborted!');

	await expect(promised).rejects.toBe('Aborted!');

	await new Promise(resolve => setTimeout(resolve, 25));

	expect(started).toBe(1);
});

test('concurrency: bail', async () => {
	const error = new Error('Nope!');

	let started = 0;

	const callback = () => {
		started += 1;

		return started === 2 ? Promise.reject(error) : Promise.resolve(started);
	};

	await expect(
		settle([callback, callback, callback, callback], {concurrency: 1, strategy: 'bail'}),
	).rejects.toBe(error);

	await new Promise(resolve => setTimeout(resolve, 25));

	expect(started).toBe(2);
});

test('concurrency: large', async () => {
	const length = 50_000;

	const callbacks = Array.from({length}, (_, index) => () => Promise.resolve(index));

	for (const concurrency of [undefined, 1, 100]) {
		const values = await settle(callbacks, {concurrency, strategy: 'bail'});

		expect(values.length).toBe(length);
		expect(values[0]).toBe(0);
		expect(values[length - 1]).toBe(length - 1);
	}
});

test('concurrency: lazy promises', async () => {
	const delays = [30, 5, 20, 10, 15];

	let peak = 0;
	let running = 0;

	const lazies = delays.map((delay, index) =>
		lazy(async () => {
			running += 1;
			peak = Math.max(peak, running);

			await new Promise(resolve => setTimeout(resolve, delay));

			running -= 1;

			return index;
		}),
	);

	expect(await settle(lazies, {concurrency: 2, strategy: 'bail'})).toEqual([0, 1, 2, 3, 4]);
	expect(peak).toBe(2);

	const controller = new AbortController();

	let started = 0;

	const pending = () =>
		lazy(async () => {
			started += 1;

			return new Promise<void>(() => {});
		});

	const promised = settle([pending(), pending(), pending()], {
		concurrency: 1,
		signal: controller.signal,
	});

	controller.abort('Aborted!');

	await expect(promised).rejects.toBe('Aborted!');

	await new Promise(resolve => setTimeout(resolve, 25));

	// Queued lazy promises are never started after aborting
	expect(started).toBe(1);
});

test('concurrency: started promises', async () => {
	const error = new Error('Nope!');

	let settled = false;

	const callback = async () => {
		await new Promise(resolve => setTimeout(resolve, 50));

		settled = true;

		return 1;
	};

	// Rejections of already started promises should be handled while callbacks are still running
	await expect(
		settle([callback, callback, Promise.reject(error)], {concurrency: 1, strategy: 'bail'}),
	).rejects.toBe(error);

	expect(settled).toBe(false);

	expect(await settle([callback, callback, Promise.reject(error)], {concurrency: 1})).toEqual([
		{status: 'fulfilled', value: 1},
		{status: 'fulfilled', value: 1},
		{status: 'rejected', reason: error},
	]);
});

test('empty', async () => {
	expect(await settle([])).toEqual([]);
	expect(await settle({})).toEqual({});
});

test('error', () =>
	new Promise<void>(done => {
		const values = [undefined, null, true, 1, 'string', () => {}, new Map(), new Set()];

		const {length} = values;

		const empty = {
			errors: 0,
			successes: 0,
		};

		const type = {
			errors: 0,
			successes: 0,
		};

		for (let index = 0; index < length; index += 1) {
			settle(values[index] as never)
				.then(() => {
					type.successes += 1;
				})
				.catch(() => {
					type.errors += 1;
				});

			settle([values[index]] as never)
				.then(() => {
					empty.successes += 1;
				})
				.catch(() => {
					empty.errors += 1;
				});
		}

		setTimeout(() => {
			expect(empty).toEqual({errors: 0, successes: 8});
			expect(type).toEqual({errors: 8, successes: 0});

			done();
		}, 25);
	}));

test('keyed', () =>
	new Promise<void>(done => {
		const keyed = {
			one: new Promise<number>(resolve => resolve(1)),
			two: new Promise<string>(resolve => resolve('2')),
			three: new Promise<boolean>((_, reject) => reject(new Error('Nope!'))),
		};

		void settle(keyed).then(results => {
			const {one, two, three} = results;

			expect(one.status).toBe('fulfilled');
			expect((one as FulfilledPromise<unknown>).value).toBe(1);

			expect(two.status).toBe('fulfilled');
			expect((two as FulfilledPromise<unknown>).value).toBe('2');

			expect(three.status).toBe('rejected');
			expect((three as RejectedPromise).reason).toEqual(new Error('Nope!'));
		});

		setTimeout(() => {
			done();
		}, 25);
	}));

test('relaxed', () =>
	new Promise<void>(done => {
		const errors: unknown[] = [undefined, undefined];
		const values: unknown[] = [undefined, undefined];

		void settle([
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

		void settle([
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
			expect(errors.length).toBe(2);
			expect(values.length).toBe(2);

			expect(errors[0]).toBeUndefined();
			expect(errors[1]).toBeUndefined();

			expect(values[0]).toEqual([
				{status: 'fulfilled', value: 1},
				{status: 'fulfilled', value: '2'},
				{status: 'rejected', reason: new Error('Nope!')},
			]);

			expect(values[1]).toEqual([
				{status: 'fulfilled', value: 1},
				{status: 'fulfilled', value: '2'},
				{status: 'rejected', reason: new Error('Nope!')},
				{status: 'fulfilled', value: [1n, 2n]},
			]);

			done();
		}, 500);
	}));

test('throwing callbacks', async () => {
	const error = new Error('Thrown!');

	const throws = (): Promise<number> => {
		throw error;
	};

	expect(await settle([throws, Promise.resolve(1)])).toEqual([
		{status: 'rejected', reason: error},
		{status: 'fulfilled', value: 1},
	]);

	await expect(settle([throws, Promise.resolve(1)], 'bail')).rejects.toBe(error);
});
