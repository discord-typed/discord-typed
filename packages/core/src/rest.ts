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

import { $fetch, type $Fetch, type FetchOptions } from "ofetch"
import { consola } from "consola"
import { DISCORD_API_BASE, USER_AGENT } from "./constants.ts"

export interface RestClientOptions {
  token: string
  baseURL?: string
  timeout?: number
  retries?: number
  version?: string
}

export class RestClient {
  readonly #fetch: $Fetch
  readonly #logger = consola.withTag("rest")

  constructor(options: RestClientOptions) {
    const {
      token,
      baseURL = DISCORD_API_BASE,
      timeout = 15_000,
      retries = 3,
      version = "0.0.0",
    } = options

    this.#fetch = $fetch.create({
      baseURL,
      timeout,
      retry: retries,
      retryDelay: 500,
      headers: {
        Authorization: `Bot ${token}`,
        "User-Agent": USER_AGENT(version),
        "Content-Type": "application/json",
      },
      onRequest: ({ request, options: requestOptions }) => {
        this.#logger.debug(
          `${requestOptions.method ?? "GET"} ${String(request)}`,
        )
      },
      onResponseError: ({ response }) => {
        this.#logger.error(
          `Discord API error ${response.status}: ${response.statusText}`,
        )
      },
    })
  }

  get<T>(path: string, requestOptions?: FetchOptions<"json">): Promise<T> {
    return this.#fetch<T>(path, { ...requestOptions, method: "GET" })
  }

  post<T>(
    path: string,
    body?: unknown,
    requestOptions?: FetchOptions<"json">,
  ): Promise<T> {
    return this.#fetch<T>(path, {
      ...requestOptions,
      method: "POST",
      body: body as Record<string, unknown> | null | undefined,
    })
  }

  patch<T>(
    path: string,
    body?: unknown,
    requestOptions?: FetchOptions<"json">,
  ): Promise<T> {
    return this.#fetch<T>(path, {
      ...requestOptions,
      method: "PATCH",
      body: body as Record<string, unknown> | null | undefined,
    })
  }

  put<T>(
    path: string,
    body?: unknown,
    requestOptions?: FetchOptions<"json">,
  ): Promise<T> {
    return this.#fetch<T>(path, {
      ...requestOptions,
      method: "PUT",
      body: body as Record<string, unknown> | null | undefined,
    })
  }

  delete<T>(path: string, requestOptions?: FetchOptions<"json">): Promise<T> {
    return this.#fetch<T>(path, { ...requestOptions, method: "DELETE" })
  }
}

export function createRestClient(options: RestClientOptions): RestClient {
  return new RestClient(options)
}
