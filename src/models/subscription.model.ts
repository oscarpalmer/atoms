import type {Aborter} from './aborter.model';
import type {GenericCallback, Key, RequiredKeys} from './misc.model';

// #region Special variables

declare const SUBSCRIPTION_PARAMETERS: unique symbol;

// #endregion

// #region Types

export type InternalSubscription = {
	[SUBSCRIPTION_SYMBOL]: SubscriptionState;
} & Subscription;

export type InternalSubscriptions = {
	[SUBSCRIPTION_SYMBOL]: SubscriptionsState;
} & Subscriptions;

export type Subscription<Parameters extends unknown[] = unknown[]> = {
	/**
	 * Callback parameters _(only exists for types, never at runtime)_
	 */
	readonly [SUBSCRIPTION_PARAMETERS]?: Parameters;

	/**
	 * Is the subscription active?
	 */
	get active(): boolean;

	/**
	 * Unsubscribe from changes
	 */
	unsubscribe(): void;
};

export type SubscriptionError = {
	/**
	 * Error that occurred during the subscription callback execution
	 */
	error: unknown;
	/**
	 * Subscription that caused the error
	 */
	subscription: Subscription;
};

/**
 * Parameters for creating a subscription
 */
export type SubscriptionParameters = {
	/**
	 * Is the owner of the subscription alive? _(defaults to `true`)_
	 */
	isActive?: () => boolean;
	/**
	 * Should the subscription be automatically removed after the first event? _(defaults to `false`)_
	 */
	once?: boolean;
	/**
	 * Signal used to abort the subscription _(defaults to `undefined`)_
	 *
	 * _If the subscription already exists, the signal is added to it, and aborting any of its signals removes the subscription for everyone sharing it_
	 */
	signal?: AbortSignal;
};

export type SubscriptionState = {
	aborters: Map<AbortSignal, Aborter>;
	active: boolean;
	callback: GenericCallback;
	key?: Key;
	name: string;
	onRemoved?: () => void;
	parameters: RequiredKeys<SubscriptionParameters, 'once'>;
	subscriptions: SubscriptionsState;
};

export type Subscriptions = {
	/**
	 * Items of the subscriptions store
	 *
	 * - `any` - Map of callbacks to subscriptions _(for unkeyed subscriptions)_
	 * - `keyed` - Map of keys to maps of callbacks to subscriptions _(for keyed subscriptions)_
	 */
	readonly items: Readonly<SubscriptionsItems>;

	/**
	 * Clear all subscriptions
	 */
	clear(): void;

	/**
	 * Create _(or retrieve)_ a subscription
	 *
	 * @param key Key to identify the subscription
	 * @param callback Subscription callback
	 * @param parameters Subscription parameters
	 * @returns Tuple holding subscription and existing boolean
	 */
	create<Callback extends GenericCallback>(
		key: Key,
		callback: Callback,
		parameters?: SubscriptionParameters,
	): [Subscription<Parameters<Callback>>, boolean];

	/**
	 * Create _(or retrieve)_ a subscription
	 *
	 * @param callback Subscription callback
	 * @param parameters Subscription parameters
	 * @returns Tuple holding subscription and existing boolean
	 */
	create<Callback extends GenericCallback>(
		callback: Callback,
		parameters?: SubscriptionParameters,
	): [Subscription<Parameters<Callback>>, boolean];

	/**
	 * Emit an event to a specific subscription
	 *
	 * _Without an `onError` handler, an error in the callback is thrown as is_
	 *
	 * @param subscription Subscription to emit to _(ignored if it does not belong to the store)_
	 * @param parameters Parameters for the subscription callback
	 */
	emit<Parameters extends unknown[]>(
		subscription: Subscription<Parameters>,
		parameters: NoInfer<Parameters>,
	): void;

	/**
	 * Emit an event to keyed subscriptions
	 *
	 * _Without an `onError` handler, errors in callbacks are thrown as an `AggregateError`_
	 *
	 * @param key Key to identify the subscriptions
	 * @param parameters Parameters for subscription callbacks
	 */
	emit(key: Key, parameters: unknown[]): void;

	/**
	 * Emit an event to unkeyed subscriptions
	 *
	 * _Without an `onError` handler, errors in callbacks are thrown as an `AggregateError`_
	 *
	 * @param parameters Parameters for subscription callbacks
	 */
	emit(parameters: unknown[]): void;
};

/**
 * Parameters for creating a subscription store
 */
export type SubscriptionsParameters = {
	/**
	 * Allow any or specific keys for subscriptions? _(defaults to `false`, which prevents keyed subscriptions)_
	 */
	keys?: boolean | Set<Key>;
	/**
	 * Called when errors occur during subscription handling
	 *
	 * @param errors Subscription errors
	 */
	onError?: (errors: SubscriptionError[]) => void;
};

export type SubscriptionsState = {
	items: SubscriptionsItems;
	keys: boolean | Set<Key>;
	name: string;
	onError?: (errors: SubscriptionError[]) => void;
};

export type SubscriptionsItems = {
	any: Map<GenericCallback, Subscription>;
	keyed?: Map<Key, Map<GenericCallback, Subscription>>;
};

// #endregion

// #region Variables

export const SUBSCRIPTION_MESSAGE_DISALLOWED_KEY = 'Disallowed key for subscription';

export const SUBSCRIPTION_MESSAGE_ERRORS = 'One or more subscription errors occurred';

export const SUBSCRIPTION_MESSAGE_INVALID_CALLBACK = 'A subscription requires a valid callback';

export const SUBSCRIPTION_MESSAGE_INVALID_KEY = 'Invalid key for subscription';

export const SUBSCRIPTION_NAME = 'subscription';

export const SUBSCRIPTION_STORE = 'subscriptions';

export const SUBSCRIPTION_SYMBOL: unique symbol = Symbol('subscription');

// #endregion
