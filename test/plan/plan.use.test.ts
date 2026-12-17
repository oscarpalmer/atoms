import {expect, test} from 'vite-plus/test';
import {
	attemptRun,
	type Err,
	error,
	fail,
	isAsyncStep,
	isError,
	isOk,
	isStep,
	ok,
	type Ok,
	plan,
	type Result,
	run,
	type Step,
	succeed,
	use,
	useSignal,
} from '../../src';
import {PLAN_MESSAGE_USE_SYNC_ASYNC} from '../../src/models/plan.model';
import {isFixture} from '../.fixtures/is.fixture';
import {getThrown} from '../.fixtures/plan.fixture';
import {TestNotFoundError, TestTimeoutError} from '../.fixtures/result.fixture';

const {length, values} = isFixture;

type TestResult = Result<string, TestNotFoundError | TestTimeoutError>;

const notFound = new TestNotFoundError({id: 123});

const failure = error(notFound) as TestResult;
const success = ok('success') as TestResult;

test('use, async', async () => {
	for (let index = 0; index < length; index += 1) {
		const fn = async function* () {
			const value = values[index];

			const yielded = yield* use(value);

			expect(yielded).toBe(typeof value === 'function' ? value() : value);
		};

		await fn().next();
	}

	const errored = error('errored');
	const failed = fail('failed');
	const okay = ok('okay');
	const succeeded = succeed('succeeded');
	const thrown = new Error('thrown');

	const asyncGenerator = async function* () {
		return 'async generator';
	};

	const syncGenerator = function* () {
		return 'generator';
	};

	const planned = plan(async function* () {
		return 'planned';
	});

	const erroredRunSync = await attemptRun(async function* () {
		yield* use(errored);

		return 'not errored';
	});

	const erroredRunAync = await attemptRun(async function* () {
		yield* use(async () => Promise.resolve(errored));

		return 'not errored';
	});

	const failedRun = await attemptRun(async function* () {
		yield* use(failed);

		return 'not failed';
	});

	const generatorsRun = await attemptRun(async function* () {
		const async = yield* use(asyncGenerator);
		const sync = yield* use(syncGenerator);

		return [async, sync];
	});

	const successfulRun = await attemptRun(async function* () {
		const usedOkayBasic = yield* use(okay);
		const usedOkayPromise = yield* use(async () => Promise.resolve(okay));
		const usedPlanned = yield* use(planned);
		const usedSucceeded = yield* use(succeeded);
		const usedValue = yield* use(async () => Promise.resolve('value'));

		return [usedOkayBasic, usedOkayPromise, usedPlanned, usedSucceeded, usedValue];
	});

	const thrownRun = await attemptRun(async function* () {
		yield* use(thrown);

		return 'not thrown';
	});

	expect(isError(erroredRunSync)).toBe(true);
	expect((erroredRunSync as Err<never, string>).error).toBe('errored');

	expect(isError(erroredRunAync)).toBe(true);
	expect((erroredRunAync as Err<never, string>).error).toBe('errored');

	expect(isError(failedRun)).toBe(true);
	expect((failedRun as Err<never, string>).error).toBe('failed');

	expect(isOk(generatorsRun)).toBe(true);
	expect((generatorsRun as Ok<string[]>).value).toEqual(['async generator', 'generator']);

	expect(isOk(successfulRun)).toBe(true);

	expect((successfulRun as Ok<string[]>).value).toEqual([
		'okay',
		'okay',
		'planned',
		'succeeded',
		'value',
	]);

	expect(isError(thrownRun)).toBe(true);
	expect((thrownRun as Err<never, Error>).error).toBe(thrown);
});

test('use, error', async () => {
	expect(() => {
		const fn = function* () {
			// @ts-expect-error Testing invalid callback
			yield* use((() => () => {}) as never);
		};

		fn().next();
	}).toThrow();

	const asyncFailingUse = async function* () {
		yield* use((() => () => {}) as never);
	};

	const asyncFailingCallbackUse = async function* () {
		yield* use((async () => () => {}) as never);
	};

	await expect(run(asyncFailingUse)).rejects.toBeInstanceOf(Error);
	await expect(run(asyncFailingCallbackUse)).rejects.toBeInstanceOf(Error);
});

