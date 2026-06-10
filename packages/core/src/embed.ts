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

import type { APIEmbed } from "./types.ts"

/**
 * Named Discord brand colors + a handful of common UI colors.
 * Stored as RGB integers ready to drop into APIEmbed.color.
 */
export const COLOR = {
  BLURPLE: 0x58_65_f2,
  GREEN: 0x57_f2_87,
  YELLOW: 0xfe_e7_5c,
  FUCHSIA: 0xeb_45_9e,
  RED: 0xed_42_45,
  WHITE: 0xff_ff_ff,
  BLACK: 0x00_00_00,
  GREY: 0x4f_54_5c,
  ORANGE: 0xf2_8a_3c,
  CYAN: 0x42_da_eb,
} as const

export type ColorName = keyof typeof COLOR
export type ColorInput = number | ColorName | `#${string}`

function resolveColor(input: ColorInput): number {
  if (typeof input === "number") return input
  if (input.startsWith("#")) {
    return Number.parseInt(input.slice(1), 16)
  }
  return COLOR[input.toUpperCase() as ColorName] ?? COLOR.BLURPLE
}

export interface EmbedFieldInput {
  name: string
  value: string
  inline?: boolean
}

export interface EmbedAuthorInput {
  name: string
  url?: string
  iconUrl?: string
}

export interface EmbedFooterInput {
  text: string
  iconUrl?: string
}

/**
 * Fluent embed builder. Returns `this` from each setter so calls can chain.
 * When passed to `context.reply({ embeds: [embed] })`, the framework calls
 * `.toJSON()` automatically — no need to spell it out.
 */
export class Embed {
  // Internal storage mirrors APIEmbed shape (snake_case via toJSON()).
  #title?: string
  #description?: string
  #url?: string
  #color?: number
  #timestamp?: string
  #footer?: { text: string; icon_url?: string }
  #image?: { url: string }
  #thumbnail?: { url: string }
  #author?: { name: string; url?: string; icon_url?: string }
  #fields: { name: string; value: string; inline?: boolean }[] = []

  setTitle(value: string): this {
    this.#title = value
    return this
  }

  setDescription(value: string): this {
    this.#description = value
    return this
  }

  setUrl(value: string): this {
    this.#url = value
    return this
  }

  setColor(value: ColorInput): this {
    this.#color = resolveColor(value)
    return this
  }

  /** Pass `Date | number | ISO string`, or omit for "now". */
  setTimestamp(value?: Date | number | string): this {
    if (value === undefined) {
      this.#timestamp = new Date().toISOString()
    } else if (value instanceof Date) {
      this.#timestamp = value.toISOString()
    } else if (typeof value === "number") {
      this.#timestamp = new Date(value).toISOString()
    } else {
      this.#timestamp = value
    }
    return this
  }

  setFooter(input: EmbedFooterInput): this {
    this.#footer = { text: input.text, icon_url: input.iconUrl }
    return this
  }

  setImage(url: string): this {
    this.#image = { url }
    return this
  }

  setThumbnail(url: string): this {
    this.#thumbnail = { url }
    return this
  }

  setAuthor(input: EmbedAuthorInput): this {
    this.#author = {
      name: input.name,
      url: input.url,
      icon_url: input.iconUrl,
    }
    return this
  }

  addField(field: EmbedFieldInput): this {
    if (this.#fields.length >= 25) {
      throw new Error(
        "Discord allows at most 25 fields per embed; .addField rejected",
      )
    }
    this.#fields.push(field)
    return this
  }

  addFields(fields: EmbedFieldInput[]): this {
    for (const field of fields) this.addField(field)
    return this
  }

  /** Wire-shape APIEmbed for serialisation. */
  toJSON(): APIEmbed {
    return {
      title: this.#title,
      description: this.#description,
      url: this.#url,
      color: this.#color,
      timestamp: this.#timestamp,
      footer: this.#footer,
      image: this.#image,
      thumbnail: this.#thumbnail,
      author: this.#author,
      fields: this.#fields.length > 0 ? this.#fields : undefined,
    }
  }
}

/** Type guard so framework reply paths can auto-convert builder → JSON. */
export function isEmbed(value: unknown): value is Embed {
  return value instanceof Embed
}
