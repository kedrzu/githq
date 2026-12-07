import type { PullRequestBranchUpdateMethod, PullRequestMergeMethod } from '@githq/github/generated.gen.js';

import type { Account } from '@/auth/AccountSession.js';
import type { ViewerProject } from '@/repos/RepositoryTypes.js';
import type { ItemOverlayLayer } from '@/store/ItemOverlay.js';

/** How an issue is closed. */
export type CloseReason = 'COMPLETED' | 'NOT_PLANNED';

/**
 * A change the user asks for, of one item or of every item selected: by name, as the pickers show it. Each item
 * turns it into its own edits (`createItemEdits`), with its own repository's ids.
 */
export type EditRequest =
    | { readonly kind: 'labels'; readonly add: readonly string[]; readonly remove: readonly string[] }
    | { readonly kind: 'assignees'; readonly add: readonly string[]; readonly remove: readonly string[] }
    /** `null` clears it. */
    | { readonly kind: 'milestone'; readonly title: string | null }
    /** `null` clears it. */
    | { readonly kind: 'issueType'; readonly name: string | null }
    | { readonly kind: 'close'; readonly reason: CloseReason }
    | { readonly kind: 'reopen' }
    | {
          readonly kind: 'comment';
          readonly body: string;
          /**
           * Posted from the item's thread: one GitHub does not take stays there as a "Not sent" card, with no toast.
           * Otherwise (code review's conversation) it goes back into its empty box, or its toast offers to restore it.
           */
          readonly keptInThread?: boolean;
      }
    /** A comment's new Markdown; one GitHub does not take opens its editor again with the text (`CommentDrafts`). */
    | { readonly kind: 'editComment'; readonly commentId: string; readonly body: string }
    | { readonly kind: 'deleteComment'; readonly commentId: string }
    /** The description's new Markdown; one GitHub does not take opens its editor again with the text. */
    | { readonly kind: 'editBody'; readonly body: string }
    | {
          readonly kind: 'projectField';
          /** The project item's id. */
          readonly projectItemId: string;
          readonly fieldId: string;
          /** `null` clears it. */
          readonly value: ProjectFieldInput | null;
      }
    | {
          /**
           * A field of every item's place in the project (several items selected): turned into `projectField` of
           * each item's own place; an item not in the project is reported as not editable.
           */
          readonly kind: 'projectFieldInProject';
          readonly projectId: string;
          readonly fieldId: string;
          /** `null` clears it. */
          readonly value: ProjectFieldInput | null;
      }
    | { readonly kind: 'addToProject'; readonly project: ViewerProject }
    | { readonly kind: 'requestReviewers'; readonly logins: readonly string[] }
    | { readonly kind: 'draft'; readonly draft: boolean }
    /** Brings the base branch into a pull request's head, by a merge commit or a rebase (merging D12, PM20). */
    | { readonly kind: 'updateBranch'; readonly method: PullRequestBranchUpdateMethod }
    /** Merges by itself once the requirements are met; the commit's title and message only when the user edited them (PM10). */
    | {
          readonly kind: 'enableAutoMerge';
          readonly method: PullRequestMergeMethod;
          readonly title?: string;
          readonly body?: string;
          /** The commit's author, only when the user chose another than their default (`MergeRequest.authorEmail`). */
          readonly authorEmail?: string;
      }
    | { readonly kind: 'disableAutoMerge' }
    /** To the front of the merge queue (PM14); adding it the usual way is a merge (`createMergeEdits`). */
    | { readonly kind: 'jumpQueue' }
    | { readonly kind: 'dequeue' }
    /** A closed or merged pull request's branch (merging D16). */
    | { readonly kind: 'deleteBranch' }
    | { readonly kind: 'restoreBranch' }
    /** Its checks that failed, those GitHub Actions runs (merging D16). */
    | { readonly kind: 'rerunFailedChecks' }
    /** One of its checks that is a GitHub Actions job (`ItemCheck.jobId`), by its row (W64); `name` as the row shows it. */
    | { readonly kind: 'rerunJob'; readonly jobId: number; readonly name: string };

