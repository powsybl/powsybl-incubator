import { defineConfig } from 'vitest/config';
import path from 'path';
import dts from 'vite-plugin-dts';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [
        react({ include: ['demo/**/*.tsx'] }),
        // Declarations land in dist/src/, mirroring the source tree — that is where
        // package.json "types" points. insertTypesEntry/rollupTypes both emit an
        // empty dist/index.d.ts with this entry, so neither is used.
        dts({ tsconfigPath: './tsconfig.build.json' }),
    ],
    build: {
        lib: {
            entry: {
                'network-editor': path.resolve(__dirname, 'src/index.ts'),
            },
            fileName: (format, entryName) => `${entryName}.${format === 'es' ? 'js' : 'cjs'}`,
            formats: ['es', 'cjs']
        },
        rollupOptions: {
            external: ['@powsybl/network-viewer-core'],
        },
    },
    test: {
        environment: 'jsdom',
    },
});
