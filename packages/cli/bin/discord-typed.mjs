#!/usr/bin/env node
import { runMain } from "../dist/index.mjs"

runMain().catch((error) => {
  console.error(error)
  process.exit(1)
})
