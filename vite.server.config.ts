import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  build: {
    ssr: true,
    outDir: "dist-server",
    emptyOutDir: true,
    copyPublicDir: false,
    rollupOptions: {
      input: { index: "server/index.ts", "set-password": "server/set-password.ts" },
    },
  },
  ssr: { noExternal: true },
});
