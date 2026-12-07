import { deepEquals } from '@nzyme/utils/deepEquals.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';
import * as z from 'zod/mini';

import type { RefTreeGroup, RefTreeOrder } from '@/commits/buildRefTree.js';
import { validateStackSeparator } from '@/settings/stackTitles/validateStackSeparator.js';
import { DEFAULT_STACK_TITLE_CONVENTION } from '@/store/stacks/StackTitleConvention.js';
import type { StackTitleConvention } from '@/store/stacks/StackTitleConvention.js';
import type { TrackedProject, TrackedRepository } from '@/tracking/TrackingTypes.js';
import type { WorkflowRefSettings, WorkflowRunsGroupBy } from '@/workflows/WorkflowTypes.js';

/**
 * The user's settings in the shape of the settings repository's `settings.json` (D13): every repository and project
 * the user ever tracked, in their order, each saying whether it is tracked now. Entries are never removed —
 * untracking sets `tracking: false`, so an entry tracked again returns to its old place.
 *
 * The document and its entries keep the fields this build does not know, so a build older than the one that added a
 * field writes it back untouched (D13).
 */
export interface SettingsDocument {
    /** Raised only for a change an older build cannot carry; a new field is optional and keeps `version` (D13). */
    readonly version: 1;
    readonly repositories: readonly SettingsRepository[];
    readonly projects: readonly SettingsProject[];
    /**
     * Whether the short UI animations play, as written in the file: read it with {@link readAnimations}, which treats
     * absent or unknown as on.
     */
    readonly animations?: unknown;
    /**
     * Whether anonymous usage statistics are shared, as written in the file: read it with {@link readUsageStatistics},
     * which treats absent or unknown as on.
     */
    readonly usageStatistics?: unknown;
    /**
     * What the first key of a code review's comment box does with no draft open (code-review D17, D34), as written in
     * the file: a newer build's value is kept until the user changes it, so read it with {@link readReviewCommentChoice}.
     */
    readonly reviewCommentChoice?: unknown;
    /**
     * How a repository's branches and tags are each ordered in its ref list, the same in every repository (CH60), as
     * written in the file: an object of `branches` and `tags`, each a newer build's value kept until the user changes
     * that group's order, so read it with {@link readRefSort}.
     */
    readonly refSort?: unknown;
    /**
     * The address each owner's merges commit with by default, an object of owner login to address, as written in the
     * file: an owner absent from it takes GitHub's default, a value not understood is kept until the user changes that
     * owner's choice, so read it with {@link readOwnerCommitEmail} and write it with {@link writeOwnerCommitEmail}.
     */
    readonly commitEmails?: unknown;
    /**
     * The maximum width of the full-screen item page's box, as written in the file: a value not understood is kept
     * until the user changes it, so read it with {@link readMaxWidth}.
     */
    readonly itemPageWidth?: unknown;
    /**
     * The maximum width of a code review's diff box, as written in the file: a value not understood is kept until the
     * user changes it, so read it with {@link readMaxWidth}.
     */
    readonly reviewDiffWidth?: unknown;
    /**
     * How a workflow's runs are shown, one setting for every workflow (`{ groupBy }`), as written in the file: the
     * object may hold keys a newer build added, so read it with {@link readWorkflowRunsGroupBy} and write it with
     * {@link writeWorkflowRunsGroupBy}.
     */
    readonly workflowRuns?: unknown;
    /**
     * The typography — a preset and each role's font, size and line height — as written in the file: each field is read
     * on its own and one not understood is kept until the user changes it, so read it with `readTypography` and write it
     * with `writeTypography` (`@/typography/readTypography.ts`).
     */
    readonly typography?: unknown;
    /**
     * How pull request titles name their stack in every repository without its own (stacked PRs D4), `{ enabled,
     * separators }` as written in the file: a value not understood is kept until the user changes it, so read it with
     * {@link readStackTitles} and write it with {@link writeStackTitles}.
     */
    readonly stackTitles?: unknown;
    readonly [field: string]: unknown;
}

