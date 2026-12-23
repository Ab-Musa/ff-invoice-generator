import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The PDF engine is large, but it only loads when someone makes a PDF.
export default defineConfig({ plugins: [react()], base: './', build: { chunkSizeWarningLimit: 2000 } });
