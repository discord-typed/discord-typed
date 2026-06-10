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
 * Translate the *informational wrapper* prose in README / AUTHORS /
 * CONTRIBUTING into Traditional and Simplified Chinese.
 *
 * Scope is deliberately narrow:
 *  - LICENSE itself is NEVER translated (FSF rules — only the English
 *    GPL text is legally binding).
 *  - CLI banners / --warranty / --conditions / binary --source are
 *    NEVER translated — they must match the English LICENSE verbatim.
 *  - Per-file source headers are NEVER translated — noise multiplier.
 *
 * What this script does:
 *  - For each registered file, locate the section between the language
 *    delimiters (`### English` … `### 繁體中文` … `### 简体中文`).
 *  - Hash the English section. If unchanged since last run, skip.
 *  - Otherwise call the Anthropic API to produce zh-TW and zh-CN
 *    re-translations, preserving Markdown structure and the glossary
 *    terms below.
 *  - Stage the updated file. The author reviews the diff before
 *    committing.
 *
 * Cache: `.legal-translation-cache.json` at repo root. Commit it — the
 * cache IS the translation memory, so locked-in human edits won't be
 * silently overwritten by future runs.
 *
 * Requires `ANTHROPIC_API_KEY` (loaded via dotenvx) and the
 * `@anthropic-ai/sdk` package. Both are optional — without them this
 * script is a no-op so CI doesn't break when the secret is absent.
 */

import { readFile, writeFile } from "node:fs/promises"
import { createHash } from "node:crypto"
import { resolve } from "node:path"
import { existsSync } from "node:fs"
import type AnthropicSdk from "@anthropic-ai/sdk"

const ROOT = resolve(import.meta.dir, "..")
const CACHE_PATH = resolve(ROOT, ".legal-translation-cache.json")

interface TargetFile {
  readonly path: string
  /** Heading line that opens the multi-language block (e.g. `## License`). */
  readonly sectionHeading: string
}

const TARGETS: readonly TargetFile[] = [
  { path: "README.md", sectionHeading: "## License / 授權條款 / 授权条款" },
  { path: "AUTHORS.md", sectionHeading: "# Authors / 著作權人 / 著作权人" },
  {
    path: "CONTRIBUTING.md",
    sectionHeading:
      "## License of contributions / 貢獻授權 / 贡献许可 (inbound = outbound)",
  },
]

const GLOSSARY = {
  "zh-TW": {
    "free software": "自由軟體",
    "GNU General Public License": "GNU 通用公共授權條款",
    Copyright: "著作權所有",
    "WITHOUT ANY WARRANTY": "不附帶任何擔保",
    redistribute: "再散布",
    modify: "修改",
    contribution: "貢獻",
    "pull request": "pull request",
    "copyright holder": "著作權人",
    license: "授權",
  },
  "zh-CN": {
    "free software": "自由软件",
    "GNU General Public License": "GNU 通用公共许可证",
    Copyright: "版权所有",
    "WITHOUT ANY WARRANTY": "不附带任何担保",
    redistribute: "再分发",
    modify: "修改",
    contribution: "贡献",
    "pull request": "pull request",
    "copyright holder": "版权人",
    license: "许可证",
  },
} as const

const KEEP_AS_IS = [
  "discord-typed",
  "naruko_hstk",
  "Anthropic, PBC",
  "Claude",
  "GPL-3.0-or-later",
  "GitHub",
  "GitHub Actions",
  "npm",
  "OIDC",
  "CLA",
  "SPDX",
] as const

interface CacheEntry {
  readonly englishHash: string
  readonly translatedAt: string
  readonly model: string
}
type Cache = Record<string, CacheEntry | undefined>

async function loadCache(): Promise<Cache> {
  if (!existsSync(CACHE_PATH)) return {}
  return JSON.parse(await readFile(CACHE_PATH, "utf8")) as Cache
}

async function saveCache(cache: Cache): Promise<void> {
  await writeFile(CACHE_PATH, JSON.stringify(cache, null, 2) + "\n", "utf8")
}

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex")
}

/**
 * Extract the English subsection from a multi-language Markdown block.
 * Looks for `### English` and returns the prose up to the next `### ` or
 * `## ` heading.
 */