/** How a code review's comment goes out with no draft open: as a single comment, or into a draft review (code-review D17). */
export type ReviewCommentChoice = 'single' | 'draft';

/** The order of each group of a repository's ref list: newest first or by name (CH60). */
export interface RefSort {
    readonly branches: RefTreeOrder;
    readonly tags: RefTreeOrder;
}

/** A box's maximum width: a whole number of pixels, or `'full'` for no maximum. */
export type MaxWidth = number | 'full';

/** A repository of {@link SettingsDocument}, named by `nameWithOwner`. */
export interface SettingsRepository extends TrackedRepository {
    readonly tracking: boolean;
    /**
     * The repository's own stack title convention, as written in the file: absent, it follows the global one
     * ({@link SettingsDocument.stackTitles}); read it with {@link readRepositoryStackTitles} and write it with
     * {@link writeRepositoryStackTitles}.
     */
    readonly stackTitles?: unknown;
    readonly [field: string]: unknown;
}

/** A project of {@link SettingsDocument}, named by `id`. */
export interface SettingsProject extends TrackedProject {
    readonly tracking: boolean;
    readonly [field: string]: unknown;
}

/** A document of no repository and no project. */
export const EMPTY_SETTINGS_DOCUMENT: SettingsDocument = { version: 1, repositories: [], projects: [] };

/** What {@link parseSettings} made of a settings file. */
export type ParsedSettings =
    | { readonly kind: 'ok'; readonly document: SettingsDocument }
    /** Not JSON, or not a document: an entry not understood, or two naming the same repository or project. */
    | { readonly kind: 'unreadable' }
    /** Written by a newer githq, which raised `version` for a change this build cannot carry (D13). */
    | { readonly kind: 'newer'; readonly version: number };

/** A repository's `workflows` while its entry has none, or one this build does not understand (actions D5, D14). */
export const DEFAULT_WORKFLOW_SETTINGS: WorkflowRefSettings = { defaultBranch: true, refs: [] };

const WorkflowSettingsSchema = z.object({ defaultBranch: z.boolean(), refs: z.array(z.string()) });

const StackTitlesSchema = z.object({ enabled: z.boolean(), separators: z.array(z.string()) });

const VersionSchema = z.looseObject({ version: z.int() });

const RepositorySchema = z.looseObject({
    nameWithOwner: z.string(),
    id: z.string(),
    tracking: z.boolean(),
});

const ProjectSchema = z.looseObject({
    id: z.string(),
    owner: z.string(),
    ownerKind: z.enum(['user', 'org']),
    number: z.number(),
    title: z.string(),
    tracking: z.boolean(),
});

const DocumentSchema = z.looseObject({
    version: z.literal(1),
    repositories: z.array(RepositorySchema),
    projects: z.array(ProjectSchema),
});

/** A document of version 1 whose entries are read one by one. */
const LenientDocumentSchema = z.looseObject({
    version: z.literal(1),
    repositories: z.optional(z.array(z.unknown())),
    projects: z.optional(z.array(z.unknown())),
});

/**
 * Reads the text of `settings.json`. Strict, unlike {@link readSettingsDocument}: anything not understood makes the
 * whole file unreadable, so a sync stops rather than overwrite what it could not read (D12). A field it does not
 * know is not "not understood": it is kept.
 * @__NO_SIDE_EFFECTS__
 */
export function parseSettings(text: string): ParsedSettings {
    let stored: unknown;
    try {
        stored = JSON.parse(text);
    } catch {
        return { kind: 'unreadable' };
    }

    const versioned = VersionSchema.safeParse(stored);
    if (!versioned.success) {
        return { kind: 'unreadable' };
    }

    if (versioned.data.version > 1) {
        return { kind: 'newer', version: versioned.data.version };
    }

    const parsed = DocumentSchema.safeParse(stored);
    if (
        !parsed.success ||
        hasDuplicates(parsed.data.repositories.map(repository => repository.nameWithOwner)) ||
        hasDuplicates(parsed.data.projects.map(project => project.id))
    ) {
        return { kind: 'unreadable' };
    }

    return { kind: 'ok', document: parsed.data };
}

