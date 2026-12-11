import {defineConfig} from 'vite-plus/pack';

let fileSuffix = process.env.FILE_SUFFIX;

fileSuffix ??= 'full';

export default defineConfig({
	copy: [
		{
			from: './dist/index.mjs',
			to: './dist',
			rename: `atoms.${fileSuffix}.mjs`,
		},
	],
	deps: {
		onlyBundle: false,
		resolveDepSubpath: true,
	},
	clean: fileSuffix === 'full',
	entry: './src/index.ts',
	minify: 'dce-only',
});
