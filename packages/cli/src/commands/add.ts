/*
 * discord-typed — modern, type-safe Discord framework
 * Copyright (C) 2026 naruko_hstk
 * Copyright (C) 2026 Anthropic, PBC
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { defineCommand } from "citty"
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname, isAbsolute, join, relative, resolve } from "pathe"
import { loadDiscordTypedConfig } from "@discord-typed/kit"
import { useLogger } from "discord-typed/logger"

const SAFE_SEGMENT = /^[\w-]+$/

const logger = useLogger("add")

type Generator = (
  name: string,
  options: { category?: string },
) => { relativePath: string; content: string }

const generators: Record<string, Generator> = {
  command: (name, { category }) => ({
    relativePath: category
      ? `commands/${category}/${name}.ts`
      : `commands/${name}.ts`,
    content: `import { defineCommand } from "@discord-typed/kit"

export default defineCommand({
  type: "slash",
  name: ${JSON.stringify(name)},
  description: "TODO: describe ${name}.",
  execute: async (context) => {
    await context.reply({ content: "TODO: implement ${name}" })
  },
})
`,
  }),

  "message-command": (name) => ({
    relativePath: `commands/${name}.ts`,
    content: `import { defineCommand } from "@discord-typed/kit"

export default defineCommand({
  type: "message",
  name: ${JSON.stringify(name)},
  description: "TODO: describe ${name}.",
  execute: async (context) => {
    await context.reply("TODO: implement ${name}")
  },
})
`,
  }),

  event: (name) => ({
    relativePath: `events/${name}.ts`,
    content: `import { defineEvent } from "@discord-typed/kit"

/**
 * Use a Discord Gateway dispatch name like "MESSAGE_CREATE", "GUILD_MEMBER_ADD", etc.
 * https://discord.com/developers/docs/topics/gateway-events
 */
export default defineEvent({
  event: "MESSAGE_CREATE", // TODO: change to the event you want
  execute: (payload) => {
    void payload
  },
})
`,
  }),

  middleware: (name) => ({
    relativePath: `middlewares/${name}.ts`,
    content: `import { defineMiddleware } from "@discord-typed/kit"

export default defineMiddleware({
  name: ${JSON.stringify(name)},
  order: 100,
  execute: (context) => {
    void context
    // Return false to cancel command execution.
    return true
  },
})
`,
  }),

  cron: (name) => ({
    relativePath: `crons/${name}.ts`,
    content: `import { defineCron } from "@discord-typed/kit"

export default defineCron({
  name: ${JSON.stringify(name)},
  schedule: "0 * * * *", // every hour
  execute: () => {
    // TODO
  },
})
`,
  }),

  util: (name, { category }) => ({
    relativePath: category
      ? `utils/${category}/${name}.ts`
      : `utils/shared/${name}.ts`,
    content: `// TODO: implement ${name}
export function ${toCamelCase(name)}(): void {}
`,
  }),

  page: (name) => ({
    relativePath: `pages/${name}.vue`,
    content: `<script setup lang="ts">
// TODO: ${name}
</script>

<template>
  <div>${name}</div>
</template>
`,
  }),

  layout: (name) => ({
    relativePath: `layouts/${name}.vue`,
    content: `<script setup lang="ts">
// TODO: ${name} layout
</script>

<template>
  <slot />
</template>
`,
  }),

  route: (name) => ({
    relativePath: `server/routes/${name}.ts`,
    content: `import { defineEventHandler } from "h3"

export default defineEventHandler(() => ({
  ok: true,
  route: ${JSON.stringify(name)},
}))
`,
  }),
}

export const addCommand = defineCommand({
  meta: {
    name: "add",
    description:
      "Scaffold a new file (command, event, middleware, cron, util, page, layout, route).",
  },
  args: {
    cwd: { type: "string", default: "." },
    type: {
      type: "positional",
      description: `What to add (${Object.keys(generators).join(" | ")}).`,
      required: true,
    },
    name: {
      type: "positional",
      description: "Name of the new file (without extension).",
      required: true,
    },
    category: {
      type: "string",
      description:
        "Optional category folder. For commands: parent folder for /help grouping. For utils: scope (bot/api/web/shared).",
      required: false,
    },
    force: {
      type: "boolean",
      description: "Overwrite if file exists.",
      default: false,
    },
  },
  async run({ args }) {
    const generator = generators[args.type]
    if (!generator) {
      logger.error(
        `Unknown type "${args.type}". Available: ${Object.keys(generators).join(", ")}`,
      )
      process.exit(1)
    }

    if (!SAFE_SEGMENT.test(args.name)) {
      logger.error(
        `Invalid name "${args.name}": only letters, digits, _ and - are allowed.`,
      )
      process.exit(1)
    }
    if (args.category !== undefined && !SAFE_SEGMENT.test(args.category)) {
      logger.error(
        `Invalid category "${args.category}": only letters, digits, _ and - are allowed.`,
      )
      process.exit(1)
    }

    const cwd = resolve(process.cwd(), args.cwd)
    const { config, rootDir } = await loadDiscordTypedConfig({ cwd })
    const srcDir = config.srcDir ?? "src"

    const { relativePath, content } = generator(args.name, {
      category: args.category,
    })
    const absolute = join(rootDir, srcDir, relativePath)

    const relativeToRoot = relative(rootDir, absolute)
    if (relativeToRoot.startsWith("..") || isAbsolute(relativeToRoot)) {
      logger.error(`Refusing to write outside project root: ${absolute}`)
      process.exit(1)
    }

    if (existsSync(absolute) && !args.force) {
      logger.error(`${absolute} already exists (use --force to overwrite)`)
      process.exit(1)
    }

    mkdirSync(dirname(absolute), { recursive: true })
    writeFileSync(absolute, content, "utf8")
    logger.success(`Created ${absolute}`)
  },
})

function toCamelCase(input: string): string {
  return input
    .replace(/[-_](.)/g, (_, char: string) => char.toUpperCase())
    .replace(/^./, (char) => char.toLowerCase())
}