/**
 * The text of `settings.json` for `document` (D13): formatted, the known keys in a stable order and the unknown ones
 * after them as they came, a trailing newline — so each change reads as a small diff on github.com.
 * @__NO_SIDE_EFFECTS__
 */
export function serializeSettings(document: SettingsDocument): string {
    const {
        version,
        repositories,
        projects,
        reviewCommentChoice,
        refSort,
        commitEmails,
        itemPageWidth,
        reviewDiffWidth,
        workflowRuns,
        animations,
        typography,
        usageStatistics,
        stackTitles,
        ...rest
    } = document;
    const ordered: SettingsDocument = {
        version,
        repositories: repositories.map(({ nameWithOwner, id, tracking, ...unknown }) => ({
            nameWithOwner,
            id,
            tracking,
            ...unknown,
        })),
        projects: projects.map(({ id, owner, ownerKind, number, title, tracking, ...unknown }) => ({
            id,
            owner,
            ownerKind,
            number,
            title,
            tracking,
            ...unknown,
        })),
        reviewCommentChoice,
        refSort,
        commitEmails,
        itemPageWidth,
        reviewDiffWidth,
        workflowRuns,
        animations,
        typography,
        usageStatistics,
        stackTitles,
        ...rest,
    };
    return `${JSON.stringify(ordered, null, 2)}\n`;
}

/**
 * The document in `stored`, `null` when it is not one of version 1. An entry not understood is left out, as is a
 * second entry naming the same repository or project.
 */
export function readSettingsDocument(stored: unknown): SettingsDocument | null {
    const parsed = LenientDocumentSchema.safeParse(stored);
    if (!parsed.success) {
        return null;
    }

    const repositories: SettingsRepository[] = [];
    for (const entry of parsed.data.repositories ?? []) {
        const repository = RepositorySchema.safeParse(entry);
        if (repository.success && !repositories.some(other => other.nameWithOwner === repository.data.nameWithOwner)) {
            repositories.push(repository.data);
        }
    }

    const projects: SettingsProject[] = [];
    for (const entry of parsed.data.projects ?? []) {
        const project = ProjectSchema.safeParse(entry);
        if (project.success && !projects.some(other => other.id === project.data.id)) {
            projects.push(project.data);
        }
    }

    return { ...parsed.data, repositories, projects };
}

/**
 * The repository's `workflows` setting (actions D14): {@link DEFAULT_WORKFLOW_SETTINGS} for no entry, an entry without
 * it, or a value not understood — which stays in the file as it is until the user changes the setting.
 * @__NO_SIDE_EFFECTS__
 */
export function readWorkflowSettings(repository: SettingsRepository | undefined): WorkflowRefSettings {
    const parsed = WorkflowSettingsSchema.safeParse(repository?.workflows);
    return parsed.success ? parsed.data : DEFAULT_WORKFLOW_SETTINGS;
}

/** What {@link writeWorkflowSettings} writes where. */
export interface WriteWorkflowSettingsParams {
    readonly document: SettingsDocument;
    /** The repository whose entry takes it. */
    readonly nameWithOwner: string;
    readonly settings: WorkflowRefSettings;
}

/**
 * The document with the repository's `workflows` set to `settings` — over the fields a newer githq may have added to
 * the object, which stay (D13); `null` when it has no entry of the repository or holds that value already.
 * @__NO_SIDE_EFFECTS__
 */
