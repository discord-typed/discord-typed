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

import { defineCommand, runMain as _runMain, showUsage } from "citty"
import { devCommand } from "./commands/dev.ts"
import { buildCommand } from "./commands/build.ts"
import { deployCommand } from "./commands/deploy.ts"
import { addCommand } from "./commands/add.ts"
import { initCommand } from "./commands/init.ts"
import { buildBanner, GPL_WARRANTY, GPL_CONDITIONS } from "./gpl-notice.ts"
import pkg from "../package.json" with { type: "json" }

const main = defineCommand({
  meta: {
    name: "discord-typed",
    version: pkg.version,
    description:
      "Modern, type-safe Discord framework — built on the official Discord API.",
  },
  args: {
    warranty: {
      type: "boolean",
      description:
        "Show the GPL-3.0-or-later warranty disclaimer (sections 15–16).",
    },
    conditions: {
      type: "boolean",
      description:
        "Show the GPL-3.0-or-later redistribution conditions summary.",
    },
  },
  // GPL §5: short notices that intercept BEFORE any subcommand dispatch so
  // they work as `discord-typed --warranty` without colliding with the bot
  // user's subcommand surface.
  setup({ args }) {
    if (args.warranty) {
      console.log(GPL_WARRANTY)
      process.exit(0)
    }
    if (args.conditions) {
      console.log(GPL_CONDITIONS)
      process.exit(0)
    }
  },
  // GPL §0: when launched without a subcommand (the "interactive entry"),
  // display the copyright notice + warranty disclaimer + source URL.
  // citty quirk: the root `run` ALSO fires after a subcommand finishes,
  // so we have to detect "a subcommand actually matched" and bail early
  // — otherwise every `discord-typed build` would spam the banner.
  async run({ cmd, rawArgs }) {
    const firstPositional = rawArgs.find(
      (argument) => !argument.startsWith("-"),
    )
    if (firstPositional && firstPositional in (cmd.subCommands ?? {})) return
    console.log(buildBanner(pkg.version))
    console.log()
    await showUsage(cmd)
  },
  subCommands: {
    dev: devCommand,
    build: buildCommand,
    deploy: deployCommand,
    add: addCommand,
    init: initCommand,
  },
})

export function runMain(): Promise<void> {
  return _runMain(main)
}

export { main }
