import { OAUTH_SCOPES } from '@githq/github/oauth.js';

/** The parameters of {@link createGitHubAuthorizeUrl}. */
export interface CreateGitHubAuthorizeUrlParams {
    readonly clientId: string;
    /** Where GitHub sends the browser back with the code. */
    readonly redirectUri: string;
    readonly state: string;
    /** The PKCE challenge, for the method `S256`. */
    readonly codeChallenge: string;
}

/**
 * GitHub's consent screen for a native app's sign-in through githq's own OAuth App: every scope githq asks for, the
 * attempt's `state` and its PKCE challenge (S256). The web's sign-in goes there through the Worker instead
 * (`OAUTH_AUTHORIZE_PATH`).
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function createGitHubAuthorizeUrl({
    clientId,
    redirectUri,
    state,
    codeChallenge,
}: CreateGitHubAuthorizeUrlParams): string {
    const url = new URL('https://github.com/login/oauth/authorize');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('scope', OAUTH_SCOPES.join(' '));
    url.searchParams.set('state', state);
    url.searchParams.set('code_challenge', codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    return url.href;
}