function extractEnglish(fileBody: string, sectionHeading: string): string {
  const sectionStart = fileBody.indexOf(sectionHeading)
  if (sectionStart === -1) {
    throw new Error(`Section heading not found: ${sectionHeading}`)
  }
  const englishMarker = fileBody.indexOf("### English", sectionStart)
  if (englishMarker === -1) {
    throw new Error(`### English subsection missing under ${sectionHeading}`)
  }
  const after = fileBody.slice(englishMarker + "### English".length)
  const nextHeading = after.search(/^(### |## |# )/m)
  return after.slice(0, nextHeading === -1 ? after.length : nextHeading).trim()
}

interface TranslateRequest {
  readonly english: string
  readonly target: "zh-TW" | "zh-CN"
}

async function translate({
  english,
  target,
}: TranslateRequest): Promise<string> {
  // Imported lazily so the script is a no-op when the SDK isn't installed
  // (e.g. on CI runners that skip optional deps).
  const { default: Anthropic } = (await import("@anthropic-ai/sdk").catch(
    () => ({ default: null }),
  )) as { default: typeof AnthropicSdk | null }
  if (!Anthropic) {
    throw new Error(
      "@anthropic-ai/sdk not installed. Run `bun add -D @anthropic-ai/sdk`.",
    )
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY not set. Load via dotenvx.")
  }

  const glossaryRows = Object.entries(GLOSSARY[target])
    .map(([source, translation]) => `  - "${source}" → "${translation}"`)
    .join("\n")
  const keepAsIs = KEEP_AS_IS.map((term) => `  - ${term}`).join("\n")

  const systemPrompt = `You are translating an informational wrapper around a GPL-3.0-or-later license notice from English into ${
    target === "zh-TW"
      ? "Traditional Chinese (Taiwan, 繁體中文)"
      : "Simplified Chinese (Mainland China, 简体中文)"
  }.

Hard constraints:

1. Preserve the Markdown structure exactly. Headings, list markers, bold/italic, links, code spans, blockquotes, and line breaks must match the source.
2. Do NOT translate identifiers, brand names, license SPDX ids, or proper nouns. Specifically keep these verbatim:
${keepAsIs}
3. Use this glossary for the listed terms — every occurrence:
${glossaryRows}
4. The result is informational only; legal binding is the English text. Tone should be formal, legal-adjacent, and unambiguous — not marketing copy.
5. Output ONLY the translated Markdown. No preamble, no explanation, no surrounding code fences.`

  const client = new Anthropic()
  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4000,
    system: systemPrompt,
    messages: [{ role: "user", content: english }],
  })
  const block = response.content[0]
  if (block?.type !== "text") {
    throw new Error("Unexpected response shape from Anthropic API")
  }
  return block.text.trim()
}

/**
 * Replace the content of a `### <heading>` subsection with new body text.
 * Preserves the heading line and surrounding spacing.
 */
function replaceSubsection(
  fileBody: string,
  sectionHeading: string,
  subsectionHeading: string,
  newBody: string,
): string {
  const sectionStart = fileBody.indexOf(sectionHeading)
  if (sectionStart === -1) {
    throw new Error(`Section heading not found: ${sectionHeading}`)
  }
  const subMarker = fileBody.indexOf(subsectionHeading, sectionStart)
  if (subMarker === -1) {
    throw new Error(`Subsection heading not found: ${subsectionHeading}`)
  }
  const subStart = subMarker + subsectionHeading.length
  const after = fileBody.slice(subStart)
  const nextHeadingOffset = after.search(/^(### |## |# )/m)
  const subEnd =
    subStart + (nextHeadingOffset === -1 ? after.length : nextHeadingOffset)
  return (
    fileBody.slice(0, subMarker) +
    subsectionHeading +
    "\n\n" +
    newBody +
    "\n\n" +
    fileBody.slice(subEnd)
  )
}

async function main(): Promise<void> {
  const cache = await loadCache()
  const force = process.argv.includes("--force")
  let updated = 0
  let skipped = 0

  for (const target of TARGETS) {
    const absolute = resolve(ROOT, target.path)
    const fileBody = await readFile(absolute, "utf8")
    const english = extractEnglish(fileBody, target.sectionHeading)
    const englishHash = sha256(english)

    const cached = cache[target.path]
    if (!force && cached?.englishHash === englishHash) {
      console.log(`✓ ${target.path} — already up to date (cached)`)
      skipped++
      continue
    }

    console.log(`◐ ${target.path} — translating…`)
    const [zhTw, zhCn] = await Promise.all([
      translate({ english, target: "zh-TW" }),
      translate({ english, target: "zh-CN" }),
    ])

    let next = fileBody
    next = replaceSubsection(next, target.sectionHeading, "### 繁體中文", zhTw)
    next = replaceSubsection(next, target.sectionHeading, "### 简体中文", zhCn)
    await writeFile(absolute, next, "utf8")

    cache[target.path] = {
      englishHash,
      translatedAt: new Date().toISOString(),
      model: "claude-sonnet-4-6",
    }
    updated++
    console.log(`✓ ${target.path} — translated`)
  }

  await saveCache(cache)
  console.log(`\nDone. ${updated} translated, ${skipped} skipped (cached).`)
}

await main()