test('use, manual iteration', async () => {
	const errored = error('errored');
	const thrown = new Error('thrown');

	for (const value of [errored, thrown]) {
		const expected = value === errored ? errored : error(thrown);

		const syncIterator = use(value)[Symbol.iterator]();

		expect(syncIterator.next()).toEqual({done: false, value: expected});
		expect(syncIterator.next()).toEqual({done: true, value: undefined});

		const asyncIterator = use(async () => value)[Symbol.asyncIterator]();

		expect(await asyncIterator.next()).toEqual({done: false, value: expected});
		expect(await asyncIterator.next()).toEqual({done: true, value: undefined});
	}
});

test('use, nested', async () => {
	const syncNestedRun = attemptRun(function* () {
		return yield* use(use('nested'));
	});

	const syncNestedErrorRun = attemptRun(function* () {
		yield* use(use(error('nested error')));

		return 'not errored';
	});

	const asyncNestedRun = await attemptRun(async function* () {
		const fromAsync = yield* use(use('async nested'));
		const fromSync = yield* use(use('sync nested'));

		const fromPlan = yield* use(
			plan(function* () {
				return 'sync planned';
			}),
		);

		return [fromAsync, fromSync, fromPlan];
	});

	const asyncNestedErrorRun = await attemptRun(async function* () {
		yield* use(use(error('nested error')));

		return 'not errored';
	});

	expect(isOk(syncNestedRun)).toBe(true);
	expect((syncNestedRun as Ok<string>).value).toBe('nested');

	expect(isError(syncNestedErrorRun)).toBe(true);
	expect((syncNestedErrorRun as Err<never, string>).error).toBe('nested error');

	expect(isOk(asyncNestedRun)).toBe(true);

	expect((asyncNestedRun as Ok<string[]>).value).toEqual([
		'async nested',
		'sync nested',
		'sync planned',
	]);

	expect(isError(asyncNestedErrorRun)).toBe(true);
	expect((asyncNestedErrorRun as Err<never, string>).error).toBe('nested error');
});

test('use, recovery, async', async () => {
	async function getFailure(): Promise<TestResult> {
		return failure;
	}

	expect(isAsyncStep(use(getFailure, {NotFound: () => 'recovered'}))).toBe(true);

	expect(
		await run(async function* () {
			const planned = plan(async function* () {
				return yield* use(getFailure);
			});

			return [
				yield* use(getFailure, {NotFound: e => `recovered ${e.id}`}),
				yield* use(getFailure(), {NotFound: async e => `recovered ${e.id}`}),
				yield* use(getFailure, {NotFound: () => ok('from result')}),
				yield* use(getFailure, {NotFound: async () => ok('from promised result')}),
				yield* use(getFailure, {NotFound: () => succeed('from success')}),
				yield* use(getFailure, {NotFound: () => succeed(async () => 'from async success')}),
				yield* use(planned, {NotFound: () => 'from plan'}),
				yield* use(failure, {NotFound: () => 'from sync'}),
				yield* use(async () => success, {NotFound: () => 'recovered'}),
			];
		}),
	).toEqual([
		'recovered 123',
		'recovered 123',
		'from result',
		'from promised result',
		'from success',
		'from async success',
		'from plan',
		'from sync',
		'success',
	]);

	// Rejected promises are recovered from as well
	expect(
		await run(async function* () {
			return yield* use(
				async (): Promise<TestResult> => {
					throw notFound;
				},
				{NotFound: () => 'recovered'},
			);
		}),
	).toBe('recovered');

	const unhandled = run(async function* () {
		return yield* use(getFailure, {Timeout: () => 'recovered'});
	});

	await expect(unhandled).rejects.toBe(notFound);

	const replaced = run(async function* () {
		return yield* use(getFailure, {
			NotFound: e => fail(async () => new TestTimeoutError({cause: e})),
		});
	});

	await expect(replaced).rejects.toMatchObject({cause: notFound, tag: 'Timeout'});
});

