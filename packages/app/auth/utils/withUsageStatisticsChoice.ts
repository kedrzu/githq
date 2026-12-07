import {
    USAGE_STATISTICS_FIELD,
    USAGE_STATISTICS_OFF_KEY,
    USAGE_STATISTICS_OFF_VALUE,
} from '@githq/github/usageStatistics.js';

import type { BrowserStorage } from '@/services/Browser.js';

/**
 * Marks the body of a request to the Worker's OAuth endpoints for the Worker not to count, when this device has usage
 * statistics off (`localStorage`); the body as it is otherwise.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function withUsageStatisticsChoice(
    localStorage: BrowserStorage,
    body: Record<string, string>,
): Record<string, string | boolean> {
    return localStorage.getItem(USAGE_STATISTICS_OFF_KEY) === USAGE_STATISTICS_OFF_VALUE
        ? { ...body, [USAGE_STATISTICS_FIELD]: false }
        : body;
}
