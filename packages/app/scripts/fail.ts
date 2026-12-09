/**
 * One line in the form GitHub Actions reports as an error, and a non-zero exit.
 * @util
 */
export function fail(message: string): never {
    console.info(`::error::${message}`);
    process.exit(1);
}
