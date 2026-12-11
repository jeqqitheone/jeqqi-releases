import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const frontend = fileURLToPath(new URL("./src/frontend/", import.meta.url));

export default defineConfig({
  define: { __JEQQI_DEV_WALLET__: process.env.JEQQI_DEV_WALLET === "1" ? "true" : "false" },
  root: frontend,
  base: "./",
  clearScreen: false,
  server: { host: "127.0.0.1", port: 1420, strictPort: true },
  build: {
    outDir: "dist",
    rolldownOptions: {
      input: {
        main: fileURLToPath(new URL("./src/frontend/index.html", import.meta.url)),
        settings: fileURLToPath(new URL("./src/frontend/settings.html", import.meta.url)),
        adaptive: fileURLToPath(new URL("./src/frontend/adaptive.html", import.meta.url)),
        salah: fileURLToPath(new URL("./src/frontend/salah.html", import.meta.url)),
      },
    },
  },
});
