import { expect, test } from 'bun:test';

import { MOBILE_USAGE_CLIENT, USAGE_CLIENT_FIELD } from '@githq/github/usageStatistics.js';

import { getUsageClient } from './usage.js';
import type { UsageClient } from './usage.js';

const PHONE_MARK = { [USAGE_CLIENT_FIELD]: MOBILE_USAGE_CLIENT };

test.each<[string, Record<string, string>, unknown, UsageClient]>([
    ['no Origin', {}, {}, 'web'],
    ['the Worker’s own origin', { origin: 'https://githq.test' }, {}, 'web'],
    ['the Worker’s own origin and the phone’s mark', { origin: 'https://githq.test' }, PHONE_MARK, 'web'],
    ['the desktop webview’s origin', { origin: 'tauri://localhost' }, {}, 'desktop'],
    ['the native webview’s origin and the phone’s mark', { origin: 'tauri://localhost' }, PHONE_MARK, 'mobile'],
    [
        'the native webview’s origin and an unknown mark',
        { origin: 'tauri://localhost' },
        { [USAGE_CLIENT_FIELD]: 'watch' },
        'desktop',
    ],
    ['another site’s origin', { origin: 'https://githq.test.evil' }, {}, 'desktop'],
])('a request with %s comes from the %s client', (_, headers, body, client) => {
    expect(getUsageClient(new Request('https://githq.test/api/auth/revoke', { headers }), body)).toBe(client);
});