test('use, recovery, abort', async () => {
	const controller = new AbortController();

	let handled = 0;

	const aborted = run(async function* () {
		const planned = plan(async function* () {
			controller.abort(notFound);

			// The abort is noticed here, and its reason is thrown at the yield
			yield* use(async () => failure);

			return 'not aborted';
		});

		return yield* use(planned, {
			NotFound: () => {
				handled += 1;

				return 'recovered';
			},
		});
	}, controller.signal);

	// Recovering from the reason does not stop the run from failing
	await expect(aborted).rejects.toBe(notFound);

	// The recovery happens in the background, after the run has been rejected
	await new Promise(resolve => setTimeout(resolve));

	expect(handled).toBe(1);
});

test('use, recovery, sync', () => {
	expect(isStep(use(failure, {NotFound: () => 'recovered'}))).toBe(true);

	expect(
		run(function* () {
			const planned = plan(function* () {
				return yield* use(failure);
			});

			// Steps can be reused, including as input for other steps
			const step = use(failure, {NotFound: () => 'from step'});

			return [
				yield* use(failure, {NotFound: e => `recovered ${e.id}`}),
				yield* use(() => failure, {NotFound: e => `recovered ${e.id}`}),
				yield* use(notFound, {NotFound: () => 'from error'}),
				yield* use(failure, {NotFound: () => ok('from result')}),
				yield* use(failure, {NotFound: () => succeed('from success')}),
				yield* use(planned, {NotFound: () => 'from plan'}),
				yield* step,
				yield* use(step),
				yield* use(use(failure, {Timeout: () => 'inner'}), {NotFound: () => 'outer'}),
				yield* use(success, {NotFound: () => 'recovered'}),
			];
		}),
	).toEqual([
		'recovered 123',
		'recovered 123',
		'from error',
		'from result',
		'from success',
		'from plan',
		'from step',
		'from step',
		'outer',
		'success',
	]);

	// Errors without a handler are thrown at the yield, so they can still be caught
	expect(
		run(function* () {
			try {
				return yield* use(failure, {Timeout: () => 'recovered'});
			} catch (e) {
				return e === notFound;
			}
		}),
	).toBe(true);

	const failing = [
		[use(failure, {}), notFound],
		[use(failure, {NotFound: undefined}), notFound],
		[use(failure, null as never), notFound],
		[use(error('untagged') as never, {NotFound: () => 'recovered'} as never), 'untagged'],
	] as const;

	for (const [step, expected] of failing) {
		expect(
			getThrown(() =>
				run(function* () {
					yield* step as Step<unknown>;
				}),
			),
		).toBe(expected);
	}
});

test('use, recovery, errors from handlers', () => {
	const handlerError = new Error('handler');
	const timeout = new TestTimeoutError();

	function getError(callback: () => unknown): unknown {
		return getThrown(() =>
			run(function* () {
				// Errors from a handler are not passed on to the other handlers
				yield* use(failure, {NotFound: callback as () => string, Timeout: () => 'recovered'});
			}),
		);
	}

	expect(getError(() => error(timeout))).toBe(timeout);
	expect(getError(() => fail(timeout))).toBe(timeout);
	expect(getError(() => timeout)).toBe(timeout);

	expect(
		getError(() => {
			throw handlerError;
		}),
	).toBe(handlerError);

	expect((getError(() => Promise.resolve('async')) as Error).message).toBe(
		PLAN_MESSAGE_USE_SYNC_ASYNC,
	);
});

test('use, recovery, as a callback', () => {
	// The index passed by `map` is not an object of handlers, so it is ignored
	const steps = [1, 2, 3].map(use as (value: number) => ReturnType<typeof use<number>>);

	expect(steps.every(isStep)).toBe(true);

	expect(
		steps.map(step =>
			run(function* () {
				return yield* step as Step<unknown>;
			}),
		),
	).toEqual([1, 2, 3]);
});

test('use, signal', async () => {
	const {signal} = new AbortController();

	expect(use.signal).toBe(useSignal);
	expect(isAsyncStep(use.signal())).toBe(true);

	async function* getSignals() {
		const planned = plan(async function* () {
			return yield* use.signal();
		});

		// Steps can be reused, including as input for other steps
		const step = use.signal();

		return [
			yield* step,
			yield* step,
			yield* use(step),
			yield* use(async () => use.signal()),
			yield* use(planned),
			yield* use(planned, {}),
		];
	}

	const withSignal = await run(getSignals, signal);
	const withoutSignal = await run(getSignals);

	expect(withSignal).toHaveLength(6);
	expect(withSignal.every(value => value === signal)).toBe(true);

	expect(withoutSignal).toEqual(Array.from({length: 6}));

	// A run within a plan has its own signal, or none at all
	const separate = await run(async function* () {
		return yield* use(async () => run(getSignals));
	}, signal);

	expect(separate).toEqual(Array.from({length: 6}));
});

