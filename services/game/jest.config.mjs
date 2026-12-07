// Jest for services/game (tech-core's backend runner). SWC compiles the
// TypeScript, ours and the workspace packages', to CommonJS for Jest, so the
// tests need no --experimental-vm-modules even though the packages are ES
// modules. Tests import their globals from @jest/globals. The same goes for
// the ES-module-only packages Fastify's inject() requires (cookie 2, through
// light-my-request): Node can require them, Jest's module loader can't.
/** @type {import('jest').Config} */
const config = {
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.test.ts"],
  transform: {
    "^.+\\.(t|j)sx?$": [
      "@swc/jest",
      {
        jsc: { parser: { syntax: "typescript" }, target: "es2022" },
        // ES module syntax in .js files too.
        isModule: "unknown",
        module: { type: "commonjs" },
      },
    ],
  },
  transformIgnorePatterns: ["/node_modules/(?!cookie/)"],
};

export default config;