export function writeWorkflowSettings(params: WriteWorkflowSettingsParams): SettingsDocument | null {
    const { document, nameWithOwner, settings } = params;
    const repository = document.repositories.find(entry => entry.nameWithOwner === nameWithOwner);
    if (!repository) {
        return null;
    }

    const previous = isPlainObject(repository.workflows) ? repository.workflows : {};
    const workflows = { ...previous, defaultBranch: settings.defaultBranch, refs: [...settings.refs] };
    if (deepEquals(workflows, repository.workflows)) {
        return null;
    }

    return {
        ...document,
        repositories: document.repositories.map(entry => (entry === repository ? { ...entry, workflows } : entry)),
    };
}

/**
 * Whether animations play; on unless the document says exactly `false` (absent or a newer build's value reads as on).
 * @__NO_SIDE_EFFECTS__
 */
export function readAnimations(document: SettingsDocument): boolean {
    return document.animations !== false;
}

/**
 * Whether usage statistics are shared; on unless the document says exactly `false` (absent or a newer build's value
 * reads as on).
 * @__NO_SIDE_EFFECTS__
 */
export function readUsageStatistics(document: SettingsDocument): boolean {
    return document.usageStatistics !== false;
}

/**
 * The way the document chooses for a code review's comment; absent or not known to this build (a newer one's), single.
 * @__NO_SIDE_EFFECTS__
 */
export function readReviewCommentChoice(document: SettingsDocument): ReviewCommentChoice {
    return document.reviewCommentChoice === 'draft' ? 'draft' : 'single';
}

/**
 * The order the document chooses for each group of the ref list; for a group absent or not known to this build (a newer
 * one's), newest first — each group on its own, whatever the other holds.
 * @__NO_SIDE_EFFECTS__
 */
export function readRefSort(document: SettingsDocument): RefSort {
    const written = isPlainObject(document.refSort) ? document.refSort : {};
    return { branches: readRefTreeOrder(written.branches), tags: readRefTreeOrder(written.tags) };
}

/** What {@link writeRefSort} writes. */
export interface WriteRefSortParams {
    readonly document: SettingsDocument;
    readonly group: RefTreeGroup;
    readonly order: RefTreeOrder;
}

/**
 * The document with the group's order set to `order` — over what else the file's `refSort` holds (the other group's
 * value, a newer build's fields), which stays (D13); `null` when the group reads as that order already, so a value not
 * understood stays until the user picks the other order.
 * @__NO_SIDE_EFFECTS__
 */
export function writeRefSort(params: WriteRefSortParams): SettingsDocument | null {
    const { document, group, order } = params;
    if (readRefSort(document)[group] === order) {
        return null;
    }

    const previous = isPlainObject(document.refSort) ? document.refSort : {};
    return { ...document, refSort: { ...previous, [group]: order } };
}

/**
 * The address the owner's merges commit with by default; `null` for GitHub's default — the owner absent, or a value
 * not understood (a newer build's), which stays in the file until the user changes it. Owners compare without regard
 * to case, as GitHub's logins do.
 * @__NO_SIDE_EFFECTS__
 */
export function readOwnerCommitEmail(document: SettingsDocument, owner: string): string | null {
    const emails = isPlainObject(document.commitEmails) ? document.commitEmails : {};
    const key = Object.keys(emails).find(other => isSameLogin(other, owner));
    const email = key === undefined ? undefined : emails[key];
    return typeof email === 'string' && email !== '' ? email : null;
}

/** What {@link writeOwnerCommitEmail} writes. */
export interface WriteOwnerCommitEmailParams {
    readonly document: SettingsDocument;
    /** The owner's login, in the spelling to write (the part of `nameWithOwner` before the `/`). */
    readonly owner: string;
    /** The address, `null` for GitHub's default, which removes the owner's key. */
    readonly email: string | null;
}

/**
 * The document with the owner's default commit email set — over the other owners' keys and a newer build's, which
 * stay (D13); a key of the owner in another case is replaced. Choosing GitHub's default removes the key, and the map
 * with it once empty, so a file that never had a choice stays as it was. `null` when the owner reads as that already,
 * so a value not understood stays until the user picks another.
 * @__NO_SIDE_EFFECTS__
 */
