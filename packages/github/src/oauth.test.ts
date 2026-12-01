import { describe, expect, test } from 'bun:test';

import examples from './oauthClientIdExamples.json' with { type: 'json' };
import oauthClientIds from './oauthClientIds.json' with { type: 'json' };
import { isOAuthAppClientId } from './oauth.js';

describe('isOAuthAppClientId', () => {
    test.each(examples.valid)('accepts %p', id => {
        expect(isOAuthAppClientId(id)).toBe(true);
    });

    test.each(examples.invalid)('refuses %p', id => {
        expect(isOAuthAppClientId(id)).toBe(false);
    });

    test("accepts githq's own production app", () => {
        expect(examples.valid).toContain(oauthClientIds.prod);
    });
});
