import { appendFileSync } from 'node:fs';

/**
 * Prints the outcome, and shows it on the run's summary page too.
 * @util
 */
export function report(text: string) {
    console.info(text);
    if (process.env.GITHUB_STEP_SUMMARY) {
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
    }
}