export function writeOwnerCommitEmail(params: WriteOwnerCommitEmailParams): SettingsDocument | null {
    const { document, owner, email } = params;
    if (readOwnerCommitEmail(document, owner) === email) {
        return null;
    }

    const previous = isPlainObject(document.commitEmails) ? document.commitEmails : {};
    const others = Object.entries(previous).filter(([key]) => !isSameLogin(key, owner));
    const entries = email === null ? others : [...others, [owner, email]];
    if (entries.length > 0) {
        return { ...document, commitEmails: Object.fromEntries(entries) };
    }

    const { commitEmails: _removed, ...rest } = document;
    return rest;
}

/**
 * The address the repository's merges commit with, tri-state: `undefined` to inherit the owner's choice (the entry has
 * none, or a value not understood, which stays in the file), `null` for GitHub's default chosen for this repository,
 * a string for that address.
 * @__NO_SIDE_EFFECTS__
 */
export function readRepositoryCommitEmail(repository: SettingsRepository | undefined): string | null | undefined {
    const email = repository?.commitEmail;
    if (email === null) {
        return null;
    }

    return typeof email === 'string' && email !== '' ? email : undefined;
}

/** What {@link writeRepositoryCommitEmail} writes where. */
export interface WriteRepositoryCommitEmailParams {
    readonly document: SettingsDocument;
    /** The repository whose entry takes it. */
    readonly nameWithOwner: string;
    /** `undefined` inherits the owner's choice and removes the key, `null` is GitHub's default, a string that address. */
    readonly email: string | null | undefined;
}

/**
 * The document with the repository's `commitEmail` set; `null` when it has no entry of the repository or reads as that
 * choice already, so a value not understood stays until the user changes the choice.
 * @__NO_SIDE_EFFECTS__
 */
export function writeRepositoryCommitEmail(params: WriteRepositoryCommitEmailParams): SettingsDocument | null {
    const { document, nameWithOwner, email } = params;
    const repository = document.repositories.find(entry => entry.nameWithOwner === nameWithOwner);
    if (!repository || readRepositoryCommitEmail(repository) === email) {
        return null;
    }

    const { commitEmail: _removed, ...rest } = repository;
    const written = email === undefined ? rest : { ...repository, commitEmail: email };
    return {
        ...document,
        repositories: document.repositories.map(entry => (entry === repository ? written : entry)),
    };
}

/**
 * A maximum width as written in the file: a positive whole number of pixels or `'full'`; `null` for absent or not
 * understood (`0`, a negative or fractional number, another string), so the view falls back to its default.
 * @__NO_SIDE_EFFECTS__
 */
