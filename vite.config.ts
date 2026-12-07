import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the app from /<repo>/, so use relative asset paths.
export default defineConfig({
  plugins: [react()],
  base: './',
});
