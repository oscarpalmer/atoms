import {expect, test, vi} from 'vite-plus/test';
import {
	isSubscription,
	isSubscriptions,
	noop,
	subscriptions,
	type Subscription,
	type SubscriptionError,
	type SubscriptionParameters,
	type Subscriptions,
} from '../src';
import {onSubscriptionRemoved} from '../src/internal/subscription';
import {isFixture} from './.fixtures/is.fixture';

const MESSAGE_DISALLOWED_KEY = 'Disallowed key for subscription';

const MESSAGE_ERRORS = 'One or more subscription errors occurred';

const MESSAGE_INVALID_CALLBACK = 'A subscription requires a valid callback';

const MESSAGE_INVALID_KEY = 'Invalid key for subscription';

test('clear', () => {
	const store = subscriptions({keys: true});

	const items = [
		store.create(() => {})[0],
		store.create(() => {})[0],
		store.create('first', () => {})[0],
		store.create('first', () => {})[0],
		store.create('second', () => {})[0],
	];

	expect(items.every(item => item.active)).toBe(true);
	expect(store.items.any.size).toBe(2);
	expect(store.items.keyed?.size).toBe(2);

	store.clear();

	expect(items.some(item => item.active)).toBe(false);
	expect(store.items.any.size).toBe(0);
	expect(store.items.keyed?.size).toBe(0);

	// Can be cleared when empty, and used again afterwards
	store.clear();

	expect(store.create(() => {})[0].active).toBe(true);

	const unkeyed = subscriptions();
	const [subscription] = unkeyed.create(() => {});

	unkeyed.clear();

	expect(subscription.active).toBe(false);
	expect(unkeyed.items.any.size).toBe(0);
});

test('create', () => {
	const store = subscriptions({keys: true});

	const [unkeyed, unkeyedExists] = store.create(noop);
	const [first, firstExists] = store.create('first', noop);
	const [second, secondExists] = store.create(2, noop);

	expect([unkeyedExists, firstExists, secondExists]).toEqual([false, false, false]);
	expect([unkeyed.active, first.active, second.active]).toEqual([true, true, true]);

	// Same callback, but different keys
	expect(new Set([unkeyed, first, second]).size).toBe(3);

	expect(store.items.any.get(noop)).toBe(unkeyed);
	expect(store.items.keyed?.get('first')?.get(noop)).toBe(first);
	expect(store.items.keyed?.get(2)?.get(noop)).toBe(second);

	expect(store.create(noop)).toEqual([unkeyed, true]);
	expect(store.create(noop)[0]).toBe(unkeyed);
	expect(store.create('first', noop)[0]).toBe(first);
	expect(store.create('first', noop)[1]).toBe(true);

	expect(store.items.any.size).toBe(1);
	expect(store.items.keyed?.size).toBe(2);
	expect(store.items.keyed?.get('first')?.size).toBe(1);

	// New subscription when the previous one has been removed
	unkeyed.unsubscribe();

	const [replaced, replacedExists] = store.create(noop);

	expect(replaced).not.toBe(unkeyed);
	expect(replacedExists).toBe(false);
	expect([replaced.active, unkeyed.active]).toEqual([true, false]);
});

test('create: invalid', () => {
	const store = subscriptions({keys: true});

	expect(() => store.create(undefined as never)).toThrow(MESSAGE_INVALID_CALLBACK);
	expect(() => store.create('key', undefined as never)).toThrow(MESSAGE_INVALID_CALLBACK);
	expect(() => store.create({} as never, {} as never)).toThrow(MESSAGE_INVALID_CALLBACK);

	expect(() => store.create([1, 2, 3] as never, noop)).toThrow(MESSAGE_INVALID_KEY);
	expect(() => store.create(undefined as never, noop)).toThrow(MESSAGE_INVALID_KEY);

	expect(store.items.any.size).toBe(0);
	expect(store.items.keyed?.size).toBe(0);

	// Invalid parameters are ignored
	const [subscription] = store.create(noop, {
		isActive: 123,
		once: 'blah',
		signal: 123,
	} as never);

	store.emit([]);

	expect(subscription.active).toBe(true);

	expect(store.create(() => {}, 'blah' as never)[0].active).toBe(true);
});