export function readMaxWidth(value: unknown): MaxWidth | null {
    if (value === 'full') {
        return 'full';
    }

    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

/**
 * How the document groups a workflow's runs; absent, or a value not known to this build (a newer one's), none.
 * @__NO_SIDE_EFFECTS__
 */
export function readWorkflowRunsGroupBy(document: SettingsDocument): WorkflowRunsGroupBy {
    const groupBy = isPlainObject(document.workflowRuns) ? document.workflowRuns.groupBy : undefined;
    switch (groupBy) {
        case 'status':
        case 'ref':
        case 'event':
        case 'day':
        case 'actor':
            return groupBy;
        default:
            return 'none';
    }
}

/**
 * The document with `workflowRuns.groupBy` set — over the keys a newer githq may have added to the object, which stay
 * (D13): the merge takes the object as one value, so dropping them here would drop them from the file. `null` when it
 * reads as that already, so a newer build's value stays until the user picks something else.
 * @__NO_SIDE_EFFECTS__
 */
export function writeWorkflowRunsGroupBy(
    document: SettingsDocument,
    groupBy: WorkflowRunsGroupBy,
): SettingsDocument | null {
    if (readWorkflowRunsGroupBy(document) === groupBy) {
        return null;
    }

    const previous = isPlainObject(document.workflowRuns) ? document.workflowRuns : {};
    return { ...document, workflowRuns: { ...previous, groupBy } };
}

/**
 * How titles name their stack in every repository without its own; {@link DEFAULT_STACK_TITLE_CONVENTION} while absent
 * or not understood (a newer build's, or one that breaks the separator rules), which stays in the file until the user
 * changes it.
 * @__NO_SIDE_EFFECTS__
 */
export function readStackTitles(document: SettingsDocument): StackTitleConvention {
    return readStackTitleConvention(document.stackTitles) ?? DEFAULT_STACK_TITLE_CONVENTION;
}

/**
 * The document with the global stack title convention replaced whole by `convention`; `null` when it breaks the
 * separator rules or reads as that already, so a value not understood stays until the user changes the setting.
 * @__NO_SIDE_EFFECTS__
 */
export function writeStackTitles(
    document: SettingsDocument,
    convention: StackTitleConvention,
): SettingsDocument | null {
    const written = readStackTitleConvention(convention);
    if (!written || deepEquals(readStackTitles(document), written)) {
        return null;
    }

    return { ...document, stackTitles: written };
}

/**
 * The repository's own stack title convention; `undefined` to follow the global one — no entry, an entry without it,
 * or a value not understood, which stays in the file until the user changes it.
 * @__NO_SIDE_EFFECTS__
 */
export function readRepositoryStackTitles(
    repository: SettingsRepository | undefined,
): StackTitleConvention | undefined {
    return readStackTitleConvention(repository?.stackTitles) ?? undefined;
}

/** What {@link writeRepositoryStackTitles} writes where. */
export interface WriteRepositoryStackTitlesParams {
    readonly document: SettingsDocument;
    /** The repository whose entry takes it. */
    readonly nameWithOwner: string;
    /** `undefined` follows the global convention and removes the key. */
    readonly convention: StackTitleConvention | undefined;
}

/**
 * The document with the repository's own stack title convention replaced whole; `null` when it has no entry of the
 * repository, the convention breaks the separator rules or the entry reads as that already, so a value not understood
 * stays until the user changes the setting.
 * @__NO_SIDE_EFFECTS__
 */
export function writeRepositoryStackTitles(params: WriteRepositoryStackTitlesParams): SettingsDocument | null {
    const { document, nameWithOwner, convention } = params;
    const repository = document.repositories.find(entry => entry.nameWithOwner === nameWithOwner);
    const written = convention && readStackTitleConvention(convention);
    if (!repository || written === null || deepEquals(readRepositoryStackTitles(repository), written)) {
        return null;
    }

    const { stackTitles: _removed, ...rest } = repository;
    const entry = written === undefined ? rest : { ...repository, stackTitles: written };
    return {
        ...document,
        repositories: document.repositories.map(other => (other === repository ? entry : other)),
    };
}

/**
 * A stack title convention as written: a boolean `enabled` and a non-empty list of separators, each passing
 * {@link validateStackSeparator} beside the ones before it; `null` for anything else. Only those two fields, a copy.
 */
function readStackTitleConvention(value: unknown): StackTitleConvention | null {
    const parsed = StackTitlesSchema.safeParse(value);
    if (!parsed.success || parsed.data.separators.length === 0) {
        return null;
    }

    const { separators } = parsed.data;
    const valid = separators.every(
        (separator, index) => validateStackSeparator(separator, separators.slice(0, index)) === null,
    );
    return valid ? parsed.data : null;
}

function isSameLogin(a: string, b: string) {
    return a.toLowerCase() === b.toLowerCase();
}

function readRefTreeOrder(value: unknown): RefTreeOrder {
    return value === 'name' ? 'name' : 'newest';
}

function hasDuplicates(keys: readonly string[]) {
    return new Set(keys).size !== keys.length;
}
