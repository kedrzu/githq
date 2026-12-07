import type { RepositoryPermission } from '@githq/github/generated.gen.js';

import type { RepositoryStore } from '@/repos/RepositoryStore.js';

import { SAMPLE_PORTAL_METADATA } from './sampleRepositories.js';

/**
 * A `RepositoryStore` that knows every repository as {@link SAMPLE_PORTAL_METADATA} under its own name, with the
 * signed-in user's role `permission` in it, for a spec or story; it never asks GitHub.
 */
export function createFixedRepositoryStore(permission: RepositoryPermission): RepositoryStore {
    const metadata = { ...SAMPLE_PORTAL_METADATA, viewerPermission: permission };
    return {
        get: name => ({ ...metadata, nameWithOwner: name }),
        viewerProjects: null,
        ensure: name => Promise.resolve({ ...metadata, nameWithOwner: name }),
        ensureViewerProjects: () => Promise.resolve(null),
        complete: value => Promise.resolve(value),
    };
}
