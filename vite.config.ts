import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Relative URLs, so the build also works from a sub-folder.
  base: './',
  assetsInclude: ['**/*.bin'],
  // three.js is one large chunk by nature. It loads after the text is on screen.
  build: { chunkSizeWarningLimit: 800 },
});
