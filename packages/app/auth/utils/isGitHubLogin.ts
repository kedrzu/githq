/** A GitHub login: letters, digits and single hyphens, at most 39 characters, never starting or ending with a hyphen. */
const LOGIN_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

/**
 * Whether `value` has the shape of a GitHub user's or organization's login (`acme-health`).
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function isGitHubLogin(value: string): boolean {
    return LOGIN_PATTERN.test(value);
}