test('emit', () => {
	const store = subscriptions({keys: true});

	const calls: unknown[][] = [];

	store.create((...parameters) => {
		calls.push(['any', ...parameters]);
	});

	store.create('first', (...parameters) => {
		calls.push(['first:1', ...parameters]);
	});

	store.create('first', (...parameters) => {
		calls.push(['first:2', ...parameters]);
	});

	store.create(0, (...parameters) => {
		calls.push(['zero', ...parameters]);
	});

	function getCalls(): unknown[][] {
		return calls.splice(0);
	}

	store.emit([1, 2]);

	expect(getCalls()).toEqual([['any', 1, 2]]);

	store.emit('first', ['a', 'b']);

	expect(getCalls()).toEqual([
		['first:1', 'a', 'b'],
		['first:2', 'a', 'b'],
	]);

	store.emit(0, []);

	expect(getCalls()).toEqual([['zero']]);

	store.emit('first', 'blah' as never);

	expect(getCalls()).toEqual([['first:1'], ['first:2']]);

	store.emit('missing', [1]);

	expect(getCalls()).toEqual([]);

	expect(() => store.emit(undefined as never)).toThrow(MESSAGE_INVALID_KEY);
	expect(() => store.emit({} as never, [1])).toThrow(MESSAGE_INVALID_KEY);

	expect(getCalls()).toEqual([]);

	// Keys are not allowed, so there's nothing to emit to
	const unkeyed = subscriptions();

	unkeyed.create(() => {
		calls.push(['unkeyed']);
	});

	unkeyed.emit('first', []);

	expect(getCalls()).toEqual([]);
});

test('emit: subscription', () => {
	const store = subscriptions({keys: true});
	const other = subscriptions({keys: true});

	const values: number[] = [];

	function callback(value: number): void {
		values.push(value);
	}

	const [unkeyed] = store.create(callback);
	const [keyed] = store.create('key', callback);
	const [foreign] = other.create(callback);

	store.create(() => {
		values.push(-1);
	});

	store.create('key', () => {
		values.push(-1);
	});

	store.emit(unkeyed, [1]);

	expect(values).toEqual([1]);

	store.emit(keyed, [2]);

	expect(values).toEqual([1, 2]);

	// Same callback, but the subscription belongs to another store
	store.emit(foreign, [3]);

	expect(values).toEqual([1, 2]);

	other.emit(foreign, [4]);

	expect(values).toEqual([1, 2, 4]);

	// Removed subscription, with an active replacement for the same callback
	unkeyed.unsubscribe();
	store.create(callback);

	store.emit(unkeyed, [5]);

	expect(values).toEqual([1, 2, 4]);
});

test('emit: changes during emit', () => {
	const store = subscriptions();

	const calls: string[] = [];

	const [first] = store.create(() => {
		calls.push('first');

		first.unsubscribe();
		second.unsubscribe();

		store.create(added);
	});

	const [second] = store.create(() => {
		calls.push('second');
	});

	store.create(() => {
		calls.push('third');
	});

	function added(): void {
		calls.push('added');
	}

	// Removed subscriptions are skipped, and added ones wait for the next emit
	store.emit([]);

	expect(calls).toEqual(['first', 'third']);

	store.emit([]);

	expect(calls).toEqual(['first', 'third', 'third', 'added']);
});

