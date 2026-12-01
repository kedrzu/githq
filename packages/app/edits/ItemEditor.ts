import type { Resolved } from '@nzyme/ioc/Injectable.js';
import { defineService } from '@nzyme/ioc/Service.js';
import { assertNever } from '@nzyme/utils/assertNever.js';
import { shallowRef, watch } from 'vue';

import { AuthStore } from '@/auth/AuthStore.js';
import { ProjectStore } from '@/projects/ProjectStore.js';
import { RepositoryStore } from '@/repos/RepositoryStore.js';
import type { RepositoryNames } from '@/repos/RepositoryStore.js';
import type { RepositoryMetadata } from '@/repos/RepositoryTypes.js';
import { Clock } from '@/services/Clock.js';
import { findItemComment } from '@/store/findItemComment.js';
import { ItemDetailStore } from '@/store/ItemDetailStore.js';
import type { ItemDetail, ItemDetailProject } from '@/store/ItemDetailTypes.js';
import { ItemOverlay } from '@/store/ItemOverlay.js';
import { ItemStore } from '@/store/ItemStore.js';
import type { Item } from '@/store/ItemTypes.js';
import { isPendingItem } from '@/store/isPendingItem.js';

import { CommentDrafts } from './CommentDrafts.js';
import type { FailedTextEdit } from './CommentDrafts.js';
import { createDraftFieldEdit } from './createDraftFieldEdit.js';
import { createDraftIssueEdit } from './createDraftIssueEdit.js';
import { createIssueEdit } from './createIssueEdit.js';
import type { NewIssueInput, NewIssueProject } from './createIssueEdit.js';
import { createItemEdits } from './createItemEdits.js';
import { EditQueue } from './EditQueue.js';
import type { EditAccount, EditOutcome, FailedEdit } from './EditQueue.js';
import type { Edit, EditRequest, ItemEditRequest, ProjectFieldInput } from './EditTypes.js';
import { getEditPermissions } from './getEditPermissions.js';
import type { EditPermissions } from './getEditPermissions.js';

/**
 * Turns what the user asks for — in the item view, or for every item selected in a list — into edits of each
 * item and sends them ({@link EditQueue}). An item the user may not edit that way is not edited: it is reported
 * as failed with the rest (K2), never sent.
 */
