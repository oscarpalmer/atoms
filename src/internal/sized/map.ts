import type {GenericCallback} from '../../models/misc.model';
import type {SizedMapOptions} from '../../models/sized.model';
import {getSizedOptions} from './misc';

// #region Types and classes

/**
 * A Map with a maximum size
 *
 * Behavior is similar to a _LRU_ cache, where the least recently used entries are removed
 */
export class SizedMap<SizedKey = unknown, SizedValue = unknown> extends Map<SizedKey, SizedValue> {
	/**
	 * Is `#newest` set? _(`undefined` is a valid key, so it can't be used to mean "no key")_
	 */
	#hasNewestKey = false;

	/**
	 * Most recently added key
	 */
	#newestKey: SizedKey | undefined;

	readonly #maximumSize: number;

	readonly #onEviction: GenericCallback | undefined;

	/**
	 * Is the Map full?
	 */
	get full(): boolean {
		return super.size >= this.#maximumSize;
	}

	/**
	 * Maximum size of the Map
	 */
	get maximum(): number {
		return this.#maximumSize;
	}

	/**
	 * Create a new _SizedMap_ with entries and a maximum size _(2^20)_
	 *
	 * @param entries Array of key-value pairs to initialize the _SizedMap_ with
	 * @template SizedKey Type of the keys in the _SizedMap_
	 * @template SizedValue Type of the values in the _SizedMap_
	 */
	constructor(entries: [SizedKey, SizedValue][]);

	/**
	 * Create a new _SizedMap_ with options
	 *
	 * @param options Options for the _SizedMap_
	 * @template SizedKey Type of the keys in the _SizedMap_
	 * @template SizedValue Type of the values in the _SizedMap_
	 */
	constructor(options: SizedMapOptions<SizedKey, SizedValue>);

	/**
	 * Create a new _SizedMap_ with a maximum size _(but clamped at 2^24)_
	 *
	 * @param maximum Maximum size of the _SizedMap_
	 * @template SizedKey Type of the keys in the _SizedMap_
	 * @template SizedValue Type of the values in the _SizedMap_
	 */
	constructor(maximum: number);

	/**
	 * Create a new _SizedMap_ with _(optional)_ entries and options
	 *
	 * @param entries Array of key-value pairs to initialize the _SizedMap_ with
	 * @param options Options for the _SizedMap_
	 * @template SizedKey Type of the keys in the _SizedMap_
	 * @template SizedValue Type of the values in the _SizedMap_
	 */
	constructor(entries?: [SizedKey, SizedValue][], options?: SizedMapOptions<SizedKey, SizedValue>);

	/**
	 * Create a new _SizedMap_ with _(optional)_ entries and a maximum size
	 *
	 * @param entries Array of key-value pairs to initialize the _SizedMap_ with
	 * @param maximum Maximum size of the _SizedMap_ _(defaults to 2^20; clamped at 2^24)_
	 * @template SizedKey Type of the keys in the _SizedMap_
	 * @template SizedValue Type of the values in the _SizedMap_
	 */
	constructor(entries?: [SizedKey, SizedValue][], maximum?: number);

	constructor(
		first?: [SizedKey, SizedValue][] | number | SizedMapOptions<SizedKey, SizedValue>,
		second?: number | SizedMapOptions<SizedKey, SizedValue>,
	) {
		const [maximum, onEviction] = getSizedOptions(first, second, true);

		super();

		this.#maximumSize = maximum;
		this.#onEviction = onEviction;

		if (Array.isArray(first)) {
			const {length} = first;

			if (length <= maximum) {
				for (let index = 0; index < length; index += 1) {
					this.set(...first[index]);
				}
			} else {
				for (let index = 0; index < maximum; index += 1) {
					this.set(...first[length - maximum + index]);
				}
			}
		}
	}

	/**
	 * @inheritdoc
	 */
	override clear(): void {
		this.#hasNewestKey = false;
		this.#newestKey = undefined;

		super.clear();
	}

	/**
	 * @inheritdoc
	 */
	override delete(key: SizedKey): boolean {
		if (this.#hasNewestKey && key === this.#newestKey) {
			this.#hasNewestKey = false;
			this.#newestKey = undefined;
		}

		return super.delete(key);
	}

	/**
	 * @inheritdoc
	 */
	override get(key: SizedKey): SizedValue | undefined {
		const value = super.get(key);

		if (
			!(this.#hasNewestKey && key === this.#newestKey) &&
			(value !== undefined || super.has(key))
		) {
			this.#setValue(key, value as SizedValue);
		}

		return value;
	}

	/**
	 * Get the value for a key without affecting its recency in the _SizedMap_
	 *
	 * @param key Key to peek
	 * @returns Value for key, or `undefined` if the key does not exist
	 */
	peek(key: SizedKey): SizedValue | undefined {
		return super.get(key);
	}

	/**
	 * @inheritdoc
	 */
	override set(key: SizedKey, value: SizedValue): this {
		return this.#setValue(key, value);
	}

	#setValue(key: SizedKey, value: SizedValue): this {
		let evicted: [SizedKey, SizedValue] | undefined;

		if (!super.delete(key) && super.size >= this.#maximumSize) {
			evicted = super.entries().next().value as [SizedKey, SizedValue];

			super.delete(evicted[0]);
		}

		super.set(key, value);

		this.#hasNewestKey = true;
		this.#newestKey = key;

		// Called last, to allow for the callback to throw or use the Map without affecting the new entry
		if (evicted !== undefined) {
			this.#onEviction?.(evicted[0], evicted[1]);
		}

		return this;
	}
}

// #endregion
