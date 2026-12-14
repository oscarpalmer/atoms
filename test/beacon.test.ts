import {expect, test} from 'vite-plus/test';
import {
	beacon,
	equal,
	isBeacon,
	isObservable,
	isSubscription,
	type Beacon,
	type SubscriptionError,
} from '../src';
import {isFixture} from './.fixtures/is.fixture';

const {length, values} = isFixture;

test('beacon', () =>
	new Promise<void>(done => {
		const value = beacon(0);

		expect(isBeacon(value)).toBe(true);
		expect(isObservable(value)).toBe(false);
		expect(isSubscription(value)).toBe(false);

		for (let index = 0; index < length; index += 1) {
			const value = values[index];

			expect(isBeacon(value)).toBe(false);
			expect(isObservable(value)).toBe(false);
			expect(isSubscription(value)).toBe(false);
		}

		expect(value.active).toBe(true);
		expect(value.observable).toBeDefined();
		expect(value.value).toBe(0);

		value.deactivate();

		setTimeout(() => {
			expect(value.active).toBe(false);

			expect(() => value.observable).toThrow('Cannot retrieve observable from a closed beacon');

			setTimeout(done);
		});
	}));

test('observable + subscription', () =>
	new Promise<void>(done => {
		const first = beacon(0);
		const second = beacon(0);
		const third = beacon(0);

		const results = {
			first: {
				complete: false,
				count: 0,
				error: undefined,
			},
			second: {
				complete: false,
				count: 0,
				error: undefined,
			},
		};

		first.emit(-1);
		first.emit(0);

		const one = first.observable.subscribe({
			complete() {
				results.first.complete = true;
			},
			next() {
				results.first.count += 1;
			},
			error(error) {
				results.first.error = error as never;
			},
		});

		const two = second.observable.subscribe(
			() => {
				results.second.count += 1;
			},
			error => {
				results.second.error = error as never;
			},
			() => {
				results.second.complete = true;
			},
		);

		const thirdObservable = third.observable;

		expect(isObservable(thirdObservable)).toBe(true);

		let three = thirdObservable.subscribe({});

		expect(isSubscription(one)).toBe(true);
		expect(isSubscription(two)).toBe(true);
		expect(isSubscription(three)).toBe(true);
		expect(isSubscription(first)).toBe(false);
		expect(isSubscription(first.observable)).toBe(false);

		first.observable.subscribe('blah' as never);

		expect(first.active).toBe(true);
		expect(second.active).toBe(true);
		expect(third.active).toBe(true);

		expect(one.active).toBe(true);
		expect(two.active).toBe(true);
		expect(three.active).toBe(true);

		expect(thirdObservable.active).toBe(true);

		expect(results.first.complete).toBe(false);
		expect(results.first.count).toBe(1);
		expect(results.first.error).toBe(undefined);

		expect(results.second.complete).toBe(false);
		expect(results.second.count).toBe(1);
		expect(results.second.error).toBe(undefined);

		first.emit(1);
		second.error(new Error('test'));

		setTimeout(() => {
			expect(results.first.complete).toBe(false);
			expect(results.first.count).toBe(2);
			expect(results.first.error).toBe(undefined);

			expect(results.second.complete).toBe(false);
			expect(results.second.count).toBe(1);
			expect(results.second.error).toBeInstanceOf(Error);

			first.emit(2, true);
			second.error(new Error('test'), true);

			three.unsubscribe();
			three.unsubscribe();
			three.unsubscribe();
		}, 25);

		setTimeout(() => {
			expect(first.active).toBe(false);
			expect(second.active).toBe(false);

			expect(() => first.observable).toThrow('Cannot retrieve observable from a closed beacon');
			expect(() => second.observable).toThrow('Cannot retrieve observable from a closed beacon');

			expect(one.active).toBe(false);
			expect(two.active).toBe(false);
			expect(three.active).toBe(false);

			expect(results.first.complete).toBe(true);
			expect(results.first.count).toBe(3);
			expect(results.first.error).toBe(undefined);

			expect(results.second.complete).toBe(false);
			expect(results.second.count).toBe(1);
			expect(results.second.error).toBeInstanceOf(Error);
		}, 50);

		setTimeout(() => {
			three = thirdObservable.subscribe({});

			third.deactivate();
		}, 75);

		setTimeout(() => {
			expect(third.active).toBe(false);
			expect(three.active).toBe(false);

			third.emit(1);
			third.error(new Error('test'));
			third.finish();

			expect(thirdObservable.active).toBe(false);

			expect(() => thirdObservable.subscribe({})).toThrow(
				'Cannot subscribe to a closed observable',
			);

			setTimeout(done, 25);
		}, 100);
	}));

