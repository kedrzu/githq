import { splitIntoChunks } from '@nzyme/utils/array/splitIntoChunks.js';
import { assertNever } from '@nzyme/utils/assertNever.js';

import type { GitHubSdk } from './createGitHubRequester.js';
import type { CheckAnnotationLevel, CheckRunAnnotationFieldsFragment } from './generated.gen.js';

/** GitHub's `nodes(ids:)` takes up to 100 ids. */
const MAX_IDS = 100;

/**
 * A failure or warning GitHub annotated a job's check run with. For a job GitHub failed before it started
 * (`cancelled`, no steps, no log) the only word of why: "The job was not acquired by Runner …".
 */
export interface WorkflowJobAnnotation {
    readonly level: 'failure' | 'warning';
    /** `null` when GitHub gives none, or an empty one. */
    readonly title: string | null;
    readonly message: string;
}

/**
 * Reads the failures and warnings of check runs (`CheckRunAnnotations`), the first 50 of each, by their node ids — an
 * Actions job's `node_id` is its check run's. Asks 100 ids a call; notices are left out. Returns each check run read,
 * by its node id, with its annotations in GitHub's order (none for a clean one).
 *
 * Throws `GitHubApiError` when GitHub refuses any of the calls: one failing chunk fails the whole read.
 */
export async function readCheckRunAnnotations(
    sdk: GitHubSdk,
    ids: readonly string[],
): Promise<Map<string, WorkflowJobAnnotation[]>> {
    const answers = await Promise.all(
        splitIntoChunks(ids, MAX_IDS).map(chunk => sdk.CheckRunAnnotations({ ids: chunk })),
    );

    const annotations = new Map<string, WorkflowJobAnnotation[]>();
    for (const answer of answers) {
        for (const node of answer.nodes) {
            // A node that is no check run answers `{}`.
            if (typeof node?.id === 'string') {
                annotations.set(node.id, readAnnotations(node.annotations?.nodes ?? []));
            }
        }
    }

    return annotations;
}

function readAnnotations(nodes: readonly (CheckRunAnnotationFieldsFragment | null)[]) {
    const annotations: WorkflowJobAnnotation[] = [];
    for (const annotation of nodes) {
        const level = annotation ? readLevel(annotation.annotationLevel) : null;
        if (annotation && level) {
            annotations.push({ level, title: annotation.title || null, message: annotation.message });
        }
    }

    return annotations;
}

function readLevel(level: CheckAnnotationLevel | null) {
    switch (level) {
        case 'FAILURE':
            return 'failure';
        case 'WARNING':
            return 'warning';
        case 'NOTICE':
        case null:
            return null;
        default:
            return assertNever(level);
    }
}
