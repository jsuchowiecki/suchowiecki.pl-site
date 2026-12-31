import { existsSync, readFileSync } from 'node:fs';
import savedRun from './last-run.json';

/** A deploy records its own run and names the file in RUN_RECORD. Other builds show the saved run. */
const file = process.env['RUN_RECORD'];
export const lastRun: typeof savedRun =
  file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : savedRun;