export type ItemEditor = Resolved<typeof ItemEditor>;
export const ItemEditor = defineService({
    name: 'ItemEditor',
    deps: {
        auth: AuthStore,
        details: ItemDetailStore,
        items: ItemStore,
        projects: ProjectStore,
        repositories: RepositoryStore,
        queue: EditQueue,
        overlay: ItemOverlay,
        drafts: CommentDrafts,
        clock: Clock,
    },
    setup({ auth, details, items, projects, repositories, queue, overlay, drafts, clock }) {
        let nextDraft = 1;
        let nextIssue = 1;
        let nextClose = 1;
        const closesRef = shallowRef<readonly UndoableClose[]>([]);

        // What was closed as another user is not this one's to take back; a refreshed token is the same user's.
        watch(
            () => auth.viewer?.login,
            () => {
                closesRef.value = [];
            },
            { flush: 'sync' },
        );

        // An edit GitHub did not take of a comment deleted since can't be saved, and its editor, drawn where the
        // comment was, has no Cancel: it goes once the item's comments, all read, no longer hold that comment.
        watch(
            () => drafts.failedEdits.filter(isOfDeletedComment),
            gone => {
                for (const failed of gone) {
                    drafts.discardFailedEdit(failed.itemId, failed.commentId);
                }
            },
        );

        return {
            /** What was closed with Undo still on offer, oldest first; reactive. */
            get closes() {
                return closesRef.value;
            },
            getPermissions,
            getPlaces,
            edit,
            retryComment,
            undoClose,
            forgetClose,
            addDraftIssue,
            setDraftField,
            createIssue,
        };

        /** What the user may edit of the item, by their role in its repository; reactive. */
        function getPermissions(item: Item): EditPermissions {
            const metadata = repositories.get(item.repository.nameWithOwner);
            return getEditPermissions({
                item,
                viewerLogin: auth.viewer?.login ?? '',
                permission: metadata?.viewerPermission ?? item.repository.viewerPermission,
                archived: metadata?.isArchived,
                locked: details.get(item.id)?.locked,
            });
        }

        /**
         * Makes the change of every item that is in memory; resolves with what failed once GitHub answered. Dropped
         * when the user signs out or another account signs in while it is being made: it is built from the ids read
         * for the account that asked. A comment GitHub does not take stays in the thread when it was posted there; any
         * other goes back into its empty box, or over new text its toast offers to restore it ({@link CommentDrafts}).
         */
        async function edit(itemIds: readonly string[], request: EditRequest): Promise<EditOutcome> {
            const editedId = getEditedText(request);
            if (editedId !== undefined) {
                // Saved again: the edit GitHub did not take before is this one now.
                for (const id of itemIds) {
                    drafts.discardFailedEdit(id, editedId);
                }
            }

            const account = getAccount();
            const prepared = account && (await prepareEdits(itemIds, request, account));
            if (!account || !prepared) {
                return { failed: [] };
            }

            const outcome = await submitEdits(prepared, request, account);
            for (const { edit: failed, reason } of outcome.failed) {
                const { subject } = failed;
                if (subject.kind === 'textEdited' && isSignedIn(account)) {
                    drafts.addFailedEdit({
                        itemId: failed.itemId,
                        commentId: subject.commentId,
                        body: subject.body,
                        reason,
                    });
                }

                if (failed.subject.kind !== 'comment' || !isSignedIn(account)) {
                    continue;
                }

                if (request.kind === 'comment' && request.keptInThread) {
                    drafts.addFailed(failed.itemId, failed.subject.body, reason);
                } else if (!drafts.get(failed.itemId).trim()) {
                    drafts.set(failed.itemId, failed.subject.body);
                }
            }

            return outcome;
        }

        /**
         * Sends a comment GitHub did not take again, as any comment is sent: posted, it leaves the failed ones; not,
         * it stays where it was with why. Resolves with what failed.
         */
        async function retryComment(id: number): Promise<EditOutcome> {
            const comment = drafts.retryFailed(id);
            if (!comment) {
                return { failed: [] };
            }

            const request: EditRequest = { kind: 'comment', body: comment.body, keptInThread: true };
            const account = getAccount();
            const prepared = account && (await prepareEdits([comment.itemId], request, account));
            // Not sent: it stays as it was.
            if (!account || !prepared || prepared.edits.length === 0) {
                drafts.settleFailed(id, comment.reason);
                return { failed: [] };
            }

            const outcome = await submitEdits(prepared, request, account);
            drafts.settleFailed(id, outcome.failed[0]?.reason ?? null);
            return outcome;
        }

        /**
         * The edits of every item of the request that is in memory, those the user may not make marked as such;
         * `null` once the user who asked is not signed in any more.
         */
        async function prepareEdits(
            itemIds: readonly string[],
            request: EditRequest,
            account: EditAccount,
        ): Promise<PreparedEdits | null> {
            const edits: Edit[] = [];
            // By repository: the items of a selection in one repository look the same names up once.
            const prepared = new Map<string, Promise<PreparedMetadata>>();
            let itemCount = 0;
            for (const id of itemIds) {
                const resolved = await resolveItem(id, request);
                if (!resolved) {
                    continue;
                }

                const { item } = resolved;
                itemCount++;
                const places = getPlaces(item);
                const itemRequest = toItemRequest(resolved.request, places);
                let metadata: PreparedMetadata = { metadata: null, unreachable: false };
                if (needsMetadata(request)) {
                    const name = item.repository.nameWithOwner;
                    const preparing = prepared.get(name) ?? prepareMetadata(name, request);
                    prepared.set(name, preparing);
                    metadata = await preparing;
                }

                const viewer = auth.viewer;
                if (!viewer || !isSignedIn(account)) {
                    return null;
                }

                const madeEdits = createItemEdits({
                    request: itemRequest,
                    item,
                    projects: places,
                    metadata: metadata.metadata,
                    viewer: { login: viewer.login, avatarUrl: viewer.avatarUrl },
                    now: new Date(clock.now()).toISOString(),
                });
                const allowed = isAllowed(getPermissions(item), itemRequest, places, details.get(item.id));
                for (const made of madeEdits) {
                    if (!allowed) {
                        edits.push(notAllowed(made));
                    } else {
                        edits.push(metadata.unreachable ? unreachable(made) : made);
                    }
                }
            }

            return { edits, itemCount };
        }

        /** Sends the edits made; resolves with what failed once GitHub answered. */
        async function submitEdits(
            { edits, itemCount }: PreparedEdits,
            request: EditRequest,
            account: EditAccount,
        ): Promise<EditOutcome> {
            const closeId = request.kind === 'close' ? offerUndo(edits) : null;
            const outcome = await queue.submit({ edits, account, itemCount });
            if (closeId !== null) {
                withdrawUndo(closeId, outcome.failed);
            }

            // Something it named is gone from GitHub: the pickers are read again, not to offer it any more.
            const stale = new Set<string>();
            for (const { edit: failed, reason } of outcome.failed) {
                if (reason.kind === 'missing') {
                    stale.add(failed.reference.split('#')[0] ?? '');
                }
            }

            for (const name of stale) {
                void repositories.ensure(name, 0);
            }

            return outcome;
        }

        /**
         * Reopens what was closed: GitHub has no undo of its own, so this is the same reopen as any other, sent after
         * the close when that is still on its way. Resolves with what failed.
         */
        async function undoClose(id: number): Promise<EditOutcome> {
            const close = closesRef.value.find(candidate => candidate.id === id);
            if (!close) {
                return { failed: [] };
            }

            forgetClose(id);
            return await edit(
                close.targets.map(target => target.itemId),
                { kind: 'reopen' },
            );
        }

        /** Stops offering Undo of it: its toast went. */
        function forgetClose(id: number) {
            closesRef.value = closesRef.value.filter(close => close.id !== id);
        }

        /** Offers Undo of the closes being sent; what is refused before it is sent has nothing to undo. */
        function offerUndo(edits: readonly Edit[]) {
            const targets = edits
                .filter(made => made.send && !made.failure)
                .map(({ itemId, reference }) => ({ itemId, reference }));
            if (targets.length === 0) {
                return null;
            }

            const id = nextClose++;
            closesRef.value = [...closesRef.value, { id, targets }];
            return id;
        }

        /** The closes GitHub did not take are open again: nothing to undo, and their failure says so. */
        function withdrawUndo(id: number, failed: readonly FailedEdit[]) {
            const failedIds = new Set(failed.map(entry => entry.edit.itemId));
            closesRef.value = closesRef.value.flatMap(close => {
                if (close.id !== id) {
                    return [close];
                }

                const targets = close.targets.filter(target => !failedIds.has(target.itemId));
                return targets.length > 0 ? [{ ...close, targets }] : [];
            });
        }

        /**
         * The item the edit is made of. An issue still being created (selected, or moved on the board, before GitHub
         * answered) is waited for, and the edit made of the issue GitHub created — a field of its place in a project
         * becomes that of the created issue's place — so it is never sent with the temporary id. `null` for an item
         * not in memory, or an issue GitHub did not create (that failure is reported with the creation).
         */
        async function resolveItem(id: string, request: EditRequest): Promise<ResolvedItem | null> {
            const item = details.getItem(id);
            if (!item || !isPendingItem(item)) {
                return item ? { item, request } : null;
            }

            await queue.settled(id);
            const confirmedId = overlay.getConfirmedId(id);
            const created = confirmedId === null ? undefined : details.getItem(confirmedId);
            if (!created) {
                return null;
            }

            const place =
                request.kind === 'projectField'
                    ? item.projects.find(candidate => candidate.itemId === request.projectItemId)
                    : undefined;
            if (request.kind !== 'projectField' || !place) {
                return { item: created, request };
            }

            return {
                item: created,
                request: {
                    kind: 'projectFieldInProject',
                    projectId: place.projectId,
                    fieldId: request.fieldId,
                    value: request.value,
                },
            };
        }

        /**
         * The item's places in projects with their fields: as its detail read them, and — for a tracked project the
         * detail does not have (not read yet) — as the project holds them. Reactive.
         */
        function getPlaces(item: Item): ItemDetailProject[] {
            const places = [...(details.get(item.id)?.projects ?? [])];
            for (const place of item.projects) {
                const project = projects.get(place.projectId);
                const stored = projects.getStoredItem(place.itemId);
                if (!project || !stored || places.some(other => other.itemId === place.itemId)) {
                    continue;
                }

                places.push({
                    itemId: place.itemId,
                    projectId: project.id,
                    title: project.title,
                    number: project.number,
                    url: project.url,
                    updatedAt: stored.updatedAt,
                    viewerCanUpdate: project.viewerCanUpdate,
                    fields: project.fields,
                    values: stored.values,
                });
            }

            return places;
        }

        /**
         * Adds a draft issue to a tracked project: it shows there at once and stays once GitHub took it; resolves
         * with what failed. Nothing when the project is not tracked or the user may not write to it.
         */
        async function addDraftIssue(projectId: string, draft: DraftIssueInput): Promise<EditOutcome> {
            const account = getAccount();
            const project = projects.get(projectId);
            if (!account || !project?.viewerCanUpdate || !draft.title.trim()) {
                return { failed: [] };
            }

            const adding = createDraftIssueEdit({
                project,
                title: draft.title.trim(),
                body: draft.body,
                now: new Date(clock.now()).toISOString(),
                temporaryId: `pending:draft:${nextDraft++}`,
                values: (draft.values ?? []).flatMap(({ fieldId, value }) => {
                    const field = project.fields.find(candidate => candidate.id === fieldId);
                    return field ? [{ field, value }] : [];
                }),
            });
            return await queue.submit({ edits: [adding], account, itemCount: 1 });
        }

        /**
         * Sets a field of a draft issue in a tracked project (a card moved to another column); resolves with what
         * failed. Like an issue's project field, it needs only the right to update the project (D14). Nothing for a
         * draft still on its way to GitHub or a project not tracked.
         */
        async function setDraftField(
            projectItemId: string,
            fieldId: string,
            value: ProjectFieldInput | null,
        ): Promise<EditOutcome> {
            const account = getAccount();
            const stored = projects.getStoredItem(projectItemId);
            const project = stored && projects.get(stored.projectId);
            const field = project?.fields.find(candidate => candidate.id === fieldId);
            const item = project && projects.getItems(project.id).find(candidate => candidate.itemId === projectItemId);
            if (!account || !project || !field || !item?.draft) {
                return { failed: [] };
            }

            const setting = createDraftFieldEdit({ project, item, field, value });
            return await queue.submit({
                edits: [project.viewerCanUpdate ? setting : notAllowed(setting)],
                account,
                itemCount: 1,
            });
        }

        /**
         * Creates an issue (H1, H3): it shows at once wherever it belongs and GitHub's issue takes its place
         * ({@link createIssueEdit}). Resolves once GitHub answered: `created: false` when it did not create it — the
         * caller keeps the text (H9) — with what failed, also listed with the other failures (toast, status bar).
         */
        async function createIssue(request: CreateIssueRequest): Promise<CreateIssueOutcome> {
            const viewer = auth.viewer;
            const account = getAccount();
            if (!viewer || !account) {
                return { created: false, issueId: null, failed: [] };
            }

            const { issue } = request;
            const kept = repositories.get(request.repository) ?? (await repositories.ensure(request.repository));
            // Labels and people past the pages the pickers read are looked up by name.
            const metadata =
                kept &&
                (await repositories
                    .complete(kept, { labels: issue.labels, logins: issue.assignees })
                    .catch(() => kept));

            if (!isSignedIn(account)) {
                return { created: false, issueId: null, failed: [] };
            }

            const temporaryId = `pending:issue:${nextIssue++}`;
            const creating: Edit = metadata
                ? createIssueEdit({
                      repository: metadata,
                      isPrivate: items.all.some(
                          item => item.repository.nameWithOwner === request.repository && item.repository.isPrivate,
                      ),
                      issue,
                      projects: request.projects.flatMap(project => toNewIssueProject(project)),
                      viewer: { login: viewer.login, avatarUrl: viewer.avatarUrl },
                      now: new Date(clock.now()).toISOString(),
                      temporaryId,
                  })
                : {
                      itemId: temporaryId,
                      reference: request.repository,
                      subject: { kind: 'issueCreated', repository: request.repository, title: issue.title },
                      optimistic: { item: item => item },
                      // GitHub does not show the user the repository (any more).
                      failure: { kind: 'missing' },
                  };
            const outcome = await queue.submit({ edits: [creating], account, itemCount: 1 });
            const created = !outcome.failed.some(failed => failed.edit === creating);
            return {
                created,
                issueId: created ? overlay.getConfirmedId(temporaryId) : null,
                failed: outcome.failed,
            };
        }

        /** A project the issue is added to, with its fields as githq knows them; nothing for one it does not know. */
        function toNewIssueProject(project: CreateIssueProject): NewIssueProject[] {
            const tracked = projects.get(project.projectId);
            if (tracked) {
                return [
                    {
                        id: tracked.id,
                        title: tracked.title,
                        number: tracked.number,
                        url: tracked.url,
                        tracked: true,
                        values: project.values.flatMap(({ fieldId, value }) => {
                            const field = tracked.fields.find(candidate => candidate.id === fieldId);
                            return field ? [{ field, value }] : [];
                        }),
                    },
                ];
            }

            const known = repositories.viewerProjects?.find(candidate => candidate.id === project.projectId);
            return known
                ? [
                      {
                          id: known.id,
                          title: known.title,
                          number: known.number,
                          url: known.url,
                          tracked: false,
                          values: [],
                      },
                  ]
                : [];
        }

        function isOfDeletedComment(failed: FailedTextEdit) {
            const comments = failed.commentId === null ? undefined : details.get(failed.itemId)?.comments;
            return (
                comments !== undefined &&
                comments.olderCursor === null &&
                !comments.nodes.some(comment => comment.id === failed.commentId)
            );
        }

        /** The user signed in, as the edits are built for them; `null` signed out. */
        function getAccount(): EditAccount | null {
            const viewer = auth.viewer;
            return viewer ? { login: viewer.login } : null;
        }

        function isSignedIn(account: EditAccount) {
            return auth.viewer?.login === account.login;
        }

        /**
         * The metadata in memory, however old — the pickers showed it — or read now; with the labels and users the
         * request names looked up when it does not hold them (past the pages read, or made since).
         */
        async function prepareMetadata(name: string, request: EditRequest): Promise<PreparedMetadata> {
            const metadata = repositories.get(name) ?? (await repositories.ensure(name));
            if (!metadata) {
                return { metadata, unreachable: false };
            }

            try {
                return { metadata: await repositories.complete(metadata, getNames(request)), unreachable: false };
            } catch {
                return { metadata, unreachable: true };
            }
        }
    },
});

