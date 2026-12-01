<!-- The thread's last entry (I4): the viewer's avatar in the rail's gutter and the Markdown editor beside it, with the item's close or reopen button and Comment (`Mod+Enter`, dimmed while nothing is typed). An open issue closes as completed from its button (`⇧X`) and as not planned from the button's menu; an open pull request closes, a closed one reopens, a merged one has nothing to close. With text typed the close button reads "Close with comment": the item view posts the comment first, then the close. What is typed is the item's draft (`text`). While a file attached to it uploads, Comment and "Close with comment" wait, dimmed, and `Mod+Enter` sends nothing; a close with nothing typed and a reopen go as ever. Where the user can't comment — the conversation locked to collaborators, the repository archived — one quiet line says so instead of the editor. Docked (`docked`, a phone's composer above the keyboard, mobile D51, MB236–MB243) it is the same composer, its buttons a phone screen's `lg`, without the avatar, the screen's width, upside down for the thumb (`MarkdownEditor`'s docked arrangement): the closing and Comment on top, the text, then Write / Preview and the tools; the reasons to close are a menu at the bottom named by what the button says ("Close with comment"), with the item's reference under it, and Escape in it is reported (`cancel`). -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import {
  Archive,
  CircleCheck,
  CircleDot,
  CircleSlash,
  GitPullRequest,
  GitPullRequestClosed,
  Lock,
} from 'lucide-vue-next';
import { computed, ref, useTemplateRef } from 'vue';

import { formatAriaKeyShortcuts } from '@/commands/formatAriaKeyShortcuts.js';
import { state } from '@/commands/definitions/index.js';
import { keyOf } from '@/commands/keyOf.js';
import Avatar from '@/components/Avatar.vue';
import Button from '@/components/Button.vue';
import MarkdownEditor from '@/components/MarkdownEditor.vue';
import MenuItem from '@/components/MenuItem.vue';
import SplitButton from '@/components/SplitButton.vue';
import type { CloseReason, EditRequest } from '@/edits/EditTypes.js';
import type { Item, ItemUser } from '@/store/ItemTypes.js';

import * as l from './ItemThreadComposer.loc.js';

const props = defineProps<{
  item: Item;
  /** The signed-in user; `null` when no one is. */
  viewer: ItemUser | null;
  /** The user may comment; without it the editor only shows. */
  canComment: boolean;
  /** The user may close and reopen the item (K1b). */
  canClose: boolean;
  /** Why the user can't comment here, said instead of the editor; `null` when nothing stops them. */
  readOnly: 'archived' | 'locked' | null;
  /** The thread's people, whom `@` suggests first. */
  people?: readonly ItemUser[];
  /** Above a phone's keyboard, the screen's width, not a card at the thread's end. */
  docked?: boolean;
}>();

const emit = defineEmits<{
  /** A comment, a close or a reopen; the item view posts what is typed before a close. */
  edit: [request: EditRequest];
  /** `Escape` in the editor; the caller taking it prevents its default. */
  cancel: [event: KeyboardEvent];
}>();

/** What is typed and not posted yet. */
const text = defineModel<string>('text', { default: '' });

const SUBMIT_KEY = 'Mod+Enter';
const t = useTranslate();
const rootRef = useTemplateRef<HTMLElement>('root');
const editorRef = useTemplateRef<InstanceType<typeof MarkdownEditor>>('editor');

/**
 * An attachment is still uploading: what is typed holds its placeholder, so nothing sends it yet — here, nor the item
 * view's `⇧X`, which posts what is typed before closing.
 */
const uploading = defineModel<boolean>('uploading', { default: false });

const typed = computed(() => text.value.trim() !== '');
/** A merged pull request has nothing to close or reopen. */
const stateAction = computed(() => {
  const { item } = props;
  if (!props.canClose || (item.kind === 'pullRequest' && item.merged)) {
    return null;
  }

  return item.state === 'OPEN' ? 'close' : 'reopen';
});

defineExpose({
  /** Puts the cursor in it, its end in view: where the cursor is after a quote. Read only, brings it into view. */
  focus: async () => {
    await editorRef.value?.focus('end');
    // The editor's end in view, the rest of it follows as far as it fits: the space the scroll leaves under it too.
    // Docked, it is in view where it stands.
    if (!props.docked) {
      rootRef.value?.scrollIntoView({ block: 'nearest' });
    }
  },
});

function submit() {
  if (uploading.value) {
    return;
  }

  const body = text.value.trim();
  if (body) {
    emit('edit', { kind: 'comment', body, keptInThread: true });
    text.value = '';
  }
}

/** With text typed the item view posts it first: it waits for the uploads as Comment does. */
function close(reason: CloseReason) {
  if (typed.value && uploading.value) {
    return;
  }

  emit('edit', { kind: 'close', reason });
}
</script>

<template>
  <div
    ref="root"
    tid="item-composer"
    :class="[
      css.itemThreadComposer,
      readOnly && css.itemThreadComposer_readOnly,
      docked && css.itemThreadComposer_docked,
    ]"
  >
    <div
      v-if="!docked"
      :class="css.itemThreadComposer_gutter"
    >
      <Avatar
        v-if="viewer"
        :name="viewer.login"
        :src="viewer.avatarUrl"
        size="lg"
        decorative
      />
    </div>
    <p
      v-if="readOnly"
      :class="css.itemThreadComposer_note"
    >
      <component
        :is="readOnly === 'locked' ? Lock : Archive"
        :class="css.itemThreadComposer_noteIcon"
        aria-hidden="true"
      />
      {{ readOnly === 'locked' ? t(l.locked) : t(l.archived, { repository: item.repository.nameWithOwner }) }}
    </p>
    <MarkdownEditor
      v-else
      ref="editor"
      v-model="text"
      v-model:uploading="uploading"
      :class="css.itemThreadComposer_editor"
      :repository="item.repository.nameWithOwner"
      :item-number="item.number"
      :people="people"
      :label="t(l.comment)"
      :placeholder="t(l.placeholder)"
      :readonly="!canComment"
      :docked="docked"
      @submit="submit"
      @cancel="emit('cancel', $event)"
    >
      <template
        v-if="canComment"
        #footer
      >
        <SplitButton
          v-if="stateAction === 'close' && item.kind === 'issue'"
          :class="css.itemThreadComposer_completed"
          :size="docked ? 'lg' : 'md'"
          :icon="CircleCheck"
          :kbd="keyOf(state)"
          :keyshortcuts="keyOf(state)"
          :menu-label="t(l.moreWaysToClose)"
          :menu-title="typed ? t(l.closeWithComment) : t(l.closeIssue)"
          :menu-context="`${item.repository.nameWithOwner}#${item.number}`"
          :unavailable="typed && uploading"
          @click="close('COMPLETED')"
        >
          {{ typed ? t(l.closeWithComment) : t(l.closeIssue) }}
          <template #menu>
            <MenuItem
              :class="css.itemThreadComposer_completedItem"
              :icon="CircleCheck"
              kbd="Enter"
              @select="close('COMPLETED')"
              >{{ t(l.closeCompleted) }}</MenuItem
            >
            <MenuItem
              :icon="CircleSlash"
              :detail="docked ? t(l.notPlannedDetail) : undefined"
              @select="close('NOT_PLANNED')"
              >{{ t(l.closeNotPlanned) }}</MenuItem
            >
          </template>
        </SplitButton>
        <Button
          v-else-if="stateAction === 'close'"
          :class="css.itemThreadComposer_closed"
          :size="docked ? 'lg' : 'md'"
          :icon="GitPullRequestClosed"
          :kbd="keyOf(state)"
          :keyshortcuts="keyOf(state)"
          :unavailable="typed && uploading"
          @click="close('COMPLETED')"
        >
          {{ typed ? t(l.closeWithComment) : t(l.closePullRequest) }}
        </Button>
        <Button
          v-else-if="stateAction === 'reopen'"
          :class="css.itemThreadComposer_open"
          :size="docked ? 'lg' : 'md'"
          :icon="item.kind === 'issue' ? CircleDot : GitPullRequest"
          :kbd="keyOf(state)"
          :keyshortcuts="keyOf(state)"
          @click="emit('edit', { kind: 'reopen' })"
        >
          {{ item.kind === 'issue' ? t(l.reopenIssue) : t(l.reopenPullRequest) }}
        </Button>
        <Button
          :size="docked ? 'lg' : 'md'"
          variant="primary"
          :kbd="SUBMIT_KEY"
          :keyshortcuts="formatAriaKeyShortcuts(SUBMIT_KEY)"
          :unavailable="!typed || uploading"
          @click="submit"
        >
          {{ t(l.comment) }}
        </Button>
      </template>
    </MarkdownEditor>
  </div>
