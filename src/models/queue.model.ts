import {toPojoError} from '../internal/json';
import type {Aborter} from './aborter.model';
import type {ErrorJson, GenericAsyncCallback, GenericCallback} from './misc.model';

// #region Types

export type BaseQueueOptions = {
	/**
	 * Automatically start processing the queue when an item is added? _(defaults to `true`)_
	 */
	autostart?: boolean;
	/**
	 * Number of runners to process the queue concurrently _(defaults to `1`)_
	 */
	concurrency?: number;
	/**
	 * Maximum number of items allowed in the queue _(defaults to `0`, which means no limit)_
	 */
	maximum?: number;
};

export type InternalKeyedQueue = {
	[QUEUE_SYMBOL]: KeyedQueueState;
} & KeyedQueue<GenericAsyncCallback, unknown[]>;

export type InternalQueue = {
	[QUEUE_SYMBOL]: QueueState;
} & Queue<GenericAsyncCallback, unknown[]>;

/**
 * A queue that can be used to manage (a)synchronous tasks with a specific key
 */
export type KeyedQueue<
	Callback extends GenericCallback,
	CallbackParameters extends unknown[] = Parameters<Callback>,
> = {
	/**
	 * Get keys of all active queues
	 */
	get active(): string[];

	/**
	 * Does the queue automatically start when the first item is added?
	 */
	get autostart(): boolean;

	/**
	 * Maximum number of runners to process the queue concurrently
	 */
	get concurrency(): number;

	/**
	 * Get keys of all empty queues
	 */
	get empty(): string[];

	/**
	 * Get keys of all full queues
	 */
	get full(): string[];

	/**
	 * Number of items in all queues
	 */
	get items(): Record<string, number>;

	/**
	 * Keys of all queues
	 */
	get keys(): string[];

	/**
	 * Maximum number of items allowed in the queue
	 */
	get maximum(): number;

	/**
	 * Get keys of all paused queues
	 */
	get paused(): string[];

	/**
	 * Number of queues
	 */
	get queues(): number;

	/**
	 * Queue an item for a specific key
	 *
	 * @param key Key to queue the item for
	 * @param parameters Parameters to use when item runs
	 * @param options Optional options for adding the item
	 * @returns Queued item
	 */
	add(
		key: string,
		parameters: Tail<CallbackParameters>,
		options?: QueueAddOptions,
	): Queued<ReturnType<Callback>>;

	/**
	 * Queue an item for a specific key
	 *
	 * @param key Key to queue the item for
	 * @param parameters Parameters to use when item runs
	 * @param signal Optional signal to abort the item
	 * @returns Queued item
	 */
	add(
		key: string,
		parameters: Tail<CallbackParameters>,
		signal?: AbortSignal,
	): Queued<ReturnType<Callback>>;

	/**
	 * Clear all items for a specific key _(or all items for all keys, if no key is provided)_
	 *
	 * @param key Optional key to clear the queue for
	 */
	clear(key?: string): void;

	/**
	 * Is the queue for a specific key active?
	 *
	 * @param key Key to check the queue for
	 * @returns `true` if the queue is active, otherwise `false` _(including when the key has no queue)_
	 */
	isActive(key: string): boolean;

	/**
	 * Is any queue active?
	 *
	 * @returns `true` if at least one queue is active, otherwise `false`
	 */
	isActive(): boolean;

	/**
	 * Is the queue for a specific key empty?
	 *
	 * _A key without a queue is considered empty, even though it is not included in `empty`_
	 *
	 * @param key Key to check the queue for
	 * @returns `true` if the queue is empty, otherwise `false`
	 */
	isEmpty(key: string): boolean;

	/**
	 * Are all queues empty?
	 *
	 * @returns `true` if all queues are empty _(or if there are no queues)_, otherwise `false`
	 */
	isEmpty(): boolean;

	/**
	 * Is the queue for a specific key full?
	 *
	 * @param key Key to check the queue for
	 * @returns `true` if the queue is full, otherwise `false` _(including when the key has no queue)_
	 */
	isFull(key: string): boolean;

	/**
	 * Is any queue full?
	 *
	 * @returns `true` if at least one queue is full, otherwise `false`
	 */
	isFull(): boolean;

	/**
	 * Is the queue for a specific key paused?
	 *
	 * @param key Key to check the queue for
	 * @returns `true` if the queue is paused, otherwise `false` _(including when the key has no queue)_
	 */
	isPaused(key: string): boolean;

	/**
	 * Is any queue paused?
	 *
	 * @returns `true` if at least one queue is paused, otherwise `false`
	 */
	isPaused(): boolean;

	/**
	 * Pause the queue for a specific key _(or all queues, if no key is provided)_
	 *
	 * @param key Optional key to pause the queue for
	 */
	pause(key?: string): void;

	/**
	 * Remove a specific item for a specific key
	 *
	 * @param key Key to remove the item for
	 * @param id ID of the item to remove
	 */
	remove(key: string, id: number): void;

	/**
	 * Remove a queue and its items for a specific key
	 *
	 * _(To remove all items for a specific key, use `clear()` instead)_
	 *
	 * @param key Key to remove the queue for
	 */
	remove(key: string): void;

	/**
	 * Remove all queues and their items
	 */
	remove(): void;

	/**
	 * Resume the queue for a specific key _(or all queues, if no key is provided)_
	 *
	 * @param key Optional key to resume the queue for
	 */
	resume(key?: string): void;
};