test('use, signal, abort', async () => {
	const signals: unknown[] = [];

	async function* inCatch() {
		try {
			yield 'one';
		} catch {
			signals.push(yield* use.signal());
			signals.push(yield* use.signal());
		}
	}

	async function* inFinally() {
		try {
			yield 'one';
		} finally {
			signals.push(yield* use.signal());
			signals.push(yield* use.signal());
		}
	}

	// Survives the abort by yielding again, so the generator is closed and its `finally` is drained
	async function* whileDraining() {
		try {
			try {
				yield 'one';
			} catch {
				yield 'survived';
			}
		} finally {
			signals.push(yield* use.signal());

			yield 'cleanup step';

			signals.push(yield* use.signal());
		}
	}

	for (const generator of [inCatch, inFinally, whileDraining]) {
		signals.length = 0;

		const controller = new AbortController();
		const promise = run(generator, controller.signal);

		controller.abort('aborted');

		await expect(promise).rejects.toBe('aborted');

		// The generator reacts to the abort in the background, after the run has been rejected
		await new Promise(resolve => setTimeout(resolve));

		expect(signals).toHaveLength(2);
		expect(signals.every(value => value === controller.signal)).toBe(true);
	}
});

test('use, sync', () => {
	for (let index = 0; index < length; index += 1) {
		const fn = function* () {
			const value = values[index];

			const yielded = yield* use(value);

			expect(yielded).toBe(typeof value === 'function' ? value() : value);
		};

		fn().next();
	}

	const errored = error('errored');
	const failed = fail('failed');
	const okay = ok('okay');
	const succeeded = succeed('succeeded');
	const thrown = new Error('thrown');

	const generator = function* () {
		return 'generator';
	};

	const planned = plan(function* () {
		return 'planned';
	});

	const erroredRun = attemptRun(function* () {
		yield* use(errored);

		return 'not errored';
	});

	const failedRun = attemptRun(function* () {
		yield* use(failed);

		return 'not failed';
	});

	const generatorRun = attemptRun(function* () {
		const generated = yield* use(generator);

		return generated;
	});

	const successfulRun = attemptRun(function* () {
		const usedOkay = yield* use(okay);
		const usedPlanned = yield* use(planned);
		const usedSucceeded = yield* use(succeeded);

		return [usedOkay, usedPlanned, usedSucceeded];
	});

	const thrownRun = attemptRun(function* () {
		yield* use(thrown);

		return 'not thrown';
	});

	expect(isError(erroredRun)).toBe(true);
	expect((erroredRun as Err<never, string>).error).toBe('errored');

	expect(isError(failedRun)).toBe(true);
	expect((failedRun as Err<never, string>).error).toBe('failed');

	expect(isOk(generatorRun)).toBe(true);
	expect((generatorRun as Ok<string>).value).toBe('generator');

	expect(isOk(successfulRun)).toBe(true);
	expect((successfulRun as Ok<string[]>).value).toEqual(['okay', 'planned', 'succeeded']);

	expect(isError(thrownRun)).toBe(true);
	expect((thrownRun as Err<never, Error>).error).toBe(thrown);

	const asynchronousRun = attemptRun(function* () {
		// @ts-expect-error Testing promise within sync
		yield* use(() => new Promise(resolve => resolve(undefined)));
	});

	const asynchronousStepRun = attemptRun(function* () {
		// @ts-expect-error Testing asynchronous step within sync
		yield* use(() => use.signal());
	});

	for (const result of [asynchronousRun, asynchronousStepRun]) {
		expect(isError(result)).toBe(true);
		expect((result as Err<never, Error>).error.message).toBe(PLAN_MESSAGE_USE_SYNC_ASYNC);
	}
});