/** Items the user closed in one action, while Undo is on offer. */
export interface UndoableClose {
    readonly id: number;
    readonly targets: readonly UndoableCloseTarget[];
}

/** An item of an {@link UndoableClose}. */
export interface UndoableCloseTarget {
    readonly itemId: string;
    /** `owner/name#number`, as the toast names it. */
    readonly reference: string;
}

/** An issue the user creates. */
export interface CreateIssueRequest {
    /** `owner/name`. */
    readonly repository: string;
    readonly issue: NewIssueInput;
    /** The projects it is added to, with the fields set there. */
    readonly projects: readonly CreateIssueProject[];
}

/** A project a new issue is added to. */
export interface CreateIssueProject {
    readonly projectId: string;
    /** Fields set on it — the column it was started in (H5); only for a tracked project. */
    readonly values: readonly DraftIssueFieldInput[];
}

/** How creating an issue ended. */
export interface CreateIssueOutcome {
    /** GitHub created it (some of its values may still have failed). */
    readonly created: boolean;
    /** The id GitHub gave the issue it created (the item store holds it); `null` when it did not. */
    readonly issueId: string | null;
    readonly failed: readonly FailedEdit[];
}

/** A draft issue the user writes into a project. */
export interface DraftIssueInput {
    readonly title: string;
    /** Markdown; may be empty. */
    readonly body: string;
    /** Fields set on it — the column or group it is written in. */
    readonly values?: readonly DraftIssueFieldInput[];
}

