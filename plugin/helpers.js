/**
 * @typedef Name
 * @property {string} full
 * @property {string} short
 */

/**
 * @typedef Plugin
 * @property {string} message
 * @property {string} name
 * @property {string[]} selectors
 * @property {import('eslint').Rule.RuleModule} value
 */

/**
 * @callback Validator
 * @param {import('eslint').Rule.RuleContext} context
 * @param {any} node
 * @returns {boolean}
 */

/**
 * @param {Set<string>} methods
 * @param {string|undefined} prefix
 * @returns {string}
 */
function getMethods(methods, prefix) {
	const array = [...methods];
	const {length} = array;

	let names = '';

	for (let index = 0; index < length; index += 1) {
		const method = array[index];

		const name = prefix == null ? method : `${prefix}.${method}`;

		if (index === 0) {
			names = `'${name}'`;
		} else if (length === 2) {
			names += ` and '${name}'`;
		} else {
			names += index === length - 1 ? `, and '${name}'` : `, '${name}'`;
		}
	}

	return names;
}

/**
 * @param {string} name
 * @param {string} pattern
 * @param {string[]} selectors
 * @param {Validator|undefined} validator
 * @returns {Plugin}
 */
export function getPatternPlugin(name, pattern, selectors, validator) {
	const message = `Prefer using '${name.split('.')[1]}' (@oscarpalmer/atoms) instead of ${pattern}`;

	return {
		message,
		name,
		selectors,
		value: {
			create(context) {
				return {
					[selectors.join(', ')](node) {
						if (validator == null || validator(context, node)) {
							context.report({
								message,
								node,
							});
						}
					},
				};
			},
			meta: {
				docs: {
					description: message,
				},
				type: 'suggestion',
			},
		},
	};
}

/**
 * @param {string} type
 * @param {string} name
 * @param {Set<string>} methods
 * @param {boolean|undefined} isStatic
 * @param {boolean|undefined} isGlobal
 * @param {Validator|undefined} validator
 * @returns {Plugin}
 */
export function getPlugin(type, name, methods, isStatic, isGlobal, validator) {
	const globalMethod = isGlobal ?? false;
	const staticMethod = isStatic ?? false;

	const fullName = `${type}.${name}`;
	const prefix = globalMethod ? undefined : staticMethod ? objects[type] : prefixes[type];

	const message = `Prefer using '${name}' (@oscarpalmer/atoms) instead of ${getMethods(methods, prefix)}`;

	return {
		message,
		name: fullName,
		selectors: getSelectors(type, methods, staticMethod, globalMethod),
		value: {
			create(context) {
				return {
					CallExpression(node) {
						if (
							isCall(type, context, node, methods, staticMethod, globalMethod) &&
							(validator == null || validator(context, node))
						) {
							context.report({
								message,
								node,
							});
						}
					},
				};
			},
			meta: {
				docs: {
					description: message,
				},
				type: 'suggestion',
			},
		},
	};
}

/**
 * Get a record of plugins, using their names as keys
 *
 * @param {Plugin[]} plugins
 * @returns {Record<string, Plugin>}
 */
export function getPlugins(plugins) {
	return Object.fromEntries(plugins.map(plugin => [plugin.name, plugin]));
}

/**
 * @param {string} type
 * @param {Set<string>} methods
 * @param {boolean} isStatic
 * @param {boolean} isGlobal
 * @returns {string[]}
 */
function getSelectors(type, methods, isStatic, isGlobal) {
	const array = [...methods];
	const {length} = array;

	const origin = isGlobal
		? ''
		: isStatic
			? `[callee.object.type="${identifierExpression}"][callee.object.name="${objects[type]}"]`
			: `[callee.object.type="${typeExpressions[type]}"]`;

	const selectors = [];

	for (let index = 0; index < length; index += 1) {
		const method = array[index];

		selectors.push(
			isGlobal
				? `CallExpression[callee.name="${method}"]`
				: `CallExpression[callee.type="${memberExpression}"]${origin}[callee.property.type="${identifierExpression}"][callee.property.name="${method}"]`,
		);
	}

	return selectors;
}

/**
 * @param {import('eslint').Rule.RuleContext} context
 * @param {import('estree').Identifier} node
 * @returns {import('eslint').Scope.Variable|undefined}
 */
export function getVariable(context, node) {
	let scope = context.sourceCode.getScope(node);

	while (scope != null) {
		const variable = scope.set.get(node.name);

		if (variable != null) {
			return variable;
		}

		scope = scope.upper;
	}
}

/**
 * @param {string} type
 * @param {import('eslint').Rule.RuleContext} context
 * @param {import('estree').CallExpression & import('eslint').Rule.NodeParentExtension} node
 * @param {Set<string>} methods
 * @param {boolean} isStatic
 * @param {boolean} isGlobal
 * @returns {boolean}
 */
