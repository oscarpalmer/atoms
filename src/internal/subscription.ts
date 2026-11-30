import type {Key, PlainObject} from '../models/misc.model';
import {
	SUBSCRIPTION_DISALLOWED_KEY,
	SUBSCRIPTION_INVALID_KEY,
	SUBSCRIPTION_INVALID_VALUE,
	SUBSCRIPTION_NAME,
	SUBSCRIPTION_STORE,
	SUBSCRIPTION_SYMBOL,
	type InternalSubscription,
	type InternalSubscriptions,
	type Subscription,
	type SubscriptionParameters,
	type Subscriptions,
	type SubscriptionsItems,
	type SubscriptionsParameters,
	type SubscriptionsState,
	type SubscriptionState,
	type SubscriptionsValues,
} from '../models/subscription.model';
import {createAborter} from './aborter';
import {isInstanceOfConstructor, isKey, isPlainObject} from './is';

// #region Instances

function Subscription(
	this: InternalSubscription,
	state: SubscriptionState,
	parameters: SubscriptionParameters,
): void {
	this[SUBSCRIPTION_SYMBOL] = state;

	state.aborter = createAborter(parameters.signal, () => removeSubscription.call(this));

	addSubscription(this);
}

Subscription.prototype.unsubscribe = removeSubscription;

Object.defineProperty(Subscription.prototype, 'active', {
	enumerable: true,
	get: getSubscriptionActive,
});

function Subscriptions(this: InternalSubscriptions, parameters?: SubscriptionsParameters): void {
	const {keys} = createSubscriptionsParameters(parameters);

	this[SUBSCRIPTION_SYMBOL] = createSubscriptionsState(keys);
}

Subscriptions.prototype.clear = clearSubscriptions;
Subscriptions.prototype.create = createSubscription;

Object.defineProperties(Subscriptions.prototype, {
	items: {
		enumerable: true,
		get: getSubscriptionsItems,
	},
	values: {
		enumerable: true,
		get: getSubscriptionsValues,
	},
});

// #endregion

// #region Functions

function addSubscription(instance: InternalSubscription): void {
	const state = instance[SUBSCRIPTION_SYMBOL];

	const {key, value} = state.parameters;
	const {items, values} = state.subscriptions;

	if (!isKey(key)) {
		items.any.add(instance);
		values.from.any.set(value, instance);
		values.to.any.set(instance, value);

		return;
	}

	/* istanbul ignore if */
	if (items.keyed == null || values.from.keyed == null || values.to.keyed == null) {
		return;
	}

	let keyedItems = items.keyed.get(key);

	if (keyedItems == null) {
		keyedItems = new Set();

		items.keyed.set(key, keyedItems);
	}

	keyedItems.add(instance);

	let keyedFrom = values.from.keyed.get(key);

	if (keyedFrom == null) {
		keyedFrom = new Map();

		values.from.keyed.set(key, keyedFrom);
	}

	keyedFrom.set(value, instance);

	let keyedTo = values.to.keyed.get(key);

	if (keyedTo == null) {
		keyedTo = new Map();

		values.to.keyed.set(key, keyedTo);
	}

	keyedTo.set(instance, value);
}

function clearSubscriptions(this: InternalSubscriptions): void {
	const state = this[SUBSCRIPTION_SYMBOL];

	for (const susbcription of state.values.to.any.keys()) {
		susbcription.unsubscribe();
	}

	if (state.values.to.keyed != null && state.values.to.keyed.size > 0) {
		for (const values of state.values.to.keyed.values()) {
			for (const susbcription of values.keys()) {
				susbcription.unsubscribe();
			}
		}
	}
}

function createSubscription(
	this: InternalSubscriptions,
	params: SubscriptionParameters,
): [Subscription, boolean] {
	const parameters = createSubscriptionParameters(params);

	if (parameters.signal?.aborted ?? false) {
		throw new Error(parameters.signal?.reason);
	}

	const subscriptions = this[SUBSCRIPTION_SYMBOL];

	const state: SubscriptionState = {
		parameters,
		subscriptions,
		active: true,
		name: SUBSCRIPTION_NAME,
	};

	const existing = getExistingSubscription(subscriptions, state);

	if (existing != null) {
		return [existing, true];
	}

	if (subscriptions.keys != null && isKey(parameters.key)) {
		if (subscriptions.keys === false) {
			throw new Error(SUBSCRIPTION_DISALLOWED_KEY);
		} else if (subscriptions.keys !== true && !subscriptions.keys.has(parameters.key)) {
			throw new Error(SUBSCRIPTION_INVALID_KEY);
		}
	}

	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return [new Subscription(state, parameters), false];
}