/** A field set on a draft issue as it is written. */
export interface DraftIssueFieldInput {
    readonly fieldId: string;
    readonly value: ProjectFieldInput;
}

/** An item of an edit, and the request as it is made of it. */
interface ResolvedItem {
    readonly item: Item;
    readonly request: EditRequest;
}

/** The edits of an action, ready to be sent. */
interface PreparedEdits {
    readonly edits: readonly Edit[];
    /** How many items the action was about. */
    readonly itemCount: number;
}

/** The metadata an item's edits are made with. */
interface PreparedMetadata {
    readonly metadata: RepositoryMetadata | null;
    /** A name it does not hold could not be looked up: GitHub did not answer. */
    readonly unreachable: boolean;
}

function needsMetadata(request: EditRequest) {
    switch (request.kind) {
        case 'labels':
        case 'assignees':
        case 'milestone':
        case 'issueType':
        case 'requestReviewers':
        case 'restoreBranch': // It names the repository by its node id.
            return true;
        case 'close':
        case 'reopen':
        case 'comment':
        case 'editComment':
        case 'deleteComment':
        case 'editBody':
        case 'projectField':
        case 'projectFieldInProject':
        case 'addToProject':
        case 'draft':
        case 'updateBranch':
        case 'enableAutoMerge':
        case 'disableAutoMerge':
        case 'jumpQueue':
        case 'dequeue':
        case 'deleteBranch':
        case 'rerunFailedChecks':
        case 'rerunJob':
            return false;
        default:
            return assertNever(request);
    }
}

