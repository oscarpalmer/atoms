import {defineConfig} from 'vite-plus';
import rules from './plugin/rules.js';

export default defineConfig({
	base: './',
	fmt: {
		arrowParens: 'avoid',
		bracketSpacing: false,
		singleQuote: true,
		useTabs: true,
	},
	lint: {
		jsPlugins: ['./plugin/index.js'],
		rules: {
			...rules,
			'@oscarpalmer/atoms/attempt': 'off',
			'@oscarpalmer/atoms/value.equal': 'off',
		},
	},
	logLevel: 'silent',
	pack: {
		clean: false,
		deps: {
			resolveDepSubpath: true,
		},
		dts: {
			generator: 'oxc',
		},
		entry: ['./src/**/*.ts'],
		unbundle: true,
	},
	test: {
		benchmark: {
			// The default pattern also matches built files, e.g. `dist/atoms.bench.mjs`
			include: ['test/**/*.bench.ts'],
		},
		coverage: {
			include: ['src/**/*.ts'],
			provider: 'istanbul',
		},
		environment: 'jsdom',
		isolate: false,
		watch: false,
	},
});