function getExistingSubscription(
	subscriptions: SubscriptionsState,
	state: SubscriptionState,
): Subscription | undefined {
	const {values} = subscriptions;
	const {parameters} = state;

	return isKey(parameters.key)
		? values.from.keyed?.get(parameters.key)?.get(parameters.value)
		: values.from.any.get(parameters.value);
}

function getSubscriptionActive(this: InternalSubscription): boolean {
	const state = this[SUBSCRIPTION_SYMBOL];

	return (state.parameters?.isActive?.() ?? true) && state.active;
}

function getSubscriptionsItems(this: InternalSubscriptions): SubscriptionsItems {
	return this[SUBSCRIPTION_SYMBOL].items;
}

function getSubscriptionsValues(this: InternalSubscriptions): SubscriptionsValues {
	return this[SUBSCRIPTION_SYMBOL].values;
}

function createSubscriptionParameters(input: unknown): SubscriptionParameters {
	const values = (isPlainObject(input) ? input : {}) as Partial<SubscriptionParameters>;

	if (values.value == null) {
		throw new Error(SUBSCRIPTION_INVALID_VALUE);
	}

	return {
		isActive: typeof values.isActive === 'function' ? values.isActive : undefined,
		key: isKey(values.key) ? values.key : undefined,
		signal: isInstanceOfConstructor(AbortSignal, values.signal) ? values.signal : undefined,
		value: values.value,
	};
}

function createSubscriptionsParameters(input: unknown): Required<SubscriptionsParameters> {
	const values = (isPlainObject(input) ? input : {}) as Partial<SubscriptionsParameters>;

	let keys: boolean | Set<Key>;

	if (isInstanceOfConstructor(Set, values.keys)) {
		keys = values.keys;
	} else {
		keys = typeof values.keys === 'boolean' ? values.keys : false;
	}

	return {
		keys,
	};
}

function createSubscriptionsState(keys: boolean | Set<Key>): SubscriptionsState {
	return {
		keys,
		items: {
			any: new Set(),
			keyed: keys === false ? undefined : new Map(),
		},
		name: SUBSCRIPTION_STORE,
		values: {
			from: {
				any: new Map(),
				keyed: keys === false ? undefined : new Map(),
			},
			to: {
				any: new Map(),
				keyed: keys === false ? undefined : new Map(),
			},
		},
	};
}

/**
 * Is the value a subscription?
 *
 * @param value Value to check
 * @returns `true` if the value is a subscription, otherwise `false`
 */
export function isSubscription(value: unknown): value is Subscription {
	return isSubscriptionInstance(SUBSCRIPTION_NAME, value);
}

function isSubscriptionInstance(type: string, value: unknown): boolean {
	return (
		typeof value === 'object' &&
		value !== null &&
		SUBSCRIPTION_SYMBOL in value &&
		(value[SUBSCRIPTION_SYMBOL] as PlainObject).name === type
	);
}

/**
 * Is the value a subscriptions store?
 *
 * @param value Value to check
 * @returns `true` if the value is a subscriptions store, otherwise `false`
 */
export function isSubscriptions(value: unknown): value is Subscriptions {
	return isSubscriptionInstance(SUBSCRIPTION_STORE, value);
}

function removeFromStore(
	items: Set<Subscription>,
	values: SubscriptionsValues,
	subscription: Subscription,
	value: unknown,
	key?: Key,
): void {
	items.delete(subscription);

	if (key == null) {
		values.from.any.delete(value);
		values.to.any.delete(subscription);
	} else {
		values.from.keyed?.get(key)?.delete(value);
		values.to.keyed?.get(key)?.delete(subscription);
	}
}

function removeSubscription(this: InternalSubscription): void {
	const state = this[SUBSCRIPTION_SYMBOL];

	if (!state.active) {
		return;
	}

	state.aborter = undefined;
	state.active = false;

	const {items, values} = state.subscriptions;
	const {key, value} = state.parameters;

	state.parameters = undefined as never;
	state.subscriptions = undefined as never;

	if (!isKey(key)) {
		removeFromStore(items.any, values, this, value);

		return;
	}

	const keyed = items.keyed?.get(key);

	/* istanbul ignore if */
	if (items.keyed == null || keyed == null) {
		return;
	}

	removeFromStore(keyed, values, this, value, key);

	if (keyed.size === 0) {
		items.keyed.delete(key);
	}
}

/**
 * Create a subscription store
 *
 * @param parameters Store parameters
 * @returns Subscription store
 */
export function subscriptions<Value = unknown>(
	parameters?: SubscriptionsParameters,
): Subscriptions<Value> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Subscriptions(parameters);
}

// #endregion
