import { defineConfig } from "wxt";
import { TARGET_URL } from "./src/shared/constants.ts";
import production, { extensionManifest } from "./wxt.config.ts";

// Public test identity only; no private key is stored or required.
export const e2eManifest = {
  ...extensionManifest,
  host_permissions: [`${new URL(TARGET_URL).origin}/*`],
  key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsipg6sAcXF3KuDVR/pzkO6IO3cNds//gsAoF8lQ4Q+qlE4XpbM5jZgl/pCv2efC8KSzDwNxHHc0cfyrophhoOLY17MTR5aO03ZR6NVzoU5urJiyZnznSYTAk+nnB3RQg6m1DOeI7PM6foN6AMEbufZosvBIuW/5GzaZ4pe7Zx88ZqsHeCEV1Cc9SiSU+bZXtAo2X71ZL7Gb0oX9yzVHZFd2AhGgq/zRPazVBcgTOn5v4G8LudLDR3wJntzzxU9kk6uRjIqdhOi7tb3qfaIHZeQufy60SSqOC9dkAJFz/Rd15x/HL3ZuDiJRH2/RH8lXjikmciJU8vqO2EftqXgqmLQIDAQAB",
};

export default defineConfig({
  ...production,
  outDir: ".output/e2e",
  manifest: e2eManifest,
});