</template>

<style lang="scss" module="css">
// As a card of the thread: the avatar in the thread's gutter, level with the editor's head.
.itemThreadComposer {
  @include item-thread-row;
}

.itemThreadComposer_gutter {
  @include item-thread-gutter(38px);
}

// One line: the avatar level with it.
.itemThreadComposer_readOnly {
  align-items: center;

  .itemThreadComposer_gutter {
    height: auto;
  }
}

.itemThreadComposer_editor {
  flex: 1;
  min-width: 0;
}

// The screen's width, as tall as its holder lets it be: the editor's own scroll takes a long text.
.itemThreadComposer_docked {
  display: flex;
  flex-direction: column;
  gap: 0;
  min-height: 0;

  .itemThreadComposer_editor {
    min-height: 0;
  }

  .itemThreadComposer_note {
    padding: $spacing-14 $spacing-16;
    border-width: 1px 0 0;
    border-radius: 0;
  }
}

// Its fill hides the rail running behind it.
.itemThreadComposer_note {
  display: flex;
  flex: 1;
  gap: $spacing-10;
  align-items: center;
  min-width: 0;
  padding: 11px $spacing-14;
  margin: 0;
  font-size: $font-size-sm;
  color: $color-fg-2;
  background: $color-bg-2;
  border: 1px solid $color-border-2;
  border-radius: $radius-lg;
}

.itemThreadComposer_noteIcon {
  flex: none;
  width: 14px;
  height: 14px;
}

// The action's icon in the colour of the state it leads to.
.itemThreadComposer_completed {
  --button-icon-color: #{$color-purple};
}

.itemThreadComposer_completedItem {
  --menu-item-icon-color: #{$color-purple};
}

.itemThreadComposer_closed {
  --button-icon-color: #{$color-red};
}

.itemThreadComposer_open {
  --button-icon-color: #{$color-green};
}
</style>