export type KeyedQueueJson = {
	active: string[];
	empty: string[];
	full: string[];
	items: Record<string, number>;
	keys: string[];
	paused: string[];
	queues: number;
};

export type KeyedQueueOptions = {
	/**
	 * Remove queues when they become idle? _(defaults to `false`; paused queues are kept until they are resumed)_
	 */
	cleanup?: boolean;
	/**
	 * Callback for when the queue for a key becomes idle _(no running or waiting items)_
	 *
	 * @param key Key of the idle queue
	 */
	onIdle?(key: string): void;
} & BaseQueueOptions;

export type KeyedQueueState = {
	callback: GenericCallback;
	options: Required<KeyedQueueOptions>;
	queues: Map<string, Queue<GenericCallback, Tail<unknown[]>>>;
	type: typeof QUEUE_NAME_KEYED;
};

/**
 * A queue that can be used to manage (a)synchronous tasks
 */
export type Queue<
	Callback extends GenericCallback,
	CallbackParameters extends unknown[] = Parameters<Callback>,
> = {
	/**
	 * Is the queue active?
	 */
	get active(): boolean;

	/**
	 * Does the queue automatically start when the first item is added?
	 */
	get autostart(): boolean;

	/**
	 * Maximum number of runners to process the queue concurrently
	 */
	get concurrency(): number;

	/**
	 * Is the queue empty?
	 */
	get empty(): boolean;

	/**
	 * Is the queue full?
	 */
	get full(): boolean;

	/**
	 * Maximum number of items allowed in the queue
	 */
	get maximum(): number;

	/**
	 * Is the queue paused?
	 */
	get paused(): boolean;

	/**
	 * Number of items in the queue
	 */
	get size(): number;

	/**
	 * Add an item to the queue
	 *
	 * @param parameters Parameters to use when item runs
	 * @param options Optional options for adding the item
	 * @returns Queued item
	 */
	add(parameters: CallbackParameters, options?: QueueAddOptions): Queued<ReturnType<Callback>>;

	/**
	 * Add an item to the queue
	 *
	 * @param parameters Parameters to use when item runs
	 * @param signal Optional signal to abort the item
	 * @returns Queued item
	 */
	add(parameters: CallbackParameters, signal?: AbortSignal): Queued<ReturnType<Callback>>;

	/**
	 * Remove and reject all items in the queue
	 */
	clear(): void;

	/**
	 * Pause the queue
	 *
	 * - Currently running items will not be stopped
	 * - New added items will not run until the queue is resumed
	 */
	pause(): void;

	/**
	 * Remove and reject a specific item in the queue
	 *
	 * @param id ID of queued item
	 */
	remove(id: number): void;

	/**
	 * Resume the queue
	 */
	resume(): void;
};

