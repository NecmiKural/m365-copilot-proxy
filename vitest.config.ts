import { defineConfig } from "vitest/config";

/** Vite hands a `.mjs` script to V8 with its `#!` line intact, and V8 rejects it
 *  ("Invalid or unexpected token"), so a shebang script's test never loads.
 *  Upstream's `scripts/chathub-tones.mjs` carries one (`scripts/metering.mjs`
 *  too); strip it before the transform when it is the first line. */
const stripShebang = () => ({
  name: "strip-shebang",
  enforce: "pre" as const,
  transform(code: string) {
    if (!code.startsWith("#!")) return null;
    const end = code.indexOf("\n");
    return { code: end === -1 ? "" : code.slice(end + 1), map: null };
  },
});

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [stripShebang()],
        test: {
          name: "unit",
          // Several suites import the real auth/model modules, and on this Windows
          // box a full parallel run competes with the running proxy: at the 5 s
          // default they timed out intermittently, and 20 s still did once under a
          // double run. The ceiling only matters when a test really hangs (S55).
          testTimeout: 60_000,
          exclude: ["**/node_modules/**", "**/.test-tmp/**", "**/settlement-native.test.ts"],
        },
      },
      {
        test: {
          name: "settlement-native",
          include: ["packages/proxy-lib/src/settlement-native.test.ts"],
          alias: {
            ws: new URL("./packages/proxy-lib/src/settlement-wire.fixture.ts", import.meta.url).pathname,
            "@m365-copilot/core": new URL("./packages/core/dist/index.mjs", import.meta.url).pathname,
          },
          server: { deps: { inline: ["@m365-copilot/core"] } },
        },
      },
    ],
  },
});
