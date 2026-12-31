/// <reference types="vitest" />
/// <reference types="vite/client" />
import { defineConfig } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
    plugins: [ tsconfigPaths() ],
    test: {
        coverage: {
            include: [ 'src' ]
        },
        environment: 'jsdom',
        // tv/vega has tests and tools of its own
        exclude: [ '**/node_modules/**', '**/dist/**', 'tv/vega/**' ],
        restoreMocks: true
    }
});