test('options', () => {
	const counts = {
		first: 0,
		second: 0,
	};

	const beacons = {
		first: beacon<number[]>([], {
			equal: 'blah' as never,
		}),
		second: beacon<number[]>([], {
			equal,
		}),
	};

	beacons.first.observable.subscribe(() => {
		counts.first += 1;
	});

	beacons.second.observable.subscribe(() => {
		counts.second += 1;
	});

	expect(counts.first).toBe(1);
	expect(counts.second).toBe(1);

	beacons.first.emit([1, 2, 3]);
	beacons.second.emit([1, 2, 3]);

	expect(counts.first).toBe(2);
	expect(counts.second).toBe(2);

	beacons.first.emit([1, 2, 3]);
	beacons.second.emit([1, 2, 3]);

	expect(counts.first).toBe(3);
	expect(counts.second).toBe(2);
});

test('onError', () => {
	const errors: SubscriptionError[][] = [];
	const received: number[] = [];

	const instance = beacon(0, {
		onError: items => {
			errors.push(items);
		},
	});

	const failing = instance.observable.subscribe({
		complete() {
			throw new Error('complete');
		},
		next(value) {
			if (value > 0) {
				throw new Error('next');
			}
		},
	});

	instance.observable.subscribe(value => {
		received.push(value);
	});

	instance.emit(1);

	expect(received).toEqual([0, 1]);
	expect(errors).toHaveLength(1);
	expect(errors[0]).toEqual([{error: new Error('next'), subscription: failing}]);

	instance.finish();

	expect(errors).toHaveLength(2);
	expect(errors[1]).toEqual([{error: new Error('complete'), subscription: failing}]);
});

test('finish + emit during complete', () => {
	const active: boolean[] = [];
	const received: number[] = [];

	const instance = beacon(0);

	const subscription = instance.observable.subscribe({
		complete() {
			active.push(instance.active);

			instance.emit(2);
			instance.finish();
		},
		next(value) {
			received.push(value);
		},
	});

	instance.emit(1, true);

	expect(active).toEqual([false]);
	expect(received).toEqual([0, 1]);

	expect(instance.value).toBe(1);
	expect(subscription.active).toBe(false);
});

test('close with failing subscribers', () => {
	const error = new Error('test');

	const completing = beacon(0);
	const completingObservable = completing.observable;

	const completingSubscription = completingObservable.subscribe({
		complete() {
			throw error;
		},
	});

	expect(() => completing.finish()).toThrow(AggregateError);

	expect(completing.active).toBe(false);
	expect(completingObservable.active).toBe(false);
	expect(completingSubscription.active).toBe(false);

	let completed = 0;

	const emitting = beacon(0);

	const emittingSubscription = emitting.observable.subscribe({
		complete() {
			completed += 1;
		},
		next(value) {
			if (value > 0) {
				throw error;
			}
		},
	});

	expect(() => emitting.emit(1)).toThrow(AggregateError);

	expect(completed).toBe(0);
	expect(emitting.active).toBe(true);
	expect(emittingSubscription.active).toBe(true);

	expect(() => emitting.emit(2, true)).toThrow(AggregateError);

	expect(completed).toBe(1);
	expect(emitting.active).toBe(false);
	expect(emittingSubscription.active).toBe(false);
});

test('signal', () => {
	const controller = new AbortController();
	const reason = new Error('aborted');

	const instance = beacon(0);
	const {observable} = instance;

	const received = {
		first: [] as number[],
		second: [] as number[],
	};

	let completed = 0;

	const observer = {
		complete() {
			completed += 1;
		},
		next(value: number) {
			received.first.push(value);
		},
	};

	const first = observable.subscribe(observer, controller.signal);

	const second = observable.subscribe({
		next(value) {
			received.second.push(value);
		},
	});

	instance.emit(1);

	controller.abort(reason);

	expect([first.active, second.active]).toEqual([false, true]);

	instance.emit(2);

	expect(completed).toBe(0);
	expect(received).toEqual({first: [0, 1], second: [0, 1, 2]});

	// Already aborted signals throw before the observer is called
	expect(() => observable.subscribe(observer, controller.signal)).toThrow(reason);

	expect(received.first).toEqual([0, 1]);

	// Aborting during the initial value
	const initial = new AbortController();

	const third = observable.subscribe(
		{
			next() {
				initial.abort();
			},
		},
		initial.signal,
	);

	expect(third.active).toBe(false);

	// Invalid signals are ignored
	expect(observable.subscribe({}, 'blah' as never).active).toBe(true);
});

