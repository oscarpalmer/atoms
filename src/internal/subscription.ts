import type {GenericCallback, Key, PlainObject, RequiredKeys} from '../models/misc.model';
import {
	SUBSCRIPTION_MESSAGE_DISALLOWED_KEY,
	SUBSCRIPTION_MESSAGE_ERRORS,
	SUBSCRIPTION_MESSAGE_INVALID_CALLBACK,
	SUBSCRIPTION_MESSAGE_INVALID_KEY,
	SUBSCRIPTION_NAME,
	SUBSCRIPTION_STORE,
	SUBSCRIPTION_SYMBOL,
	type InternalSubscription,
	type InternalSubscriptions,
	type Subscription,
	type SubscriptionError,
	type SubscriptionParameters,
	type Subscriptions,
	type SubscriptionsItems,
	type SubscriptionsParameters,
	type SubscriptionsState,
	type SubscriptionState,
} from '../models/subscription.model';
import {createAborter} from './aborter';
import {isKey, isPlainObject} from './is';

// #region Instances

function Subscription(
	this: InternalSubscription,
	state: SubscriptionState,
	parameters: SubscriptionParameters,
): void {
	this[SUBSCRIPTION_SYMBOL] = state;

	addAborter(this, state, parameters);
	addSubscription(this);
}

Subscription.prototype.unsubscribe = removeSubscription;

Object.defineProperty(Subscription.prototype, 'active', {
	enumerable: true,
	get: getSubscriptionActive,
});

function Subscriptions(this: InternalSubscriptions, parameters?: SubscriptionsParameters): void {
	this[SUBSCRIPTION_SYMBOL] = createSubscriptionsState(parameters);
}

Subscriptions.prototype.clear = clearSubscriptions;
Subscriptions.prototype.create = createSubscription;
Subscriptions.prototype.emit = emitSubscriptions;

Object.defineProperty(Subscriptions.prototype, 'items', {
	enumerable: true,
	get: getSubscriptionsItems,
});

// #endregion

// #region Functions

function addAborter(
	instance: InternalSubscription,
	state: SubscriptionState,
	parameters: SubscriptionParameters,
): void {
	const {signal} = parameters;

	if (signal == null || state.aborters.has(signal)) {
		return;
	}

	const aborter = createAborter(signal, () => removeSubscription.call(instance));

	/* istanbul ignore else */
	if (aborter != null) {
		state.aborters.set(signal, aborter);
	}
}

function addSubscription(instance: InternalSubscription): void {
	const state = instance[SUBSCRIPTION_SYMBOL];

	const {key} = state;
	const {items} = state.subscriptions;

	if (!isKey(key)) {
		items.any.set(state.callback, instance);

		return;
	}

	/* istanbul ignore if */
	if (items.keyed == null) {
		return;
	}

	let keyed = items.keyed.get(key);

	if (keyed == null) {
		keyed = new Map();

		items.keyed.set(key, keyed);
	}

	keyed.set(state.callback, instance);
}

function clearSubscriptions(this: InternalSubscriptions): void {
	const {items} = this[SUBSCRIPTION_SYMBOL];

	for (const subscription of items.any.values()) {
		subscription.unsubscribe();
	}

	if (items.keyed != null) {
		for (const keyed of items.keyed.values()) {
			for (const subscription of keyed.values()) {
				subscription.unsubscribe();
			}
		}
	}
}

function createSubscription(
	this: InternalSubscriptions,
	...args: unknown[]
): [Subscription, boolean] {
	let callback: GenericCallback | undefined;
	let key: Key | undefined;
	let params: SubscriptionParameters | undefined;

	if (isKey(args[0])) {
		[key, callback, params] = args as [Key, GenericCallback, SubscriptionParameters];
	} else if (typeof args[0] === 'function') {
		[callback, params] = args as [GenericCallback, SubscriptionParameters];
	} else if (typeof args[1] === 'function') {
		throw new TypeError(SUBSCRIPTION_MESSAGE_INVALID_KEY);
	}

	if (typeof callback !== 'function') {
		throw new TypeError(SUBSCRIPTION_MESSAGE_INVALID_CALLBACK);
	}

	const parameters = createSubscriptionParameters(params);

	if (parameters.signal?.aborted ?? false) {
		throw parameters.signal?.reason;
	}

	const subscriptions = this[SUBSCRIPTION_SYMBOL];

	const state: SubscriptionState = {
		callback,
		key,
		parameters,
		subscriptions,
		aborters: new Map(),
		active: true,
		name: SUBSCRIPTION_NAME,
	};

	const existing = getExistingSubscription(subscriptions, state);

	if (existing != null) {
		const subscription = existing as InternalSubscription;

		addAborter(subscription, subscription[SUBSCRIPTION_SYMBOL], parameters);

		return [existing, true];
	}

	if (subscriptions.keys != null && isKey(key)) {
		if (subscriptions.keys === false) {
			throw new Error(SUBSCRIPTION_MESSAGE_DISALLOWED_KEY);
		} else if (subscriptions.keys !== true && !subscriptions.keys.has(key)) {
			throw new Error(SUBSCRIPTION_MESSAGE_INVALID_KEY);
		}
	}

	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return [new Subscription(state, parameters), false];
}

function createSubscriptionParameters(
	input: unknown,
): RequiredKeys<SubscriptionParameters, 'once'> {
	const values = (isPlainObject(input) ? input : {}) as Partial<SubscriptionParameters>;

	return {
		isActive: typeof values.isActive === 'function' ? values.isActive : undefined,
		once: typeof values.once === 'boolean' ? values.once : false,
		signal: values.signal instanceof AbortSignal ? values.signal : undefined,
	};
}

