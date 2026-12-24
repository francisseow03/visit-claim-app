import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative paths, so the same build works on GitHub Pages, Firebase Hosting or any folder.
export default defineConfig({ base: './', plugins: [react()] });
