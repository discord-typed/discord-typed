#!/usr/bin/env bun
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

/**
 * One-shot codemod: ensure every source file under packages/{core,cli,kit}/src/**
 * carries the canonical GPL-3.0-or-later header.
 *
 * - If a header already exists (detected by "GNU General Public License" in
 *   the leading comment block), it is REPLACED with the current canonical
 *   version — so re-running picks up new copyright holders.
 * - Otherwise the header is prepended.
 * - A shebang line, if present, is preserved at the top.
 *
 * Idempotent: identical files after run if the header is already current.
 */

import { readFile, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { Glob } from "bun"

const HEADER = `/*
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

`

const ROOT = resolve(import.meta.dir, "..")

const pattern = new Glob("packages/{core,cli,kit}/src/**/*.ts")
const files: string[] = []
for await (const relativePath of pattern.scan({ cwd: ROOT })) {
  files.push(resolve(ROOT, relativePath))
}

/**
 * Strip the existing leading GPL header (if any). Matches a leading C-style
 * block comment that contains "GNU General Public License", followed by any
 * trailing blank line.
 */
function stripExistingHeader(source: string): string {
  if (!source.startsWith("/*")) return source
  const end = source.indexOf("*/")
  if (end === -1) return source
  const block = source.slice(0, end + 2)
  if (!block.includes("GNU General Public License")) return source
  let rest = source.slice(end + 2)
  if (rest.startsWith("\n")) rest = rest.slice(1)
  if (rest.startsWith("\n")) rest = rest.slice(1)
  return rest
}

let updated = 0
let unchanged = 0

for (const file of files) {
  const source = await readFile(file, "utf8")
  const shebangMatch = /^#![^\n]*\n/.exec(source)
  const shebang = shebangMatch ? shebangMatch[0] : ""
  const body = source.slice(shebang.length)
  const stripped = stripExistingHeader(body)
  const next = shebang + HEADER + stripped
  if (next === source) {
    unchanged++
    continue
  }
  await writeFile(file, next, "utf8")
  updated++
}

console.log(`Updated ${updated} file(s); ${unchanged} already up to date.`)
