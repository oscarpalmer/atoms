import {expect, test} from 'vite-plus/test';
import {isLazy, lazy} from '../../src';
import {PROMISE_MESSAGE_LAZY} from '../../src/models/promise.model';
import {isFixture} from '../.fixtures/is.fixture';

test('isLazy', () => {
	expect(isLazy(lazy(async () => 1))).toBe(true);

	expect(isLazy(Promise.resolve(1))).toBe(false);
	expect(isLazy({then() {}})).toBe(false);

	for (let index = 0; index < isFixture.length; index += 1) {
		expect(isLazy(isFixture.values[index])).toBe(false);
	}
});

test('lazy', async () => {
	let called = 0;

	const fulfilled = lazy(async () => {
		called += 1;

		return 'value';
	});

	// Never awaited, so it never runs, and its error is never unhandled
	lazy(async () => {
		called += 1;

		throw new Error('Nope!');
	});

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(called).toBe(0);

	expect(await fulfilled).toBe('value');
	expect(await fulfilled).toBe('value');
	expect(await fulfilled.then(value => `${value}!`)).toBe('value!');

	expect(called).toBe(1);
});

test('lazy: catch & finally', async () => {
	let called = 0;
	let finalized = 0;

	const fulfilled = lazy(async () => {
		called += 1;

		return 1;
	});

	const rejected = lazy(async () => {
		called += 1;

		throw new Error('Nope!');
	});

	expect(await fulfilled.catch(() => 2)).toBe(1);
	expect(await rejected.catch(error => (error as Error).message)).toBe('Nope!');

	expect(called).toBe(2);

	const finalizing = lazy(async () => {
		called += 1;

		return 3;
	});

	expect(
		await finalizing.finally(() => {
			finalized += 1;
		}),
	).toBe(3);

	await expect(
		rejected.finally(() => {
			finalized += 1;
		}),
	).rejects.toThrow('Nope!');

	expect(called).toBe(3);
	expect(finalized).toBe(2);
});

test('lazy: error', () => {
	expect(() => lazy(() => Promise.resolve(1))).toThrow(PROMISE_MESSAGE_LAZY);

	for (let index = 0; index < isFixture.length; index += 1) {
		expect(() => lazy(isFixture.values[index] as never)).toThrow(PROMISE_MESSAGE_LAZY);
	}
});
