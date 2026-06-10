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

import {
  BUTTON_STYLE,
  BUTTON_STYLE_KIND_TO_VALUE,
  CUSTOM_ID_SEPARATORS,
  TEXT_INPUT_STYLE_KIND_TO_VALUE,
  type ButtonStyle,
  type ButtonStyleKind,
  type TextInputStyle,
  type TextInputStyleKind,
} from "./constants.ts"
import type {
  ApiActionRow,
  ApiButton,
  ApiTextInput,
  Component,
  ComponentDefinition,
  Modal,
  ModalDefinition,
  ModalFieldDefinition,
} from "./types.ts"

// ──────────────────────────── custom_id parsing ────────────────────────────

export interface ParsedCustomId {
  group: string
  type: string | undefined
  params: string[]
  tail: string
}

/**
 * Match `customId` against a registered group. Returns the parsed pieces if
 * the id starts with `group` followed by `:` or `_` (or exactly equals group);
 * otherwise null.
 */
export function parseCustomId(
  customId: string,
  group: string,
): ParsedCustomId | null {
  if (customId === group) {
    return { group, type: undefined, params: [], tail: "" }
  }
  if (!customId.startsWith(group)) return null
  const separator = customId[group.length]
  if (!separator || !CUSTOM_ID_SEPARATORS.includes(separator as ":" | "_")) {
    return null
  }
  const tail = customId.slice(group.length + 1)
  const params = tail.split(/[:_]/).filter((segment) => segment.length > 0)
  return { group, type: params[0], params, tail }
}

// ──────────────────────────── builders ────────────────────────────

/** Wrap up to 5 components inside an action row (Discord requirement). */
export function row<T>(...components: T[]): ApiActionRow<T> {
  if (components.length > 5) {
    throw new Error(
      `row() accepts at most 5 components per action row (got ${components.length})`,
    )
  }
  return { type: 1, components }
}

/** Resolve "primary" | number → number, falling back to PRIMARY. */
function resolveButtonStyle(
  style: ButtonStyle | ButtonStyleKind | undefined,
): ButtonStyle {
  if (style === undefined) return BUTTON_STYLE.PRIMARY
  if (typeof style === "number") return style
  return BUTTON_STYLE_KIND_TO_VALUE[style]
}

function resolveEmoji(
  emoji:
    | string
    | { name?: string; id?: string; animated?: boolean }
    | undefined,
): ApiButton["emoji"] {
  if (!emoji) return undefined
  if (typeof emoji === "string") return { name: emoji }
  return emoji
}

/**
 * Build a link button (style 5). Link buttons fire NO interaction — they just
 * open the url. Therefore they don't need custom_id and don't route to a
 * defineComponent handler. Provided here for ergonomics.
 */
export function linkButton(options: {
  url: string
  label?: string
  emoji?: string | { name?: string; id?: string; animated?: boolean }
  disabled?: boolean
}): ApiButton {
  return {
    type: 2,
    style: BUTTON_STYLE.LINK,
    url: options.url,
    label: options.label,
    emoji: resolveEmoji(options.emoji),
    disabled: options.disabled,
  }
}

// ──────────────────────────── Component enhancer ────────────────────────────

/**
 * Enhance a raw ComponentDefinition with typed builder methods.
 * Called by `defineComponent` in kit (kept here so it lives next to the
 * other component-level helpers).
 */
export function makeComponent<TTypes extends readonly string[]>(
  definition: ComponentDefinition<TTypes>,
): Component<TTypes> {
  return {
    ...definition,
    button(options) {
      const baseId = `${definition.group}:${String(options.type)}`
      const customId = options.suffix ? `${baseId}:${options.suffix}` : baseId
      return {
        type: 2,
        style: resolveButtonStyle(options.style),
        label: options.label,
        emoji: resolveEmoji(options.emoji),
        custom_id: customId,
        disabled: options.disabled,
      }
    },
  }
}

// ──────────────────────────── Modal helpers ────────────────────────────

function resolveTextInputStyle(
  style: TextInputStyle | TextInputStyleKind,
): TextInputStyle {
  return typeof style === "number"
    ? style
    : TEXT_INPUT_STYLE_KIND_TO_VALUE[style]
}

function fieldToTextInput(field: ModalFieldDefinition): ApiTextInput {
  return {
    type: 4,
    style: resolveTextInputStyle(field.style),
    // Framework owns the wire-level custom_id; users just name the field.
    custom_id: field.name,
    label: field.label,
    placeholder: field.placeholder,
    required: field.required,
    value: field.value,
    min_length: field.minLength,
    max_length: field.maxLength,
  }
}

export function makeModal<TFields extends readonly ModalFieldDefinition[]>(
  definition: ModalDefinition<TFields>,
): Modal<TFields> {
  if (definition.fields.length > 5) {
    throw new Error(
      `Discord allows at most 5 fields per modal (got ${definition.fields.length}). ` +
        `Split into multiple modals if you need more.`,
    )
  }
  return {
    ...definition,
    build(options) {
      const type = options?.type ? `:${options.type}` : ""
      const suffix = options?.suffix ? `:${options.suffix}` : ""
      return {
        custom_id: `${definition.group}${type}${suffix}`,
        title: options?.title ?? definition.group,
        components: definition.fields.map((field) => ({
          type: 1,
          components: [fieldToTextInput(field)],
        })),
      }
    },
  }
}

// Re-export style constants for use in user code.
export {
  BUTTON_STYLE,
  BUTTON_STYLE_KIND_TO_VALUE,
  TEXT_INPUT_STYLE,
  TEXT_INPUT_STYLE_KIND_TO_VALUE,
} from "./constants.ts"
