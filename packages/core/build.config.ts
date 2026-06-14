import { defineBuildConfig } from "unbuild"

export default defineBuildConfig({
  entries: [
    "src/index",
    "src/rest",
    "src/gateway",
    "src/types",
    "src/runtime/index",
    "src/logger/index",
    "src/components",
    "src/middleware-builtins",
    "src/embed",
    "src/messages",
    "src/threads",
  ],
  declaration: true,
  clean: true,
  rollup: {
    emitCJS: false,
    esbuild: { target: "node20" },
  },
})
