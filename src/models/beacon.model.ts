import {type Subscription, type SubscriptionError, type Subscriptions} from './subscription.model';

// #region Types

/**
 * A beacon is a lighthouse, holding an observable value that can be subscribed to and emitted from
 */
export type Beacon<Value> = {
	/**
	 * Is the beacon active?
	 */
	get active(): boolean;

	/**
	 * Observable that can be subscribed to
	 */
	get observable(): Observable<Value>;

	/**
	 * Current value
	 */
	get value(): Value;

	/**
	 * Deactivate the beacon
	 */
	deactivate(): void;

	/**
	 * Emit a new value
	 *
	 * @param value Value to set and emit
	 * @param finish Finish the beacon after emitting? _(defaults to `false`)_
	 */
	emit(value: Value, finish?: boolean): void;

	/**
	 * Emit an error
	 *
	 * _The beacon stays active after an error, unless `finish` is `true`; finishing with an error does not call `complete`_
	 *
	 * @param value Error to emit
	 * @param finish Finish the beacon after emitting? _(defaults to `false`)_
	 */
	error(value: Error, finish?: boolean): void;

	/**
	 * Finish the beacon
	 */
	finish(): void;

	/**
	 * Get the _JSON_ representation of the beacon
	 *
	 * @returns _JSON_ representation
	 *
	 */
	toJSON(): BeaconJson;
};

/**
 * _JSON_ representation of a beacon
 */
export type BeaconJson = {
	active: boolean;
	value: unknown;
};

export type BeaconOptions<Value> = {
	/**
	 * Method for comparing values for equality
	 *
	 * @param first First value
	 * @param second Second value
	 * @returns `true` if the values are equal, otherwise `false`
	 * @default Object.is
	 */
	equal?: (first: Value, second: Value) => boolean;
	/**
	 * Called when errors occur in subscribers during emission
	 */
	onError?: (errors: SubscriptionError[]) => void;
};

export type BeaconState<Value> = {
	active: boolean;
	observable?: Observable<Value>;
	options: BeaconOptions<Value> & Required<Pick<BeaconOptions<Value>, 'equal'>>;
	subscriptions?: Subscriptions;
	name: typeof BEACON_NAME;
	value: Value;
};

export type InternalBeacon = {
	[BEACON_SYMBOL]: BeaconState<unknown>;
} & Beacon<unknown>;

export type InternalObservable = {
	[BEACON_SYMBOL]: ObservableState<unknown>;
} & Observable<unknown>;

export type InternalObservableIterator = {
	[BEACON_SYMBOL]: ObservableIteratorState;
} & AsyncIterableIterator<unknown, void>;

export type Observable<Value> = {
	/**
	 * Get an async iterator for the values of the observable, starting with the current value
	 *
	 * - Subscribes immediately, and unsubscribes when iteration stops _(e.g., when using `break` in a loop)_
	 * - Values are stored without a limit until they are requested
	 * - Iteration ends when the subscription does _(e.g., when the beacon is finished or deactivated)_, after any stored values
	 * - Iteration fails for any error, after any stored values, even if the beacon stays active
	 *
	 * @returns Async iterator
	 */
	[Symbol.asyncIterator](): AsyncIterableIterator<Value, void>;

	/**
	 * Is the observable active?
	 */
	get active(): boolean;

	/**
	 * Deactivate the observable
	 *
	 * _Removes all subscribers without calling `complete`; the beacon stays active, and its `observable` will be a new instance_
	 */
	deactivate(): void;

	/**
	 * Subscribe to value changes
	 *
	 * @param onNext Callback for when the observable receives a new value
	 * @param onError Callback for when the observable receives an error
	 * @param onComplete Callback for when the observable is completed
	 * @returns Subscription to the observable
	 */
	subscribe(
		onNext: (value: Value) => void,
		onError?: (error: Error) => void,
		onComplete?: () => void,
	): Subscription;

	/**
	 * Subscribe to value changes
	 *
	 * @param observer Observer for changes
	 * @param signal Optional abort signal to cancel the subscription _(without calling `complete`)_
	 * @returns Subscription to the observable
	 */
	subscribe(observer: Observer<Value>, signal?: AbortSignal): Subscription;

	/**
	 * Get the _JSON_ representation of the observable
	 *
	 * @returns _JSON_ representation
	 */
	toJSON(): ObservableJson;
};

/**
 * _JSON_ representation of an observable
 */
export type ObservableJson = {
	active: boolean;
};

export type ObservableIteratorRequest = {
	reject: (error: unknown) => void;
	resolve: (result: IteratorResult<unknown, void>) => void;
};

export type ObservableIteratorState = {
	active: boolean;
	failure?: {error: unknown};
	requests: ObservableIteratorRequest[];
	subscription?: Subscription;
	values: unknown[];
};

export type ObservableState<Value> = {
	active: boolean;
	beacon: BeaconState<Value>;
	name: typeof BEACON_OBSERVABLE;
};

export type Observer<Value> = {
	/**
	 * Callback for when the observable is completed
	 */
	complete?: () => void;
	/**
	 * Callback for when the observable receives an error
	 */
	error?: (error: Error) => void;
	/**
	 * Callback for when the observable receives a new value
	 */
	next?: (value: Value) => void;
};

// #endregion

// #region Variables

export const BEACON_MESSAGE_RETRIEVE = 'Cannot retrieve observable from a closed beacon';

export const BEACON_MESSAGE_SUBSCRIBE = 'Cannot subscribe to a closed observable';

export const BEACON_NAME = 'beacon';

export const BEACON_OBSERVABLE = 'observable';

export const BEACON_SYMBOL: unique symbol = Symbol('beacon');

export const BEACON_TYPE_COMPLETE = 'complete';

export const BEACON_TYPE_ERROR = 'error';

export const BEACON_TYPE_NEXT = 'next';

// #endregion
