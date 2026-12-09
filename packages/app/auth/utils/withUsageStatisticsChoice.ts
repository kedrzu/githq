import {
    MOBILE_USAGE_CLIENT,
    USAGE_CLIENT_FIELD,
    USAGE_STATISTICS_FIELD,
    USAGE_STATISTICS_OFF_KEY,
    USAGE_STATISTICS_OFF_VALUE,
} from '@githq/github/usageStatistics.js';

import type { BrowserStorage } from '@/services/Browser.js';

/**
 * Marks the body of a request to the Worker's OAuth endpoints for the Worker not to count, when this device has usage
 * statistics off (`localStorage`); in the phone app (`__MOBILE__`) also as the phone's, which the Worker cannot tell
 * from the desktop app's by the origin.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function withUsageStatisticsChoice(
    localStorage: BrowserStorage,
    body: Record<string, string>,
): Record<string, string | boolean> {
    const marked = __MOBILE__ ? { ...body, [USAGE_CLIENT_FIELD]: MOBILE_USAGE_CLIENT } : body;
    return localStorage.getItem(USAGE_STATISTICS_OFF_KEY) === USAGE_STATISTICS_OFF_VALUE
        ? { ...marked, [USAGE_STATISTICS_FIELD]: false }
        : marked;
}
