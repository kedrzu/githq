/**
 * `bytes` as base64url without padding (RFC 4648 §5): letters, digits, `-` and `_` only, safe in a URL as it is —
 * an OAuth `state`, a PKCE verifier or challenge.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function encodeBase64Url(bytes: Uint8Array): string {
    return btoa(String.fromCodePoint(...bytes))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replace(/[=]+$/, '');
}
