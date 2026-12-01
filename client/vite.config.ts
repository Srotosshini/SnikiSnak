import { fileURLToPath } from "node:url";
import { type Plugin, defineConfig } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";

// HTTPS is needed for the microphone when other laptops open this one by IP
// address. The Colyseus server is proxied through the same HTTPS origin at
// /colyseus, so the game socket isn't blocked as mixed content (PLAN.md Section 10).
//
// Plain http instead (`npm run play`, `--mode http`, or PLAIN_HTTP=1) is for
// playing on this one computer: localhost counts as secure, so the mic still
// works, and there's no certificate warning.

/**
 * The shared rules live in ../shared, outside this folder, so Vite doesn't watch
 * them by itself: an edit there kept the old version in the browser until the dev
 * server restarted. Watching the folder makes those edits reload like any other.
 */
function watchShared(): Plugin {
  return {
    name: "watch-shared",
    configureServer(server) {
      server.watcher.add(fileURLToPath(new URL("../shared/src", import.meta.url)));
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [watchShared(), ...(mode === "http" || process.env.PLAIN_HTTP === "1" ? [] : [basicSsl()])],
  // Three.js alone is ~700 kB minified; that's expected for this game.
  build: { chunkSizeWarningLimit: 1200 },
  server: {
    host: true,
    port: Number(process.env.CLIENT_PORT) || 5173,
    strictPort: true,
    proxy: {
      "/colyseus": {
        target: "http://localhost:2567",
        ws: true,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/colyseus/, ""),
      },
    },
  },
}));