test('subscribe with failing initial value', () => {
	const error = new Error('test');
	const errors: SubscriptionError[][] = [];

	const calls = {
		handled: 0,
		thrown: 0,
	};

	const handling = beacon(0, {
		onError: items => {
			errors.push(items);
		},
	});

	const subscription = handling.observable.subscribe(() => {
		calls.handled += 1;

		throw error;
	});

	expect(errors).toEqual([[{error, subscription}]]);
	expect(subscription.active).toBe(true);

	handling.emit(1);

	expect(calls.handled).toBe(2);
	expect(errors).toHaveLength(2);

	const throwing = beacon(0);

	expect(() =>
		throwing.observable.subscribe(() => {
			calls.thrown += 1;

			throw error;
		}),
	).toThrow(error);

	// Removed when subscribing failed, so there's nothing left to throw
	expect(() => throwing.emit(1)).not.toThrow();

	expect(calls.thrown).toBe(1);
});

test('observable: async iterator', async () => {
	const instance = beacon(0);
	const received: number[] = [];

	async function iterate(): Promise<void> {
		for await (const value of instance.observable) {
			received.push(value);
		}
	}

	const iteration = iterate();

	// Stored, as they're emitted before the loop has a chance to request them
	instance.emit(1);
	instance.emit(2);

	await Promise.resolve();

	instance.emit(3);
	instance.emit(4, true);

	await iteration;

	expect(received).toEqual([0, 1, 2, 3, 4]);

	// Closed observables can't be subscribed to
	expect(() => instance.observable).toThrow();

	const {observable} = beacon(0);

	observable.deactivate();

	expect(() => observable[Symbol.asyncIterator]()).toThrow(
		'Cannot subscribe to a closed observable',
	);
});

test('observable: async iterator, requests', async () => {
	const instance = beacon<number | undefined>(undefined);
	const iterator = instance.observable[Symbol.asyncIterator]();

	expect(iterator[Symbol.asyncIterator]()).toBe(iterator);

	// Multiple requests are resolved in order, and `undefined` is a valid value
	const requests = [iterator.next(), iterator.next(), iterator.next(), iterator.next()];

	instance.emit(1);
	instance.emit(2);
	instance.finish();

	expect(await Promise.all(requests)).toEqual([
		{done: false, value: undefined},
		{done: false, value: 1},
		{done: false, value: 2},
		{done: true, value: undefined},
	]);

	expect(await iterator.next()).toEqual({done: true, value: undefined});

	// Iterators are independent of each other
	const shared = beacon(0);
	const first = shared.observable[Symbol.asyncIterator]();
	const second = shared.observable[Symbol.asyncIterator]();

	await first.return?.();

	shared.emit(1);

	expect(await first.next()).toEqual({done: true, value: undefined});
	expect(await second.next()).toEqual({done: false, value: 0});
	expect(await second.next()).toEqual({done: false, value: 1});
});

test('observable: async iterator, ending', async () => {
	// No completion for these, but pending requests should still be resolved
	for (const end of [
		(instance: Beacon<number>) => instance.deactivate(),
		(instance: Beacon<number>) => instance.finish(),
		(instance: Beacon<number>) => instance.observable.deactivate(),
	]) {
		const instance = beacon(0);

		const waiting = instance.observable[Symbol.asyncIterator]();
		const storing = instance.observable[Symbol.asyncIterator]();

		await waiting.next();

		const request = waiting.next();

		end(instance);

		expect(await request).toEqual({done: true, value: undefined});

		expect(await storing.next()).toEqual({done: false, value: 0});
		expect(await storing.next()).toEqual({done: true, value: undefined});
	}
});

test('observable: async iterator, errors', async () => {
	const error = new Error('test');
	const instance = beacon(0);
	const received: number[] = [];

	async function iterate(): Promise<void> {
		for await (const value of instance.observable) {
			received.push(value);
		}
	}

	const iteration = iterate();

	instance.emit(1);
	instance.error(error);
	instance.emit(2);

	await expect(iteration).rejects.toBe(error);

	// Stored values are received before the error, and the beacon is still active
	expect(received).toEqual([0, 1]);
	expect(instance.active).toBe(true);

	// Only the first pending request fails
	const iterator = instance.observable[Symbol.asyncIterator]();

	await iterator.next();

	const requests = [iterator.next(), iterator.next()];

	instance.error(error, true);

	expect(await Promise.allSettled(requests)).toEqual([
		{reason: error, status: 'rejected'},
		{status: 'fulfilled', value: {done: true, value: undefined}},
	]);

	expect(await iterator.next()).toEqual({done: true, value: undefined});
});

