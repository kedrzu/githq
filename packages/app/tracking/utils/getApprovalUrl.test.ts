/// <reference types="bun" />
import { expect, test } from 'bun:test';

import { getApprovalUrl } from './getApprovalUrl.js';

// `bun test` runs the web build (`__DESKTOP__` is false in `bunfig.toml`). An organization app's link is decided before
// the platform is, so it is the same on the desktop.

test("an organization app's session links to that app's page in the user's GitHub settings", () => {
    expect(getApprovalUrl('https://githq.test', 'Ov23liA7kQ2mX9pR4sTe')).toBe(
        'https://github.com/settings/connections/applications/Ov23liA7kQ2mX9pR4sTe',
    );
});

test("githq's own app's session links to the Worker on the web", () => {
    expect(getApprovalUrl('https://githq.test', null)).toBe('https://githq.test/api/auth/approval');
});
