<!-- `Review / New comment` (D39): the shared Markdown editor, headed by where it goes, with what is typed, and two buttons carrying their label and key, which is all it says (D33): `⌘↵` and `⌘⇧↵` do what they name, the choice of a single comment or a draft (D17), and with a draft open a comment can only join it, the second key adding it and submitting all of it (D22). They act only from here, and not while a file attached to it uploads. Between the head and the editor, an amber line once the code has changed under a comment (D33, CR87), said politely and moving no focus, and what GitHub refused, the text staying. A reply (`Review / Thread · replying`) says who it answers and its buttons are the reply's. `⌘G` or "Suggest a change", first in the editor's tools where GitHub would take one, puts a suggestion block at the cursor, of the commented lines as they are (D18); `⇧↓` in an empty box takes in the next line and `⇧↑` gives back the last (CR73), and with text in it they select text as anywhere. Escape or Cancel closes an empty box; on one with text the editor's footer asks instead (D40, `· asks to discard`, CR97): "Discard what you wrote?", Keep writing (Escape) and Discard (Enter), as `MarkdownEditor` asks. Every other key typed stays in the field, and the keys it acts on there are announced on it. -->
<script lang="ts">
/**
 * The keys the box takes while the cursor is in its text, its own (commands D11): `⌘↵` sends the default way, `⇧⌘↵` the
 * other, `⌘G` puts in a suggestion.
 */
export const COMMENT_BOX_KEYS = { sendFirst: 'Mod+Enter', sendSecond: 'Mod+Shift+Enter', suggest: 'Mod+G' } as const;
</script>

<script lang="ts" setup>
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { FileDiff, TriangleAlert } from 'lucide-vue-next';
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue';

import { rangeDown, rangeUp } from '@/commands/definitions/index.js';
import { formatAriaKeyShortcuts } from '@/commands/formatAriaKeyShortcuts.js';
import { keyOf } from '@/commands/keyOf.js';
import { matchesCommandKey } from '@/commands/matchesCommandKey.js';
import Button from '@/components/Button.vue';
import MarkdownEditor from '@/components/MarkdownEditor.vue';
import { isFocusStayingInside } from '@/utils/isFocusStayingInside.js';

import { getCommentWays } from './getCommentWays.js';
import * as l from './ReviewCommentBox.loc.js';
import ReviewFailureNote from './ReviewFailureNote.vue';
import type { ReviewCommentFailure, ReviewCommentTarget, ReviewCommentWay } from './ReviewWriting.js';
import { useCommentFailureText } from './useCommentFailureText.js';

const props = defineProps<{
  target: ReviewCommentTarget;
  /** `owner/name` of the pull request, which the preview and `@` `#` suggestions are of. */
  repository: string;
  /** The pull request's number, which `#` does not suggest. */
  itemNumber: number;
  /** A comment can only join a draft. */
  draftOpen: boolean;
  /** How many the draft has without this one. */
  draftCount: number;
  /** `⌘↵` starts a draft rather than sends at once, when none is open: the setting of D17. */
  draftFirst: boolean;
  failure: ReviewCommentFailure | null;
  /** The head has moved on from the one its lines were chosen on. */
  codeChanged?: boolean;
  /** The keys are in this box: it takes the focus when it is drawn, and when this turns on. */
  focused: boolean;
  /** Who a reply answers; `null` if that isn't known. */
  replyTo?: string | null;
  /** The block `⌘G` inserts; `null` where GitHub wouldn't take a suggestion. */
  suggestion?: string | null;
}>();

const emit = defineEmits<{
  send: [way: ReviewCommentWay];
  /** `⇧↓` or `⇧↑` in an empty box: its range ends a line further or a line sooner. */
  extend: [delta: 1 | -1];
  /** Escape or Cancel on an empty box. */
  leave: [];
  /** Discard, asked on a box with text. */
  discard: [];
  /** The focus came into the box, from outside it. */
  focus: [];
  /** The focus left the box. */
  blur: [];
}>();

