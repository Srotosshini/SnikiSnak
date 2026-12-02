import { fileURLToPath } from "node:url";
import { type Plugin, defineConfig } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";

// HTTPS is needed for the microphone when other laptops open this one by IP address

// vite doesn't watch ../shared by itself, edits there didn't show up until a restart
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
  // Three.js alone is ~700 kB minified, that's expected for this game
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
