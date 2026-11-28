import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The API writes usage stats to apps/api/data; don't let that trigger page reloads.
  server: { proxy: { '/api': 'http://localhost:8787' }, watch: { ignored: ['**/apps/api/data/**'] } },
});