/** What is typed. */
const text = defineModel<string>('text', { default: '' });

const t = useTranslate();
const getFailureText = useCommentFailureText();
const editor = useTemplateRef<InstanceType<typeof MarkdownEditor>>('editor');
/** Its footer asks whether to discard what is written. */
const asking = ref(false);
/** An attachment is still uploading: the text holds its placeholder, so it is not sent yet. */
const uploading = ref(false);

const isReply = computed(() => props.target.threadId !== null);
const where = computed(() => {
  const { startLine, line } = props.target;
  if (isReply.value) {
    return props.replyTo ? t(l.replyTo, { who: props.replyTo }) : t(l.replyInThread);
  }

  return startLine === null ? t(l.onLine, { line }) : t(l.onLines, { start: startLine, end: line });
});
const hasText = computed(() => text.value.trim() !== '');
const ways = computed(() => getCommentWays(props.draftOpen, props.draftFirst));
const first = computed(() => ({ way: ways.value.first, label: getLabel(ways.value.first) }));
const second = computed(() => ({ way: ways.value.second, label: getLabel(ways.value.second) }));
const failureText = computed(() => (props.failure ? getFailureText(props.failure) : null));
/** The two ways to send go from the text. */
const fieldKeys = `${formatAriaKeyShortcuts(COMMENT_BOX_KEYS.sendFirst)} ${formatAriaKeyShortcuts(COMMENT_BOX_KEYS.sendSecond)}`;
const suggestTool = computed(() =>
  props.suggestion ? { label: t(l.suggest), icon: FileDiff, keys: COMMENT_BOX_KEYS.suggest } : null,
);

onMounted(takeFocus);
watch(() => props.focused, takeFocus);

/** Moving nothing: a box only comes back into the window near the screen, and what is being read stays (D7). */
async function takeFocus() {
  if (props.focused) {
    await editor.value?.focus();
  }
}

function getLabel(way: ReviewCommentWay) {
  switch (way) {
    case 'single':
      if (props.draftFirst) {
        return isReply.value ? t(l.replyNow) : t(l.commentNow);
      }

      return isReply.value ? t(l.reply) : t(l.comment);
    case 'startDraft':
      return t(l.startReview);
    case 'joinDraft':
      return t(l.addToDraft);
    case 'joinAndSubmit':
      return t(l.submitDraft, { count: props.draftCount + 1 });
    default:
      return assertNever(way);
  }
}

function send(way: ReviewCommentWay) {
  if (hasText.value && !asking.value && !uploading.value) {
    emit('send', way);
  }
}

/** On a line of its own at the cursor, with the cursor at the end of the code, to change it. */
function insertSuggestion() {
  const block = props.suggestion;
  const cursor = editor.value?.getSelection();
  if (!block || !cursor) {
    return;
  }

  const before = text.value.slice(0, cursor.start);
  const after = text.value.slice(cursor.end);
  const lead = before === '' || before.endsWith('\n') ? '' : '\n';
  const trail = after === '' || after.startsWith('\n') ? '' : '\n';
  editor.value?.insert(`${lead}${block}${trail}`, lead.length + block.lastIndexOf('\n'));
}

/** Escape and Cancel: an empty box closes, one with text asks. */
function leave() {
  if (hasText.value) {
    asking.value = true;
  } else {
    emit('leave');
  }
}

// Taken here: the screen does not take Escape as leaving the review.
function onEscape(event: KeyboardEvent) {
  event.preventDefault();
  leave();
}

// Moving between its text, tools and buttons, the focus stays in the box.
function onFocusIn(event: FocusEvent) {
  if (!isFocusStayingInside(event)) {
    emit('focus');
  }
}

function onFocusOut(event: FocusEvent) {
  if (!isFocusStayingInside(event)) {
    emit('blur');
  }
}

