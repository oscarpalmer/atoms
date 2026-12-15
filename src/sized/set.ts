import {getSizedOptions} from '../internal/sized/misc';

// #region Types

/**
 * A Set with a maximum size
 *
 * Similar to an _LRU_ cache, where the oldest values are removed
 */
export class SizedSet<Value = unknown> extends Set<Value> {
	readonly #maximumSize: number;

	/**
	 * Is the Set full?
	 */
	get full(): boolean {
		return this.size >= this.#maximumSize;
	}

	/**
	 * Maximum size of the Set
	 */
	get maximum(): number {
		return this.#maximumSize;
	}

	/**
	 * Create a new _SizedSet_ with values and a maximum size _(2^20)_
	 *
	 * @param values Values to initialize with
	 * @template Value Type of the values
	 */
	constructor(values: Value[]);

	/**
	 * Create a new _SizedSet_ with a maximum size _(but clamped at 2^24)_
	 *
	 * @param maximum Maximum size _(defaults to 2^20; clamped at 2^24)_
	 * @template Value Type of the values
	 */
	constructor(maximum: number);

	/**
	 * Create a new _SizedSet_ with _(optional)_ values and a maximum size
	 *
	 * @param values Values to initialize with
	 * @param maximum Maximum size _(defaults to 2^20; clamped at 2^24)_
	 * @template Value Type of the values
	 */
	constructor(values?: Value[], maximum?: number);

	constructor(first?: Value[] | number, second?: number) {
		const [maximum] = getSizedOptions(first, second, false);

		super();

		this.#maximumSize = maximum;

		if (Array.isArray(first)) {
			const {length} = first;

			if (length <= maximum) {
				for (let index = 0; index < length; index += 1) {
					this.add(first[index]);
				}
			} else {
				for (let index = 0; index < maximum; index += 1) {
					this.add(first[length - maximum + index]);
				}
			}
		}
	}

	/**
	 * @inheritdoc
	 */
	override add(value: Value): this {
		if (!super.delete(value) && this.size >= this.#maximumSize) {
			super.delete(this.values().next().value as Value);
		}

		return super.add(value);
	}

	/**
	 * Get a value from the _SizedSet_, if it exists _(and optionally move it to the end)_
	 *
	 * @param value Value to get
	 * @param update Update the value's position? _(defaults to `false`)_
	 * @returns Found value, or `undefined`
	 */
	get(value: Value, update?: boolean): Value | undefined {
		if (!super.has(value)) {
			return undefined;
		}

		if (update ?? false) {
			super.delete(value);

			this.add(value);
		}

		return value;
	}
}

// #endregion