test('errors', () => {
	function setup(onError?: unknown): {calls: number[]; store: Subscriptions} {
		const calls: number[] = [];
		const store = subscriptions({onError: onError as never});

		store.create(() => {
			throw errors[0];
		});

		store.create(value => {
			calls.push(value);
		});

		store.create(() => {
			throw errors[1];
		});

		return {calls, store};
	}

	const errors = [new Error('first'), 'second'];
	const handled: SubscriptionError[][] = [];

	const handling = setup((items: SubscriptionError[]) => {
		handled.push(items);
	});

	const [first, , third] = [...handling.store.items.any.values()];

	handling.store.emit([1]);

	expect(handling.calls).toEqual([1]);
	expect(handled).toHaveLength(1);
	expect(handled[0].map(item => item.error)).toEqual(errors);
	expect(handled[0][0].subscription).toBe(first);
	expect(handled[0][1].subscription).toBe(third);

	handling.store.emit(first, [1]);

	expect(handled).toHaveLength(2);
	expect(handled[1]).toEqual([{error: errors[0], subscription: first}]);

	// Throws when there is no valid error handler
	for (const onError of [undefined, 'blah']) {
		const {calls, store} = setup(onError);

		let thrown: unknown;

		try {
			store.emit([2]);
		} catch (error) {
			thrown = error;
		}

		expect(calls).toEqual([2]);
		expect(thrown).toBeInstanceOf(AggregateError);
		expect((thrown as AggregateError).message).toBe(MESSAGE_ERRORS);
		expect((thrown as AggregateError).errors).toEqual(errors);

		// Original errors are thrown for specific subscriptions
		const [firstSubscription, , thirdSubscription] = [...store.items.any.values()];

		for (const [index, subscription] of [firstSubscription, thirdSubscription].entries()) {
			try {
				store.emit(subscription, [3]);
			} catch (error) {
				thrown = error;
			}

			expect(thrown).toBe(errors[index]);
		}
	}
});

test('isActive', () => {
	const store = subscriptions();

	let active = true;
	let count = 0;

	const [subscription] = store.create(
		() => {
			count += 1;
		},
		{
			isActive: () => active,
		},
	);

	store.emit([]);

	expect(count).toBe(1);
	expect(subscription.active).toBe(true);

	active = false;

	store.emit([]);

	expect(count).toBe(1);
	expect(subscription.active).toBe(false);
	expect(store.items.any.size).toBe(1);

	active = true;

	store.emit([]);

	expect(count).toBe(2);
	expect(subscription.active).toBe(true);

	subscription.unsubscribe();

	expect(subscription.active).toBe(false);
});

test('isSubscription + isSubscriptions', () => {
	const store = subscriptions();
	const [subscription] = store.create(noop);

	expect(isSubscription(subscription)).toBe(true);
	expect(isSubscription(store)).toBe(false);

	expect(isSubscriptions(store)).toBe(true);
	expect(isSubscriptions(subscription)).toBe(false);

	for (const value of isFixture.values) {
		expect(isSubscription(value)).toBe(false);
		expect(isSubscriptions(value)).toBe(false);
	}
});

test('keys', () => {
	for (const store of [
		subscriptions(),
		subscriptions('blah' as never),
		subscriptions({keys: false}),
		subscriptions({keys: 123 as never}),
	]) {
		expect(store.items.keyed).toBeUndefined();

		expect(() => store.create('key', noop)).toThrow(MESSAGE_DISALLOWED_KEY);

		expect(store.create(noop)[1]).toBe(false);
		expect(store.items.any.size).toBe(1);
	}

	const specific = subscriptions({keys: new Set(['a', 1])});

	expect(specific.create('a', noop)[1]).toBe(false);
	expect(specific.create(1, noop)[1]).toBe(false);
	expect(specific.create(noop)[1]).toBe(false);

	expect(() => specific.create('b', noop)).toThrow(MESSAGE_INVALID_KEY);
	expect(() => specific.create('1', noop)).toThrow(MESSAGE_INVALID_KEY);

	expect(specific.items.any.size).toBe(1);
	expect(specific.items.keyed?.size).toBe(2);
});

test('onSubscriptionRemoved', () => {
	const store = subscriptions({keys: true});
	const controller = new AbortController();
	const removed: string[] = [];

	function create(name: string, parameters?: SubscriptionParameters): Subscription {
		const [subscription] = store.create('key', () => {}, parameters);

		onSubscriptionRemoved(subscription, () => {
			// Already removed from the store
			removed.push(`${name}:${subscription.active}:${store.items.keyed?.get('key')?.size ?? 0}`);
		});

		return subscription;
	}

	const unsubscribed = create('unsubscribe');

	unsubscribed.unsubscribe();
	unsubscribed.unsubscribe();

	create('signal', {signal: controller.signal});

	controller.abort();

	create('once', {once: true});

	store.emit('key', []);

	create('clear');

	store.clear();

	expect(removed).toEqual([
		'unsubscribe:false:0',
		'signal:false:0',
		'once:false:0',
		'clear:false:0',
	]);

	// Called immediately when already removed
	let count = 0;

	onSubscriptionRemoved(unsubscribed, () => {
		count += 1;
	});

	expect(count).toBe(1);
});

