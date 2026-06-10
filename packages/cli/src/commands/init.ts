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
import { downloadTemplate } from "giget"
import { resolve } from "pathe"
import { consola } from "consola"
import { useLogger } from "discord-typed/logger"

const logger = useLogger("init")

// Maps short names → giget source URLs.
// Templates live in github:discord-typed/templates/<variant> (synced from monorepo CI).
const TEMPLATES: Record<string, string> = {
  default: "github:discord-typed/templates/default",
  pglite: "github:discord-typed/templates/pglite",
}

export const initCommand = defineCommand({
  meta: {
    name: "init",
    description: "Scaffold a new discord-typed project.",
  },
  args: {
    dir: {
      type: "positional",
      description: "Target directory.",
      required: false,
      default: "my-bot",
    },
    template: {
      type: "string",
      description: `Template name (${Object.keys(TEMPLATES).join(" | ")}) or full giget URL.`,
      default: "default",
    },
    force: {
      type: "boolean",
      description: "Overwrite existing files.",
      default: false,
    },
    install: {
      type: "boolean",
      description: "Run `bun install` after scaffold.",
      default: true,
    },
  },
  async run({ args }) {
    const target = resolve(process.cwd(), args.dir)
    const source = TEMPLATES[args.template] ?? args.template

    logger.start(`Scaffolding ${args.template} → ${target}`)
    try {
      await downloadTemplate(source, { dir: target, force: args.force })
    } catch (error) {
      logger.error(`Failed to download template: ${(error as Error).message}`)
      process.exit(1)
    }
    logger.success("Files written")

    if (args.install) {
      logger.info("Run `bun install` then `dt dev` to start.")
    }

    consola.box(
      [
        "Next steps:",
        `  cd ${args.dir}`,
        args.install ? "  bun install" : null,
        "  cp .env.example .env  # fill in DISCORD_TOKEN, ...",
        "  bun dt dev",
      ]
        .filter(Boolean)
        .join("\n"),
    )
  },
})