function isCall(type, context, node, methods, isStatic, isGlobal) {
	const {callee} = node;

	if (isGlobal) {
		return methods.has(callee.name);
	}

	if (callee.type !== memberExpression || !methods.has(callee.property.name)) {
		return false;
	}

	return isStatic
		? isStaticMethod(type, context, node, methods)
		: isInstanceMethod(type, context, node, methods);
}

/**
 * @param {string} type
 * @param {import('eslint').Rule.RuleContext} context
 * @param {import('estree').CallExpression & import('eslint').Rule.NodeParentExtension} node
 * @param {Set<string>} methods
 * @returns {boolean}
 */
function isInstanceMethod(type, context, node, methods) {
	const {object, property} = node.callee;

	if (object.type === literalExpression) {
		return isLiteralMethod(type, context, node, methods);
	}

	if (object.type !== typeExpressions[type]) {
		return property.type === identifierExpression && isLiteralMethod(type, context, node, methods);
	}

	return property.type === identifierExpression;
}

/**
 * @param {string} type
 * @param {import('eslint').Rule.RuleContext} context
 * @param {import('estree').CallExpression & import('eslint').Rule.NodeParentExtension} node
 * @param {Set<string>} methods
 * @returns {boolean}
 */
function isLiteralMethod(type, context, node, _) {
	return isType(type, context, node.callee.object);
}

/**
 * @param {string} type
 * @param {import('eslint').Rule.RuleContext} context
 * @param {import('estree').CallExpression & import('eslint').Rule.NodeParentExtension} node
 * @param {Set<string>} methods
 * @returns {boolean}
 */
function isStaticMethod(type, context, node, _) {
	const {object, property} = node.callee;

	if (object.type !== identifierExpression || object.name !== objects[type]) {
		return false;
	}

	return property.type === identifierExpression;
}

/**
 * @param {string} type
 * @param {import('eslint').Rule.RuleContext} context
 * @param {any} node
 * @returns {boolean}
 */
export function isType(type, context, node) {
	if (node.type !== identifierExpression) {
		return isTypeExpression(type, node);
	}

	const name = getVariable(context, node)?.defs[0]?.name;

	if (name == null) {
		return false;
	}

	const {parent} = name;

	const annotation =
		name.typeAnnotation ?? (parent.type === restElement ? parent.typeAnnotation : undefined);

	if (annotation != null) {
		return isTypeAnnotation(type, annotation.typeAnnotation);
	}

	if (parent.type === variableDeclarator && parent.id === name) {
		return isTypeExpression(type, parent.init);
	}

	return (
		parent.type === assignmentPattern &&
		parent.left === name &&
		isTypeExpression(type, parent.right)
	);
}

/**
 * @param {string} type
 * @param {any} annotation
 * @returns {boolean}
 */
function isTypeAnnotation(type, annotation) {
	switch (annotation.type) {
		case 'TSArrayType':
		case 'TSTupleType':
			return type === 'array';

		case 'TSStringKeyword':
			return type === 'string';

		case 'TSTypeOperator':
			return (
				annotation.operator === 'readonly' && isTypeAnnotation(type, annotation.typeAnnotation)
			);

		case 'TSTypeReference':
			return type === 'array' && arrayTypes.has(annotation.typeName.name);

		default:
			return false;
	}
}

/**
 * @param {string} type
 * @param {any} expression
 * @returns {boolean}
 */
function isTypeExpression(type, expression) {
	switch (expression?.type) {
		case arrayExpression:
			return type === 'array';

		case literalExpression:
			return type === 'string' && typeof expression.value === 'string';

		case 'TemplateLiteral':
			return type === 'string';

		case 'TSAsExpression':
		case 'TSSatisfiesExpression':
			return (
				isTypeAnnotation(type, expression.typeAnnotation) ||
				isTypeExpression(type, expression.expression)
			);

		default:
			return false;
	}
}

const arrayExpression = 'ArrayExpression';

const arrayTypes = new Set(['Array', 'ReadonlyArray']);

const assignmentPattern = 'AssignmentPattern';

const identifierExpression = 'Identifier';

const literalExpression = 'Literal';

const memberExpression = 'MemberExpression';

const objectExpression = 'ObjectExpression';

const objects = {
	array: 'Array',
	math: 'Math',
	promise: 'Promise',
	string: 'String',
	value: 'Object',
};

export const packageName = '@oscarpalmer/atoms';

const prefixes = {
	array: 'Array.prototype',
	string: 'String.prototype',
};

const restElement = 'RestElement';

const typeExpressions = {
	array: arrayExpression,
	string: literalExpression,
	value: objectExpression,
};

const variableDeclarator = 'VariableDeclarator';