/** The request as the item's edits are made of it: a project's field becomes that of the item's place there. */
function toItemRequest(request: EditRequest, places: readonly ItemDetailProject[]): ItemEditRequest {
    if (request.kind !== 'projectFieldInProject') {
        return request;
    }

    const place = places.find(candidate => candidate.projectId === request.projectId);
    return {
        kind: 'projectField',
        // Not in the project: no place to set it in, reported as not editable.
        projectItemId: place?.itemId ?? '',
        fieldId: request.fieldId,
        value: request.value,
    };
}

/** The labels and users the request names. */
function getNames(request: EditRequest): RepositoryNames {
    switch (request.kind) {
        case 'labels':
            return { labels: [...request.add, ...request.remove], logins: [] };
        case 'assignees':
            return { labels: [], logins: [...request.add, ...request.remove] };
        case 'requestReviewers':
            return { labels: [], logins: request.logins };
        default:
            return { labels: [], logins: [] };
    }
}

/** The comment (`null`: the description) whose text the request edits; `undefined` for any other request. */
function getEditedText(request: EditRequest): string | null | undefined {
    switch (request.kind) {
        case 'editComment':
            return request.commentId;
        case 'editBody':
            return null;
        default:
            return undefined;
    }
}

/**
 * Whether the user may make the change of the item (D14). A comment's text and the description are GitHub's to say
 * of (K1b): not read, they may not.
 */