export type QueueAddOptions = {
	/**
	 * Abort signal to cancel the queued item
	 */
	signal?: AbortSignal;
	/**
	 * Callback for the next time the queue becomes idle _(no running or waiting items)_; called once, even if the item is removed or fails
	 */
	onIdle?(): void;
};

/**
 * An error thrown by the _Queue_ when an operation fails
 */
export class QueueError extends Error {
	constructor(message: string) {
		super(message);

		this.name = QUEUE_ERROR_NAME;
	}

	/**
	 * Get the _JSON_ representation of the error
	 *
	 * @returns _JSON_ representation
	 */
	toJSON(): ErrorJson {
		return toPojoError(this);
	}
}

export type QueueHandleType = 'clear' | 'pause' | 'resume';

/**
 * _JSON_ representation of a queue's state
 */
export type QueueJson = {
	active: boolean;
	empty: boolean;
	full: boolean;
	paused: boolean;
	size: number;
};

export type QueueOptions = {
	/**
	 * Callback for when the queue becomes idle _(no running or waiting items)_
	 */
	onIdle?(): void;
} & BaseQueueOptions;

export type QueueState = {
	callback: GenericCallback;
	handled: GenericCallback[];
	id: number;
	idle: boolean;
	items: Array<QueuedItem>;
	key: string | undefined;
	onIdle: GenericCallback[];
	options: Required<QueueOptions>;
	paused: boolean;
	runners: number;
	type: typeof QUEUE_NAME_QUEUE;
};

/**
 * A queued item
 */
export type Queued<Value> = {
	/**
	 * ID of the queued item _(can be used to remove it from the queue)_
	 */
	readonly id: number;
	/**
	 * Queued promise
	 */
	readonly promise: Promise<Value extends Promise<infer Result> ? Result : Value>;
};

export type QueuedItem = {
	aborter?: Aborter;
	id: number;
	key?: string;
	parameters: unknown[];
	promise: Promise<unknown>;
	reject(reason?: unknown): void;
	resolve(value: unknown): void;
};

export type QueueStatusKey = 'active' | 'empty' | 'full' | 'paused';

type Tail<Values extends any[]> = Values extends [infer _, ...infer Rest] ? Rest : never;

// #endregion

// #region Variables

export const QUEUE_ERROR_NAME = 'QueueError';

export const QUEUE_HANDLE_CLEAR: QueueHandleType = 'clear';

export const QUEUE_HANDLE_PAUSE: QueueHandleType = 'pause';

export const QUEUE_HANDLE_RESUME: QueueHandleType = 'resume';

export const QUEUE_MESSAGE_CALLBACK = `'queue' requires a callback function`;

export const QUEUE_MESSAGE_CLEAR = 'Queue was cleared';

export const QUEUE_MESSAGE_KEY = 'Key must be a non-empty string';

export const QUEUE_MESSAGE_MAXIMUM = 'Queue has reached its maximum size';

export const QUEUE_MESSAGE_REMOVE = 'Item removed from queue';

export const QUEUE_NAME_KEYED = 'keyedQueue';

export const QUEUE_NAME_QUEUE = 'queue';

export const QUEUE_STATUS_ACTIVE: QueueStatusKey = 'active';

export const QUEUE_STATUS_EMPTY: QueueStatusKey = 'empty';

export const QUEUE_STATUS_FULL: QueueStatusKey = 'full';

export const QUEUE_STATUS_PAUSED: QueueStatusKey = 'paused';

export const QUEUE_SYMBOL: unique symbol = Symbol('queue');

// #endregion
