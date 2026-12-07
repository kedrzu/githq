import { OAUTH_APPROVAL_PATH } from '@githq/github/oauth.js';

/**
 * The link to GitHub's page where the user requests an organisation's approval of the app the session signed in
 * through (G5), `clientId` (`null`: githq's own). Absolute, so a button with it is a plain link out of the app. An
 * organization's own app links to its page in the user's GitHub settings, on every platform. githq's own app: the web
 * links to the Worker, which redirects to GitHub; the desktop app has no Worker and links to GitHub itself, with the
 * client ID it was built with — without one, to the user's list of the apps they authorised.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function getApprovalUrl(origin: string, clientId: string | null): string {
    if (clientId !== null) {
        return getAppSettingsUrl(clientId);
    }

    if (__DESKTOP__) {
        return __GITHUB_CLIENT_ID__ === null
            ? 'https://github.com/settings/applications'
            : getAppSettingsUrl(__GITHUB_CLIENT_ID__);
    }

    return new URL(OAUTH_APPROVAL_PATH, origin).href;
}

function getAppSettingsUrl(clientId: string) {
    return `https://github.com/settings/connections/applications/${clientId}`;
}
