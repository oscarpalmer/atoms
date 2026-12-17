import pkg from '../package.json' with {type: 'json'};
import {packageName} from './helpers.js';
import {allPlugins} from './plugins.js';

export {
	allPlugins,
	arrayPlugins,
	mathPlugins,
	miscPlugins,
	recommendedPlugins,
	stringPlugins,
} from './plugins.js';

/**
 * @typedef {import('eslint').Linter.Config} ESLintConfig
 */
export default {
	configs: {},
	meta: {
		name: packageName,
		version: pkg.version,
	},
	rules: Object.fromEntries(Object.entries(allPlugins).map(([name, {value}]) => [name, value])),
};