/** A request as one item's edits are made of it: a project's field already resolved to the item's place there. */
export type ItemEditRequest = Exclude<EditRequest, { readonly kind: 'projectFieldInProject' }>;

/** A value set on a project field. */
export type ProjectFieldInput =
    | { readonly kind: 'singleSelect'; readonly optionId: string }
    | { readonly kind: 'iteration'; readonly iterationId: string }
    | { readonly kind: 'text'; readonly text: string }
    | { readonly kind: 'number'; readonly number: number }
    /** ISO date (`2026-10-30`). */
    | { readonly kind: 'date'; readonly date: string };

/** What an edit changes, as a toast or the status bar names it. */
export type EditSubject =
    | { readonly kind: 'labelAdded' | 'labelRemoved'; readonly label: string }
    | { readonly kind: 'assigneeAdded' | 'assigneeRemoved'; readonly login: string }
    | { readonly kind: 'milestone'; readonly title: string | null }
    | { readonly kind: 'issueType'; readonly name: string | null }
    | { readonly kind: 'closed'; readonly reason: CloseReason | null }
    | { readonly kind: 'reopened' }
    /** `body`: what the user wrote, put back into the comment box when GitHub does not take it. */
    | { readonly kind: 'comment'; readonly body: string }
    /**
     * A comment's (`commentId`) or, with `null`, the description's text edited: `body` is what the user wrote, opened
     * again in its editor when GitHub does not take it.
     */
    | { readonly kind: 'textEdited'; readonly commentId: string | null; readonly body: string }
    | { readonly kind: 'commentDeleted' }
    | { readonly kind: 'projectField'; readonly project: string; readonly field: string; readonly value: string | null }
    | { readonly kind: 'addedToProject'; readonly project: string }
    | { readonly kind: 'draftAdded'; readonly project: string; readonly title: string }
    /** An issue created in `repository` (`owner/name`). */
    | { readonly kind: 'issueCreated'; readonly repository: string; readonly title: string }
    /** Made a sub-issue of `parent` (`portal#1187`) as it was created. */
    | { readonly kind: 'subIssueOf'; readonly parent: string }
    | { readonly kind: 'reviewRequested'; readonly login: string }
    | { readonly kind: 'draft'; readonly draft: boolean }
    | { readonly kind: 'branchUpdated' }
    | { readonly kind: 'autoMerge'; readonly enabled: boolean }
    | { readonly kind: 'queueJumped' }
    | { readonly kind: 'dequeued' }
    | { readonly kind: 'branchDeleted' }
    | { readonly kind: 'branchRestored' }
    | { readonly kind: 'checksRerun' }
    /** One check's job re-run, named as its row shows it. */
    | { readonly kind: 'jobRerun'; readonly name: string }
    /** A pull request reverted by a new one (`PullRequestMerger`). */
    | { readonly kind: 'reverted' }
    /** A pull request merged (`PullRequestMerger`). */
    | { readonly kind: 'merged' };