test('observable: async iterator, return', async () => {
	const instance = beacon(0);
	const received: number[] = [];

	for await (const value of instance.observable) {
		received.push(value);

		instance.emit(value + 1);

		if (value === 2) {
			break;
		}
	}

	expect(received).toEqual([0, 1, 2]);
	expect(instance.active).toBe(true);

	// Stored values and errors are dropped, and pending requests are resolved
	const storing = instance.observable[Symbol.asyncIterator]();

	instance.error(new Error('test'));

	expect(await storing.return?.()).toEqual({done: true, value: undefined});
	expect(await storing.next()).toEqual({done: true, value: undefined});

	const waiting = instance.observable[Symbol.asyncIterator]();

	await waiting.next();

	const request = waiting.next();

	await waiting.return?.();

	expect(await request).toEqual({done: true, value: undefined});

	// Values emitted after returning are not stored
	instance.emit(100);

	expect(await waiting.next()).toEqual({done: true, value: undefined});
});

test('observable.deactivate', () => {
	const instance = beacon(0);
	const {observable} = instance;

	const calls = {
		first: [] as string[],
		second: [] as string[],
	};

	const subscription = observable.subscribe({
		complete() {
			calls.first.push('complete');
		},
		next(value) {
			calls.first.push(`next:${value}`);
		},
	});

	observable.deactivate();

	expect(instance.active).toBe(true);
	expect(observable.active).toBe(false);
	expect(subscription.active).toBe(false);

	expect(() => observable.subscribe({})).toThrow('Cannot subscribe to a closed observable');

	const fresh = instance.observable;

	expect(fresh).not.toBe(observable);
	expect(fresh.active).toBe(true);

	fresh.subscribe({
		complete() {
			calls.second.push('complete');
		},
		next(value) {
			calls.second.push(`next:${value}`);
		},
	});

	// Deactivating the old observable again should not affect the new one
	observable.deactivate();

	expect(instance.observable).toBe(fresh);

	instance.emit(1);
	instance.finish();

	expect(calls.first).toEqual(['next:0']);
	expect(calls.second).toEqual(['next:0', 'next:1', 'complete']);

	// Deactivating during the initial value
	const initial = beacon(0);
	const {observable: initialObservable} = initial;

	let count = 0;

	const initialSubscription = initialObservable.subscribe(() => {
		count += 1;

		initialObservable.deactivate();
	});

	initial.emit(1);

	expect(count).toBe(1);
	expect(initialSubscription.active).toBe(false);
	expect(initial.observable.active).toBe(true);
});

test('order of events', () => {
	function getEvents(callback: (instance: Beacon<number>) => void): string[] {
		const events: string[] = [];
		const instance = beacon(0);

		instance.observable.subscribe({
			complete() {
				events.push('complete');
			},
			error() {
				events.push('error');
			},
			next() {
				events.push('next');
			},
		});

		callback(instance);

		return events;
	}

	const error = new Error('test');

	expect(getEvents(instance => instance.deactivate())).toEqual(['next']);
	expect(getEvents(instance => instance.finish())).toEqual(['next', 'complete']);

	expect(getEvents(instance => instance.emit(1, true))).toEqual(['next', 'next', 'complete']);
	expect(getEvents(instance => instance.error(error, true))).toEqual(['next', 'error']);

	// Errors only finish the beacon when asked to
	expect(
		getEvents(instance => {
			instance.error(error);
			instance.emit(1);
			instance.finish();
		}),
	).toEqual(['next', 'error', 'next', 'complete']);
});

test('beacon.toJSON + observable.toJSON', () => {
	function roundTrip(value: unknown): unknown {
		return JSON.parse(JSON.stringify(value));
	}

	const instance = beacon(123);
	const {observable} = instance;

	expect(roundTrip(instance)).toStrictEqual({active: true, value: 123});
	expect(roundTrip(observable)).toStrictEqual({active: true});

	instance.emit(456);

	expect(roundTrip(instance)).toStrictEqual({active: true, value: 456});

	// `undefined` becomes `null`, so the property survives serialization
	instance.emit(undefined as never);

	expect(roundTrip(instance)).toStrictEqual({active: true, value: null});

	instance.emit(456);

	observable.deactivate();

	expect(roundTrip(instance)).toStrictEqual({active: true, value: 456});
	expect(roundTrip(observable)).toStrictEqual({active: false});

	const other = beacon('value');
	const {observable: otherObservable} = other;

	other.deactivate();

	expect(roundTrip(other)).toStrictEqual({active: false, value: 'value'});
	expect(roundTrip(otherObservable)).toStrictEqual({active: false});
});