test('once', () => {
	const store = subscriptions({keys: true});

	const counts = {
		always: 0,
		once: 0,
	};

	const [once] = store.create(
		'key',
		() => {
			counts.once += 1;

			// Nested emit should not call the same callback again
			store.emit('key', []);
		},
		{
			once: true,
		},
	);

	const [always] = store.create('key', () => {
		counts.always += 1;
	});

	store.emit('key', []);

	expect(counts).toEqual({always: 2, once: 1});
	expect([always.active, once.active]).toEqual([true, false]);

	store.emit('key', []);

	expect(counts).toEqual({always: 3, once: 1});

	// Removed even when the callback fails
	const error = new Error('test');

	const [failing] = store.create(
		() => {
			throw error;
		},
		{
			once: true,
		},
	);

	expect(() => store.emit(failing, [])).toThrow(error);
	expect(() => store.emit([])).not.toThrow();

	expect(failing.active).toBe(false);
	expect(store.items.any.size).toBe(0);
});

test('signal', () => {
	const store = subscriptions({keys: true});

	const controllers = [new AbortController(), new AbortController(), new AbortController()];
	const reason = new Error('aborted');

	const [first] = store.create(noop, {signal: controllers[0].signal});
	const [second] = store.create('key', noop, {signal: controllers[0].signal});
	const [third] = store.create('key', () => {});

	controllers[0].abort(reason);

	expect([first.active, second.active, third.active]).toEqual([false, false, true]);
	expect(store.items.any.size).toBe(0);
	expect(store.items.keyed?.get('key')?.size).toBe(1);

	let thrown: unknown;

	try {
		store.create(noop, {signal: controllers[0].signal});
	} catch (error) {
		thrown = error;
	}

	expect(thrown).toBe(reason);
	expect(store.items.any.size).toBe(0);

	// Signals for existing subscriptions are added, and any of them can abort it
	let count = 0;

	function callback(): void {
		count += 1;
	}

	const [shared] = store.create(callback, {signal: controllers[1].signal});

	expect(store.create(callback, {signal: controllers[2].signal})[0]).toBe(shared);

	store.emit([]);

	expect(count).toBe(1);

	controllers[2].abort();

	store.emit([]);

	expect(count).toBe(1);
	expect(shared.active).toBe(false);

	// The other signal should not affect a new subscription for the same callback
	const [replaced] = store.create(callback);

	controllers[1].abort();

	expect(replaced.active).toBe(true);

	// The same signal should only be listened to once
	const {signal} = new AbortController();

	const added = vi.spyOn(signal, 'addEventListener');
	const removed = vi.spyOn(signal, 'removeEventListener');

	const [repeated] = store.create(() => {}, {signal});

	store.create(callback, {signal});
	store.create(callback, {signal});

	expect(added).toHaveBeenCalledTimes(2);

	repeated.unsubscribe();
	replaced.unsubscribe();

	expect(removed).toHaveBeenCalledTimes(2);
});

test('unsubscribe', () => {
	const store = subscriptions({keys: true});

	const [unkeyed] = store.create(noop);
	const [first] = store.create('key', noop);
	const [second] = store.create('key', () => {});

	unkeyed.unsubscribe();

	expect(unkeyed.active).toBe(false);
	expect(store.items.any.size).toBe(0);
	expect(first.active).toBe(true);

	first.unsubscribe();

	expect(store.items.keyed?.get('key')?.size).toBe(1);

	// The key is removed together with its last subscription
	second.unsubscribe();

	expect(store.items.keyed?.has('key')).toBe(false);

	// Unsubscribing again should not affect a new subscription for the same callback
	const [replaced] = store.create(noop);

	unkeyed.unsubscribe();

	expect(replaced.active).toBe(true);
	expect(store.items.any.get(noop)).toBe(replaced);
});
