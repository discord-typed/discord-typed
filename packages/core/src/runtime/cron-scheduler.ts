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

import { Cron } from "croner"
import { useLogger } from "../logger/index.ts"
import type { Client } from "../client.ts"
import type { CronDefinition } from "../types.ts"
import type { LoadedCrons } from "./load-crons.ts"

const logger = useLogger("cron")

export interface CronScheduler {
  /** Start every loaded cron — call after gateway READY. */
  start: () => void
  /** Stop all running crons. Called on shutdown. */
  stop: () => void
  /** Active jobs keyed by definition name. */
  jobs: ReadonlyMap<string, Cron>
}

/**
 * Build a scheduler over the loaded cron definitions. Each cron runs in its
 * own try/catch so one throwing doesn't kill the others. Errors are logged
 * with the cron's name tag.
 */
export function createCronScheduler(
  crons: LoadedCrons,
  client: Client,
): CronScheduler {
  const jobs = new Map<string, Cron>()

  return {
    jobs,
    start() {
      for (const definition of crons.all) {
        const job = createJob(definition, client)
        if (job) jobs.set(definition.name, job)
      }
      if (jobs.size > 0) {
        logger.info(`Started ${jobs.size} cron job(s)`)
      }
    },
    stop() {
      for (const [name, job] of jobs) {
        job.stop()
        logger.debug(`Stopped cron "${name}"`)
      }
      jobs.clear()
    },
  }
}

function createJob(
  definition: CronDefinition,
  client: Client,
): Cron | undefined {
  const jobLogger = useLogger(`cron.${definition.name}`)
  try {
    return new Cron(
      definition.schedule,
      { timezone: definition.timezone },
      async () => {
        try {
          await definition.execute({ client })
        } catch (error) {
          jobLogger.error("threw:", error)
        }
      },
    )
  } catch (error) {
    jobLogger.error(
      `failed to register schedule "${definition.schedule}":`,
      error,
    )
    return undefined
  }
}