function createSubscriptionsParameters(
	input: unknown,
): RequiredKeys<SubscriptionsParameters, 'keys'> {
	const values = (isPlainObject(input) ? input : {}) as Partial<SubscriptionsParameters>;

	let keys: boolean | Set<Key>;

	if (values.keys instanceof Set) {
		keys = values.keys;
	} else {
		keys = typeof values.keys === 'boolean' ? values.keys : false;
	}

	return {
		keys,
		onError: typeof values.onError === 'function' ? (values.onError as GenericCallback) : undefined,
	};
}

function createSubscriptionsState(parameters?: SubscriptionsParameters): SubscriptionsState {
	const {keys, onError} = createSubscriptionsParameters(parameters);

	return {
		keys,
		onError,
		items: {
			any: new Map(),
			keyed: keys === false ? undefined : new Map(),
		},
		name: SUBSCRIPTION_STORE,
	};
}

function emitSubscription(
	subscription: Subscription,
	parameters: unknown[],
): SubscriptionError | undefined {
	if (!subscription.active) {
		return;
	}

	const state = (subscription as InternalSubscription)[SUBSCRIPTION_SYMBOL];

	if (state.parameters.once) {
		subscription.unsubscribe();
	}

	let error: SubscriptionError | undefined;

	try {
		state.callback(...parameters);
	} catch (err: unknown) {
		error = {subscription, error: err};
	}

	return error;
}

function emitSubscriptions(this: InternalSubscriptions, first: unknown, second?: unknown): void {
	const state = this[SUBSCRIPTION_SYMBOL];

	const [subscriptions, parameters] = getEmitParameters(state, first, second);

	const errors: SubscriptionError[] = [];

	for (const subscription of subscriptions) {
		const error = emitSubscription(subscription, parameters);

		if (error != null) {
			errors.push(error);
		}
	}

	if (errors.length === 0) {
		return;
	}

	if (typeof state.onError === 'function') {
		state.onError(errors);

		return;
	}

	if (isSubscription(first)) {
		throw errors[0].error;
	}

	throw new AggregateError(
		errors.map(e => e.error),
		SUBSCRIPTION_MESSAGE_ERRORS,
	);
}

function getEmitParameters(
	state: SubscriptionsState,
	first: unknown,
	second: unknown,
): [Subscription[], unknown[]] {
	if (Array.isArray(first)) {
		return [[...state.items.any.values()], first];
	}

	const parameters = Array.isArray(second) ? second : [];

	if (isSubscription(first)) {
		const {subscriptions} = (first as InternalSubscription)[SUBSCRIPTION_SYMBOL];

		return [subscriptions === state ? [first] : [], parameters];
	}

	if (!isKey(first)) {
		throw new TypeError(SUBSCRIPTION_MESSAGE_INVALID_KEY);
	}

	return [[...(state.items.keyed?.get(first)?.values() ?? [])], parameters];
}

function getExistingSubscription(
	subscriptions: SubscriptionsState,
	state: SubscriptionState,
): Subscription | undefined {
	const {key} = state;
	const {items} = subscriptions;

	return isKey(key) ? items.keyed?.get(key)?.get(state.callback) : items.any.get(state.callback);
}

function getSubscriptionActive(this: InternalSubscription): boolean {
	const state = this[SUBSCRIPTION_SYMBOL];

	return (state.parameters?.isActive?.() ?? true) && state.active;
}

function getSubscriptionsItems(this: InternalSubscriptions): SubscriptionsItems {
	return this[SUBSCRIPTION_SYMBOL].items;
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

/**
 * Set the callback for when a subscription is removed, no matter how it was removed
 *
 * _If the subscription has already been removed, the callback will be called immediately_
 *
 * @param subscription Subscription to observe
 * @param callback Callback for when the subscription is removed
 */
export function onSubscriptionRemoved(subscription: Subscription, callback: () => void): void {
	const state = (subscription as InternalSubscription)[SUBSCRIPTION_SYMBOL];

	if (state.active) {
		state.onRemoved = callback;
	} else {
		callback();
	}
}

function removeFromStore(items: SubscriptionsItems, callback: GenericCallback, key?: Key): void {
	if (!isKey(key)) {
		items.any.delete(callback);

		return;
	}

	const keyed = items.keyed?.get(key);

	/* istanbul ignore if */
	if (items.keyed == null || keyed == null) {
		return;
	}

	keyed.delete(callback);

	if (keyed.size === 0) {
		items.keyed.delete(key);
	}
}

function removeSubscription(this: InternalSubscription): void {
	const state = this[SUBSCRIPTION_SYMBOL];

	if (!state.active) {
		return;
	}

	for (const aborter of state.aborters.values()) {
		aborter.cancel();
	}

	state.aborters.clear();

	state.active = false;

	const {onRemoved} = state;
	const {items} = state.subscriptions;

	state.onRemoved = undefined;
	state.parameters = undefined as never;
	state.subscriptions = undefined as never;

	removeFromStore(items, state.callback, state.key);

	onRemoved?.();
}

/**
 * Create a subscription store
 *
 * @param parameters Store parameters
 * @returns Subscription store
 */
export function subscriptions(parameters?: SubscriptionsParameters): Subscriptions {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Subscriptions(parameters);
}

// #endregion
