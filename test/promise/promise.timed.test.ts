import {expect, test} from 'vite-plus/test';
import {attempt, error, lazy, ok, TimedError, timed} from '../../src';
import {PROMISE_MESSAGE_TIMED, PROMISE_MESSAGE_TIMEOUT} from '../../src/models/promise.model';

test('promise, timed', () =>
	new Promise<void>(done => {
		const errors: unknown[] = [undefined, undefined, undefined, undefined, undefined];
		const values: unknown[] = [undefined, undefined, undefined, undefined, undefined];

		void timed(new Promise(resolve => setTimeout(() => resolve(1), 500)), 1000)
			.then(value => {
				values[0] = value;
			})
			.catch(error => {
				errors[0] = error;
			});

		void timed(new Promise(resolve => setTimeout(() => resolve(2), 500)), -123)
			.then(value => {
				values[1] = value;
			})
			.catch(error => {
				errors[1] = error;
			});

		void timed(new Promise(resolve => setTimeout(() => resolve(3), 500)), 'blah' as never)
			.then(value => {
				values[2] = value;
			})
			.catch(error => {
				errors[2] = error;
			});

		void timed(new Promise(resolve => setTimeout(() => resolve(5), 1000)), 500)
			.then(value => {
				values[3] = value;
			})
			.catch(error => {
				errors[3] = error;
			});

		void timed('blah' as never, 123).catch(error => {
			errors[4] = error;
		});

		setTimeout(() => {
			expect(errors[0]).toBeUndefined();
			expect(errors[1]).toBeUndefined();
			expect(errors[2]).toBeUndefined();

			expect(errors[3]).toBeInstanceOf(TimedError);
			expect((errors[3] as TimedError).message).toBe(PROMISE_MESSAGE_TIMEOUT);

			expect(errors[4]).toBeInstanceOf(TypeError);
			expect((errors[4] as TypeError).message).toBe(PROMISE_MESSAGE_TIMED);

			expect(values[0]).toBe(1);
			expect(values[1]).toBe(2);
			expect(values[2]).toBe(3);
			expect(values[3]).toBeUndefined();
			expect(values[4]).toBeUndefined();

			done();
		}, 1000);
	}));

test('abort', () =>
	new Promise<void>(done => {
		const first = new AbortController();
		const second = new AbortController();

		const start = Date.now();

		const errors: unknown[] = [undefined, undefined, undefined];
		const times: unknown[] = [undefined, undefined, undefined];

		void timed(new Promise(resolve => setTimeout(resolve, 200)), {
			signal: first.signal,
			time: 300,
		})
			.then(() => {
				times[0] = Date.now() - start;
			})
			.catch(error => {
				errors[0] = error;
			});

		second.abort('Already aborted!');

		void timed(new Promise(resolve => setTimeout(resolve, 200)), {
			signal: second.signal,
			time: 300,
		})
			.then(() => {
				times[1] = Date.now() - start;
			})
			.catch(error => {
				errors[1] = error;
			});

		void timed(new Promise(resolve => setTimeout(resolve, 200)), {
			signal: 'blah' as never,
			time: 300,
		})
			.then(() => {
				times[2] = Date.now() - start;
			})
			.catch(error => {
				errors[2] = error;
			});

		setTimeout(() => {
			first.abort('Aborted during!');
		}, 100);

		setTimeout(() => {
			expect(errors[0]).toBe('Aborted during!');
			expect(errors[1]).toBe('Already aborted!');
			expect(errors[2]).toBeUndefined();

			expect(times[0]).toBeUndefined();
			expect(times[1]).toBeUndefined();
			expect(times[2]).toBeGreaterThanOrEqual(150);
			expect(times[2]).toBeLessThanOrEqual(250);

			done();
		}, 500);
	}));

test('asynchronous results', async () => {
	expect(await timed(attempt(Promise.resolve(1)), 50)).toEqual(ok(1));

	let called = 0;

	const fromLazy = timed(
		attempt(async () => {
			called += 1;

			return 2;
		}),
		50,
	);

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(called).toBe(0);
	expect(await fromLazy).toEqual(ok(2));

	const slow = new Promise(resolve => setTimeout(resolve, 50));

	await expect(timed(attempt(slow), 10)).rejects.toBeInstanceOf(TimedError);
});

test('lazy', async () => {
	let called = 0;

	const slow = (time: number) =>
		lazy(async () => {
			called += 1;

			await new Promise(resolve => setTimeout(resolve, time));

			return time;
		});

	const settled = timed(slow(30), 50);
	const timedOut = timed(slow(30), 10);

	// The time limit starts when awaited, so idling for longer than it is fine
	await new Promise(resolve => setTimeout(resolve, 75));

	expect(called).toBe(0);

	expect(await settled).toBe(30);

	await expect(timedOut).rejects.toBeInstanceOf(TimedError);

	expect(called).toBe(2);

	const controller = new AbortController();

	controller.abort('Aborted!');

	await expect(timed(slow(10), {signal: controller.signal, time: 50})).rejects.toBe('Aborted!');

	expect(called).toBe(2);
});

test('TimedError.toJSON', () => {
	function roundTrip(value: unknown): unknown {
		return JSON.parse(JSON.stringify(value));
	}

	const json = {message: PROMISE_MESSAGE_TIMEOUT, name: 'TimedError'};

	expect(roundTrip(new TimedError())).toStrictEqual(json);

	expect(roundTrip(error(new Error('outer', {cause: new TimedError()})))).toStrictEqual({
		ok: false,
		error: {cause: json, message: 'outer', name: 'Error'},
	});
});
