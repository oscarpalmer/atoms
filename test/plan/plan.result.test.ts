import {expect, test} from 'vite-plus/test';
import {attempt, attemptRun, error, isAsyncPlan, isOk, isPlan, type Ok, ok, plan} from '../../src';
import {isFixture} from '../.fixtures/is.fixture';
import {getABC, getMessage} from '../.fixtures/plan.fixture';

const {length, values} = isFixture;

test('attempt', () => {
	const planned = plan(getABC);

	expect(isPlan(planned)).toBe(true);

	const attemptedGenerator = attemptRun(getABC);

	expect(isOk(attemptedGenerator)).toBe(true);
	expect((attemptedGenerator as Ok<string>).value).toBe('abc');

	let attemptedPlan = attemptRun(planned);

	expect(isOk(attemptedPlan)).toBe(true);
	expect((attemptedPlan as Ok<string>).value).toBe('abc');

	attemptedPlan = planned.attempt();

	expect(isOk(attemptedPlan)).toBe(true);
	expect((attemptedPlan as Ok<string>).value).toBe('abc');

	for (let index = 0; index < length; index += 1) {
		expect(() => attemptRun(values[index] as never)).toThrow();
	}
});

test('attempt, async', async () => {
	const planned = plan(getMessage);

	expect(isAsyncPlan(planned)).toBe(true);
	expect(isPlan(planned)).toBe(false);

	const attemptedGenerator = await attemptRun(getMessage);

	expect(isOk(attemptedGenerator)).toBe(true);
	expect((attemptedGenerator as Ok<string>).value).toBe('hello, world!');

	let attemptedPlan = await attemptRun(planned);

	expect(isOk(attemptedPlan)).toBe(true);
	expect((attemptedPlan as Ok<string>).value).toBe('hello, world!');

	attemptedPlan = await planned.attempt();

	expect(isOk(attemptedPlan)).toBe(true);
	expect((attemptedPlan as Ok<string>).value).toBe('hello, world!');

	for (let index = 0; index < length; index += 1) {
		expect(() => attemptRun(values[index] as never)).toThrow();
	}
});

test('attempt, asynchronous results', async () => {
	const succeeded = attemptRun(async function* () {
		const value = yield* attempt(Promise.resolve(1));

		return value + 1;
	});

	expect(await succeeded.map(value => value * 2)).toEqual(ok(4));

	let continued = false;

	const failed = plan(async function* () {
		yield* attempt(Promise.reject('failure'));

		continued = true;
	}).attempt();

	expect(await failed.mapError(value => `${String(value)}!`)).toEqual(error('failure!'));
	expect(continued).toBe(false);
});

test('attempt, unwrap', async () => {
	async function* asynchronous() {
		return ok('I was unwrapped, then wrapped');
	}

	function* synchronous() {
		return ok('I was also unwrapped, then again, also wrapped');
	}

	const ranAsynchronous = await attemptRun(asynchronous);
	const ranSynchronous = attemptRun(synchronous);

	expect(isOk(ranAsynchronous)).toBe(true);
	expect((ranAsynchronous as Ok<string>).value).toBe('I was unwrapped, then wrapped');

	expect(isOk(ranSynchronous)).toBe(true);

	expect((ranSynchronous as Ok<string>).value).toBe(
		'I was also unwrapped, then again, also wrapped',
	);
});