// After the editor's: `⌘↵` it reports as `submit`, and a key its suggestions took is theirs.
function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented) {
    return;
  }

  if (matchesCommandKey(event, COMMENT_BOX_KEYS.sendSecond)) {
    event.preventDefault();
    send(second.value.way);
  } else if (matchesCommandKey(event, COMMENT_BOX_KEYS.suggest)) {
    event.preventDefault();
    insertSuggestion();
  } else if (!isReply.value && text.value === '') {
    const delta = getRangeStep(event);
    if (delta !== null) {
      event.preventDefault();
      emit('extend', delta);
    }
  }
}

function getRangeStep(event: KeyboardEvent) {
  if (matchesCommandKey(event, keyOf(rangeDown))) {
    return 1;
  }

  return matchesCommandKey(event, keyOf(rangeUp)) ? -1 : null;
}
</script>

<template>
  <div
    :class="css.reviewCommentBox"
    role="group"
    :aria-label="where"
    @keydown="onKeydown"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <p :class="css.reviewCommentBox_where">{{ where }}</p>
    <!-- There before its line, or a screen reader may not announce it; taking no room, it adds no gap until then. -->
    <div
      :class="css.reviewCommentBox_status"
      role="status"
    >
      <p
        v-if="codeChanged"
        :class="css.reviewCommentBox_changed"
      >
        <TriangleAlert
          :class="css.reviewCommentBox_changedIcon"
          aria-hidden="true"
        />
        {{ t(l.codeChanged) }}
      </p>
    </div>
    <ReviewFailureNote
      v-if="failureText !== null"
      :text="failureText"
    />
    <MarkdownEditor
      ref="editor"
      v-model="text"
      v-model:asking="asking"
      v-model:uploading="uploading"
      :class="css.reviewCommentBox_editor"
      :repository="repository"
      :item-number="itemNumber"
      :label="where"
      :placeholder="t(l.placeholder)"
      :tool="suggestTool"
      :keyshortcuts="fieldKeys"
      :question="t(l.discardQuestion)"
      :keep-label="t(l.keepWriting)"
      @tool="insertSuggestion"
      @submit="send(first.way)"
      @cancel="onEscape"
      @discard="emit('discard')"
    >
      <template #footer>
        <Button
          size="md"
          kbd="Escape"
          keyshortcuts="Escape"
          @click="leave"
        >
          {{ t(l.cancel) }}
        </Button>
        <Button
          size="md"
          :disabled="!hasText || uploading"
          :kbd="COMMENT_BOX_KEYS.sendSecond"
          :keyshortcuts="formatAriaKeyShortcuts(COMMENT_BOX_KEYS.sendSecond)"
          @click="send(second.way)"
        >
          {{ second.label }}
        </Button>
        <Button
          size="md"
          variant="primary"
          :disabled="!hasText || uploading"
          :kbd="COMMENT_BOX_KEYS.sendFirst"
          :keyshortcuts="formatAriaKeyShortcuts(COMMENT_BOX_KEYS.sendFirst)"
          @click="send(first.way)"
        >
          {{ first.label }}
        </Button>
      </template>
    </MarkdownEditor>
  </div>
</template>

<style lang="scss" module="css">
// No wider than reads well, as a thread's text, alone among the lines or in a thread's reply band.
.reviewCommentBox {
  display: flex;
  flex-direction: column;
  gap: $spacing-8;
  max-width: $review-text-width;
}

.reviewCommentBox_where {
  margin: 0;
  font-size: $font-size-xs;
  color: $color-fg-dim;
}

// Out of the flow while empty: no gap, and still there for a screen reader to be listening to.
.reviewCommentBox_status:empty {
  position: absolute;
}

.reviewCommentBox_changed {
  display: flex;
  gap: $spacing-6;
  align-items: baseline;
  margin: 0;
  font-size: $font-size-xs;
  color: $color-amber;
}

.reviewCommentBox_changedIcon {
  flex: none;
  align-self: center;
  width: 13px;
  height: 13px;
}

// Twice the class: the editor's own border comes from a stylesheet that may load after this one. In the accent while
// open, focused or not: it is what is being written.
.reviewCommentBox_editor.reviewCommentBox_editor {
  border-color: $color-accent;
}
</style>