function isAllowed(
    permissions: EditPermissions,
    request: ItemEditRequest,
    places: readonly ItemDetailProject[],
    detail: ItemDetail | undefined,
) {
    switch (request.kind) {
        case 'labels':
            return permissions.labels;
        case 'assignees':
            return permissions.assignees;
        case 'milestone':
            return permissions.milestone;
        case 'issueType':
            return permissions.issueType;
        case 'close':
        case 'reopen':
            return permissions.state;
        case 'comment':
            return permissions.comment;
        case 'editComment':
            return (detail && findItemComment(detail.comments, request.commentId))?.viewerCanUpdate === true;
        case 'deleteComment':
            return (detail && findItemComment(detail.comments, request.commentId))?.viewerCanDelete === true;
        case 'editBody':
            return detail?.viewerCanUpdate === true;
        case 'projectField':
            return places.find(place => place.itemId === request.projectItemId)?.viewerCanUpdate === true;
        case 'addToProject':
            return permissions.addToProject;
        case 'requestReviewers':
            return permissions.reviewers;
        case 'draft':
            return permissions.draft;
        case 'updateBranch':
            return permissions.updateBranch;
        case 'enableAutoMerge':
        case 'disableAutoMerge':
        case 'jumpQueue':
        case 'dequeue':
            return permissions.merge;
        case 'deleteBranch':
            return permissions.deleteBranch;
        case 'restoreBranch':
            return permissions.restoreBranch;
        case 'rerunFailedChecks':
            return permissions.rerunChecks;
        case 'rerunJob':
            return permissions.rerunJob;
        default:
            return assertNever(request);
    }
}

/** An edit naming what could not be looked up: not missing, GitHub did not answer. */
function unreachable(edit: Edit): Edit {
    return edit.failure?.kind === 'missing' ? { ...edit, failure: { kind: 'offline' } } : edit;
}

function notAllowed(edit: Edit): Edit {
    return { ...edit, optimistic: { item: item => item }, send: undefined, failure: { kind: 'notAllowed' } };
}