/** Why GitHub did not take an edit. */
export type EditFailureReason =
    /** GitHub answered without the change: it silently drops what the user may not do (D14). */
    | { readonly kind: 'dropped' }
    /** The user may not make it here; it was never sent (an item of a selection). */
    | { readonly kind: 'notAllowed' }
    /** What it names — a label, a user, a milestone — is not in the item's repository (any more). */
    | { readonly kind: 'missing' }
    /** GitHub could not be reached. */
    | { readonly kind: 'offline' }
    /**
     * The organisation restricts third-party apps and has not approved githq (G5): GitHub lets githq read its public
     * repositories, but refuses every change there.
     */
    | { readonly kind: 'organizationRestricted'; readonly organization: string }
    /**
     * Never sent: GitHub would have merged a chosen email's merge past the rules, unasked, as the user may bypass them,
     * and it doesn't confirm they are met (merging D12).
     */
    | { readonly kind: 'rulesNotConfirmed' }
    /**
     * Never sent: GitHub could not be reached for what a chosen email's merge reads first (merging D12). Unlike `offline`,
     * where the request may have got there, nothing can land.
     */
    | { readonly kind: 'notReached' }
    /** Never sent: none of the checks that failed runs on GitHub Actions, and only those re-run from here (merging D16). */
    | { readonly kind: 'notActions' }
    /** Never sent: none of its checks fails any more, whatever the row said, so there is nothing to re-run (merging D16). */
    | { readonly kind: 'nothingFailed' }
    /** GitHub answered with an error. */
    | { readonly kind: 'refused'; readonly message: string };

/** What GitHub's answer to an edit says. */
export type EditVerdict =
    /**
     * Done. `layer` holds the state GitHub answered with: it is written into the stores, and drawn over a sync
     * answer older than it that arrives after.
     */
    | {
          readonly kind: 'confirmed';
          readonly layer: ItemOverlayLayer;
          /**
           * What GitHub did not take of an edit that did several things at once (an issue created with labels it
           * dropped, D14): reported like failed edits, while the rest stays.
           */
          readonly partial?: EditPartialFailure;
      }
    | {
          readonly kind: 'rejected';
          readonly reason: EditFailureReason;
          /**
           * Whoever asked for the edit shows the refusal itself (a merge refused at once, in the merge panel still
           * open): it is undone, but not listed as a failure nor named in its row.
           */
          readonly quiet?: boolean;
      }
    /**
     * GitHub did not say in time how it ended (a merge still running): the optimistic layer goes, nothing is
     * reported, and the next sync shows what GitHub holds.
     */
    | { readonly kind: 'unknown' };

/**
 * What sending an edit answers: GitHub's verdict, or that GitHub took it and works on (`EditFollowUp`).
 */
export type EditAnswer = EditVerdict | EditFollowUp;

/**
 * GitHub took the edit and goes on with it (a merge, for up to minutes). `follow` asks how it ended, outside the few
 * edits sent at once: the rest of the app's edits do not wait for it, only the item's later ones (merging D3).
 */
export interface EditFollowUp {
    readonly kind: 'following';
    readonly follow: () => Promise<EditVerdict>;
}

/** The parts of a confirmed edit GitHub did not take. */
export interface EditPartialFailure {
    /** The item as GitHub names it now (an issue created under a temporary id). */
    readonly itemId: string;
    /** Its `owner/name#number` now. */
    readonly reference: string;
    readonly failed: readonly EditPartFailure[];
}

/** One part of a confirmed edit GitHub did not take, and why. */
export interface EditPartFailure {
    readonly subject: EditSubject;
    readonly reason: EditFailureReason;
}

/** One change of one item, sent to GitHub as one mutation (D8, D14). */
export interface Edit {
    /** The item's node id; a draft issue being added is drawn under a temporary one until GitHub names it. */
    readonly itemId: string;
    /** The item's `owner/name#number` (a draft's project), for the messages. */
    readonly reference: string;
    readonly subject: EditSubject;
    /** Drawn over the item at once and until GitHub answers. */
    readonly optimistic: ItemOverlayLayer;
    /**
     * Sends it and reads GitHub's answer; rejects when GitHub could not be reached or answered with an error. Not
     * there for an edit that cannot be sent at all (`failure` says why).
     */
    readonly send?: (account: Account) => Promise<EditAnswer>;
    /** Why it fails without being sent. */
    readonly failure?: EditFailureReason;
    /**
     * Whoever asked for it shows its failure itself (a comment not posted stays in the thread as its card): the
     * failure is returned, but not listed nor named in its row.
     */
    readonly quiet?: boolean;
}
