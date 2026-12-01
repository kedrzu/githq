import type { RepositoryStore } from '@/repos/RepositoryStore.js';

/**
 * The numeric REST id of `nameWithOwner`, which an attachment is uploaded to: from the metadata as kept, else read
 * again — metadata kept before the id was read has none. `null` for a repository GitHub does not show the user or
 * that could not be read.
 *
 * @util
 */
export async function readRepositoryDatabaseId(
    repositories: RepositoryStore,
    nameWithOwner: string,
): Promise<number | null> {
    const kept = await repositories.ensure(nameWithOwner);
    if (kept?.databaseId != null) {
        return kept.databaseId;
    }

    const read = await repositories.ensure(nameWithOwner, 0);
    return read?.databaseId ?? null;
}
