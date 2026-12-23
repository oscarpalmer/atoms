import type {PlainObject} from '../../models/misc.model';
import {
	RESULT_MESSAGE_TAGGED_PROPERTIES_KEY,
	RESULT_MESSAGE_TAGGED_PROPERTIES_OBJECT,
	RESULT_MESSAGE_TAGGED_TAG_INVALID,
	RESULT_MESSAGE_TAGGED_TAG_TYPE,
	RESULT_MESSAGE_TEMPLATE,
	RESULT_NAME_TAGGED,
	RESULT_SYMBOL_BASE,
	RESULT_TAGGED_RESERVED_KEYS,
	RESULT_TAGGED_RESERVED_TAGS,
	type TaggedErrorClass,
} from '../../models/result.model';
import {isPlainObject} from '../is';
import {toJsonError, toPojoError} from '../json';
import {isTaggedError} from './is';

// #region Functions

/**
 * Get the handler for a tagged error, if there is one
 *
 * @internal
 */
export function getTaggedHandler(
	error: unknown,
	handlers: PlainObject,
): ((error: unknown) => unknown) | undefined {
	if (!isTaggedError(error) || !Object.hasOwn(handlers, error.tag)) {
		return undefined;
	}

	const handler = handlers[error.tag];

	return typeof handler === 'function' ? (handler as (error: unknown) => unknown) : undefined;
}

/**
 * Create a tagged error class with a specific tag
 *
 * @param tag Tag for the error
 * @returns Tagged error class
 */
export function taggedError<Tag extends string>(
	tag: Tag extends 'error' | 'ok' ? never : Tag,
): TaggedErrorClass<Tag> {
	if (typeof tag !== 'string') {
		throw new TypeError(RESULT_MESSAGE_TAGGED_TAG_TYPE);
	}

	if (RESULT_TAGGED_RESERVED_TAGS.has(tag)) {
		throw new TypeError(RESULT_MESSAGE_TAGGED_TAG_INVALID.replace(RESULT_MESSAGE_TEMPLATE, tag));
	}

	class TaggedError extends Error {
		get tag(): Tag {
			return tag;
		}

		constructor(properties?: PlainObject) {
			super();

			(this as PlainObject)[RESULT_SYMBOL_BASE] = RESULT_NAME_TAGGED;

			if (isPlainObject(properties)) {
				validateProperties(properties);

				Object.assign(this, properties);
			} else if (properties != null) {
				throw new TypeError(RESULT_MESSAGE_TAGGED_PROPERTIES_OBJECT);
			}

			this.name = tag;
		}

		toJSON(): PlainObject {
			const json = toPojoError(this) as PlainObject;

			json.name = this.name;
			json.tag = this.tag;

			const keys = Object.keys(this);
			const {length} = keys;

			for (let index = 0; index < length; index += 1) {
				const key = keys[index];

				if (!Object.hasOwn(json, key)) {
					json[key] = toJsonError((this as PlainObject)[key]);
				}
			}

			return json;
		}
	}

	return TaggedError as unknown as TaggedErrorClass<Tag>;
}

function validateProperties(properties: PlainObject): void {
	const keys = Object.keys(properties);
	const {length} = keys;

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];

		if (RESULT_TAGGED_RESERVED_KEYS.has(key)) {
			throw new TypeError(
				RESULT_MESSAGE_TAGGED_PROPERTIES_KEY.replace(RESULT_MESSAGE_TEMPLATE, key),
			);
		}
	}
}

// #endregion
