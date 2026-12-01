<!-- The one Markdown editor (a comment, a reply, a comment edited in place): Write / Preview tabs, formatting tools in the head that wrap or start the selection in Markdown (in a head too narrow for them, their last groups fold into a ⋯ menu listing them by name), a text area growing with its text, and a footer with the caller's buttons. Preview shows GitHub's own rendering of the text in the repository's context; what is typed stays the caller's (`v-model`) and in the text area, whatever the preview does. Typing `@` or `#` at a word's start, or their tools, opens suggestions at the caret (`MarkdownSuggestions`): the thread's people, then the repository's, and the repository's issues and pull requests — ↑↓ move, Enter or Tab inserts, Escape closes them alone. `Mod+Enter` and `Escape` inside it are otherwise only reported (`submit`, `cancel`): the caller decides what they do. A caller's own tool (code review's Suggest a change) goes first in the head, a rule after it; it only reports its click, and the caller inserts with `insert` at the selection `getSelection` reads. The keys a caller acts on in the text (`keyshortcuts`) are announced on it. While the caller has it ask (`asking`, D40), its footer asks whether to discard what is written: the caller's question with an amber circle-alert, and Keep (`Escape`, the caller's label) and Discard (`Enter`) in place of the caller's buttons. The cursor goes to the text, where Enter discards rather than starting a line; Enter on a button, a tab or a tool does what that one does; Escape keeps writing, and typing anything takes the question away. Docked (`docked`, a phone's composer above the keyboard, mobile D51, MB236) it stands upside down for the thumb: the footer's buttons on top, the text at 16px (iOS zooms into a smaller one), then Write / Preview and the tools just above the keyboard, each a finger's target — bold, italic, code and link, the rest always in the ⋯ menu ("More tools", what it is written on under the name, MB237), Mention and Reference under "Insert" — and the `@` and `#` suggestions docked under the text in the tools' place (MB239). Images and videos attach as on github.com (`useMarkdownAttachments`): pasted into the text (files alone; a paste with text in it stays text), dropped anywhere on the editor (while dragged over: the accent border, a faint tint and "Drop to attach" under the text, F40) or picked with the footer's "Paste, drop, or click to add files" (F39), first in the footer's Tab order — folded to the paperclip where the caller's buttons leave no room for its label, gone where not even for that (F44), off without write access to the repository with its tooltip saying why (F43), and docked "Attach files" under Insert in the ⋯ menu instead (MB274). Each file stands at the caret as a placeholder until its upload ends; meanwhile the control spins with "Uploading N files…" (F41) and `uploading` (`v-model:uploading`) is true, the caller deciding what it holds back. A file not attached says why in the control's place, a line each (F42), until the next typing or attach. -->
<script lang="ts">
import type { LucideIcon } from 'lucide-vue-next';

/** A tool of the caller's, first in the head: clicking it is reported (`tool`), and its key is the caller's to handle. */
export interface MarkdownEditorTool {
  /** Its name, said and shown in its tooltip. */
  readonly label: string;
  readonly icon: LucideIcon;
  /** Its key in the app's notation, shown in the tooltip and announced. */
  readonly keys?: string;
}
</script>

<script lang="ts" setup>
import { sumOver } from '@nzyme/utils/array/sumOver.js';
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTextArea } from '@nzyme/vue-forms/components/useTextArea.jsx';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useLogger } from '@nzyme/vue-ioc/useLogger.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { useDataSource } from '@nzyme/vue-utils/useDataSource.js';
import {
  AtSign,
  Bold,
  CircleAlert,
  Code,
  Ellipsis,
  Hash,
  Heading,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  LoaderCircle,
  Paperclip,
  TextQuote,
} from 'lucide-vue-next';
import { TabsContent, TabsList, TabsRoot, TabsTrigger, ToolbarButton, ToolbarRoot, ToolbarSeparator } from 'reka-ui';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import type { ComponentPublicInstance, PropType } from 'vue';

import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES, readAttachmentType } from '@/attachments/attachmentTypes.js';
import { formatAriaKeyShortcuts } from '@/commands/formatAriaKeyShortcuts.js';
import { matchesCommandKey } from '@/commands/matchesCommandKey.js';
import GitHubHtml from '@/item/GitHubHtml.vue';
import { RenderMarkdownCommand } from '@/services/RenderMarkdownCommand.js';

import { applyMarkdownTool } from './applyMarkdownTool.js';
import Button from './Button.vue';
import type { MarkdownTool } from './applyMarkdownTool.js';
import * as l from './MarkdownEditor.loc.js';
import MarkdownSuggestions from './MarkdownSuggestions.vue';
import Menu from './Menu.vue';
import MenuItem from './MenuItem.vue';
import MenuLabel from './MenuLabel.vue';
import MenuSeparator from './MenuSeparator.vue';
import type { PersonSuggestion } from './SuggestionTypes.js';
import Tooltip from './Tooltip.vue';
import { useMarkdownAttachments } from './useMarkdownAttachments.js';
import type { AttachmentError } from './useMarkdownAttachments.js';
import { useMarkdownSuggestions } from './useMarkdownSuggestions.js';

// nzyme's text area props: `modelValue` (the text), `label` (the text area's accessible name), `placeholder`,
// `disabled`, `readonly`; the repository the text is written in, `owner/name`, which the preview links `#42` and
// mentions in, and whose people `@` and issues and pull requests `#` suggest; and the people of the thread written in
// (who opened it, who commented), whom `@` suggests first; the number of the item written on, which `#` does not
// suggest; the caller's tool, first in the head; the keys the caller acts on in the text area, in `aria-keyshortcuts`'
// notation, announced on it; whether its footer asks to discard what is written (the caller turns it on, Keep or typing
// turns it off), the question and the label of the button keeping what is written; whether it is docked above a phone's
// keyboard; whether an upload of the editor's runs, which only the editor sets (`v-model:uploading`).
const props = defineProps({
  ...useTextArea.props,
  repository: { type: String, required: true },
  people: { type: Array as PropType<readonly PersonSuggestion[]>, default: () => [] },
  itemNumber: { type: Number, default: undefined },
  tool: { type: Object as PropType<MarkdownEditorTool | null>, default: null },
  keyshortcuts: { type: String, default: undefined },
  asking: { type: Boolean, default: false },
  question: { type: String, default: '' },
  keepLabel: { type: String, default: '' },
  docked: { type: Boolean, default: false },
  uploading: { type: Boolean, default: false },
});
const emit = defineEmits({
  ...useTextArea.emits,
  /** `Mod+Enter` inside the editor. */
  submit: () => true,
  /** `Escape` inside the editor; the caller taking it prevents its default, and the screen leaves the key alone. */
  cancel: (_event: KeyboardEvent) => true,
  /** The caller's tool was clicked. */
  tool: () => true,
  /** Discard, answering the question: what follows is the caller's. */
  discard: () => true,
  'update:asking': (_asking: boolean) => true,
  /** An upload of the editor's starts (`true`) or the last one ends: what is written holds a placeholder meanwhile. */
  'update:uploading': (_uploading: boolean) => true,
});
defineSlots<{
  /** The footer's buttons, at its right, while it does not ask. */
  footer?(): unknown;
}>();

/** The attach control icon alone, 32 × 32, as wide as a tool. */
const ATTACH_ICON_WIDTH = 32;

/** The tool groups of the head, a rule between each; the last ones fold into the ⋯ menu when the head is too narrow. */
const TOOL_GROUPS: readonly (readonly MarkdownTool[])[] = [
  ['heading', 'bold', 'italic', 'code', 'link'],
  ['bulletList', 'numberedList', 'taskList', 'quote'],
  ['mention', 'reference'],
];

/**
 * Docked on a phone (MB236, MB237): bold to link beside the tabs, the rest always in the ⋯ menu — Heading too, which a
 * phone has no room for beside them — the insertions last, under their label.
 */
const DOCKED_TOOL_GROUPS: readonly (readonly MarkdownTool[])[] = [
  ['bold', 'italic', 'code', 'link'],
  ['heading', 'bulletList', 'numberedList', 'taskList', 'quote'],
  ['mention', 'reference'],
];

const TOOL_ICONS: Record<MarkdownTool, LucideIcon> = {
  heading: Heading,
  bold: Bold,
  italic: Italic,
  code: Code,
  link: Link,
  bulletList: List,
  numberedList: ListOrdered,
  taskList: ListChecks,
  quote: TextQuote,
  mention: AtSign,
  reference: Hash,
};

const { TextArea, field, input } = useTextArea();
const t = useTranslate();
const render = useService(RenderMarkdownCommand);
const logger = useLogger();
const suggestions = useMarkdownSuggestions({
  textarea: input,
  repository: () => props.repository,
  people: () => props.people,
  itemNumber: () => props.itemNumber,
});
const attachments = useMarkdownAttachments({
  textarea: input,
  repository: () => props.repository,
  itemNumber: () => props.itemNumber,
  // Attached on Preview, where the text area is hidden: the Write tab first, as `focus` does before writing.
  showText: () => (tab.value === 'write' ? undefined : focus()),
  disabled: () => props.disabled === true,
  readonly: () => props.readonly === true,
});

const headRef = useTemplateRef<HTMLElement>('head');
const toolsRef = useTemplateRef<HTMLElement>('tools');
const ownToolRef = useTemplateRef<HTMLElement>('ownTool');
const moreRef = useTemplateRef<HTMLElement>('more');
/** How many groups, from the last, are in the ⋯ menu; none until the head is measured, so every width is read once. */
const folded = ref(0);
const toolGroups = computed(() => (props.docked ? DOCKED_TOOL_GROUPS : TOOL_GROUPS));
const shownGroups = computed(() =>
  props.docked ? toolGroups.value.slice(0, 1) : toolGroups.value.slice(0, toolGroups.value.length - folded.value),
);
const foldedGroups = computed(() =>
  props.docked ? toolGroups.value.slice(1) : toolGroups.value.slice(toolGroups.value.length - folded.value),
);
/**
 * The width of each group (with its rule) and of the ⋯ (with its), read while they are drawn: fixed, so a folded one's
 * is the one it had.
 */
const groupWidths: (number | undefined)[] = [];
const groupElements: (HTMLElement | undefined)[] = [];
let moreWidth: number | undefined;
let observer: ResizeObserver | undefined;
let attachObserver: ResizeObserver | undefined;
/** The tool picked in the ⋯ menu, applied once the menu has closed and would no longer take the focus back. */
let pickedTool: MarkdownTool | null = null;
const footerRef = useTemplateRef<HTMLElement>('footer');
const statusRef = useTemplateRef<HTMLElement>('status');
const attachRef = useTemplateRef<HTMLElement>('attach');
const pickerRef = useTemplateRef<HTMLInputElement>('picker');
/**
 * How the attach control fits beside the caller's buttons: with its label, the paperclip alone, or not at all (paste and
 * drop still attach). With its label until the footer is measured, so the label's width is read once.
 */
const attachFit = ref<'label' | 'icon' | 'hidden'>('label');
/** The width of the control with each label it has shown, read while shown: a folded one's is the one it had. */
const attachWidths = new Map<string, number>();
const tab = ref<'write' | 'preview'>('write');
/**
 * GitHub's rendering of a text in a repository: the last one asked for on the Preview tab, kept while the user writes
 * on. Rendered again once the text or the repository is not the one rendered (the caller moved to another item).
 */
const preview = useDataSource({
  params: () => ({ text: field.value ?? '', repository: props.repository, shown: tab.value === 'preview' }),
  load: async (params, rendered: RenderedPreview | null | undefined): Promise<RenderedPreview | null> => {
    if (!params.shown || !params.text.trim() || (rendered && isCurrent(rendered))) {
      return rendered ?? null;
    }

    try {
      const html = await render({ text: params.text, context: params.repository });
      // Answered after the text or the repository changed: what is shown stays.
      return isCurrent(params) ? { text: params.text, repository: params.repository, html } : preview.value;
    } catch (error) {
      if (!isCurrent(params)) {
        return preview.value;
      }

      throw error;
    }
  },
  default: null,
  behavior: 'eager',
  onError: error => logger.warn('The Markdown preview could not be rendered', { error }),
});
/** The rendering of the text as it is now, in the repository it is written in; `null` while there is none. */
const shownPreview = computed(() => (preview.value && isCurrent(preview.value) ? preview.value : null));
/** While it asks, Enter and Escape answer from the text. */
const textKeys = computed(() => (props.asking ? 'Enter Escape' : props.keyshortcuts));
/** Nothing is attached from the control: the editor is off, or the user may not upload to the repository. */
const attachOff = computed(() => props.disabled || props.readonly || attachments.noAccess);
/**
 * The footer's start holds the attach control while it neither asks nor says why files were not attached; docked, the
 * control is in the ⋯ menu.
 */
const attachShown = computed(
  () => !props.docked && !props.asking && attachments.errors.length === 0 && attachFit.value !== 'hidden',
);
const attachLabel = computed(() =>
  attachments.uploading ? t(l.uploading, { count: attachments.uploadingCount }) : t(l.attach),
);
/** The control's tooltip: why it is off without write access, else its label once only the paperclip shows. */
const attachHint = computed(() => {
  if (attachments.noAccess) {
    return t(l.noAccess, { repository: props.repository });
  }

  return attachFit.value === 'icon' ? attachLabel.value : null;
});
/** One line per file not attached; one for all those not sent for want of write access. */
const errorLines = computed(() => [...new Set(attachments.errors.map(describeError))]);

defineExpose({
  /**
   * Puts the cursor in the text area, on the Write tab, and brings into view the editor's `head` (a long text opened
   * to edit: its tabs and tools, the caret wherever it is) or its `end` (where the caret is after a quote); with
   * neither, nothing moves.
   */
  focus,
  /** Where the selection is in the text area; `null` before it is drawn. */
  getSelection,
  /** Types `text` over the selection, as `applyTool` does, and puts the caret `caret` characters into it. */
  insert,
});

// The tools' room is set by the head, not by the tools, so folding them does not resize what is observed: fitted in
// the observer's turn, before the frame is painted.
onMounted(() => {
  observer = new ResizeObserver(fitTools);
  if (toolsRef.value) {
    observer.observe(toolsRef.value);
  }
  // Likewise the attach control's room is the footer's start, whatever the control needs.
  attachObserver = new ResizeObserver(fitAttach);
  if (statusRef.value) {
    attachObserver.observe(statusRef.value);
  }
});

onBeforeUnmount(() => {
  observer?.disconnect();
  attachObserver?.disconnect();
  // Its uploads are cancelled with it: the caller is not left waiting for them.
  if (attachments.uploading) {
    emit('update:uploading', false);
  }
});

// Once the ⋯ is drawn its width is known, and the tools are fitted again with it; back on Write, with the room the
// head had meanwhile.
watch([folded, tab, () => props.tool], fitTools, { flush: 'post' });

// A new label, or the control back in the footer, is measured and fitted again.
watch([attachFit, attachLabel, attachShown], fitAttach, { flush: 'post' });

watch(
  () => attachments.uploading,
  value => emit('update:uploading', value),
);

// The question is answered from the text: the cursor goes there, and the footer asking it into view.
watch(
  () => props.asking,
  async value => {
    if (value) {
      await focus('end');
    }
  },
);

async function focus(reveal?: 'head' | 'end') {
  const shown = tab.value === 'write';
  tab.value = 'write';
  await nextTick();
  // Reka shows the Write tab's panel a render after the tab changes: until then the text area is hidden and takes no
  // typing. A frame on, it is shown.
  if (!shown) {
    await new Promise(resolve => {
      requestAnimationFrame(resolve);
    });
  }
  // Not scrolled to the caret by the browser: on a long text that takes the head out of view.
  input.value?.focus({ preventScroll: true });
  if (reveal) {
    await bringIntoView(reveal === 'head' ? headRef.value : footerRef.value);
  }
}

function getSelection() {
  const element = input.value;
  return element ? { start: element.selectionStart, end: element.selectionEnd } : null;
}

function insert(text: string, caret: number) {
  const element = input.value;
  if (!element) {
    return;
  }

  const start = element.selectionStart;
  element.focus({ preventScroll: true });
  document.execCommand('insertText', false, text);
  element.setSelectionRange(start + caret, start + caret);
}

/**
 * Typed at the end, the text area grows under the footer: the browser keeps the caret in view, the footer and its
 * buttons follow it into view.
 */
async function onInput() {
  // Typing anything takes the question away: the user went back to writing.
  if (props.asking) {
    emit('update:asking', false);
  }
  // As does the reason files were not attached; text the attaching writes itself keeps it.
  attachments.clearErrors();
  suggestions.update();
  const element = input.value;
  if (element && element.selectionEnd === element.value.length) {
    await bringIntoView(footerRef.value);
  }
}

// A frame on, the text area has grown to its text (`useTextArea` sizes it a tick after the text changes).
async function bringIntoView(part: HTMLElement | null) {
  // Docked, it stays where it is above the keyboard; its own scroll keeps the caret in view.
  if (props.docked) {
    return;
  }

  await new Promise(resolve => {
    requestAnimationFrame(resolve);
  });
  part?.scrollIntoView({ block: 'nearest' });
}

// The suggestions take their keys first: with them open, Enter inserts one and Escape closes them only.
function onKeydown(event: KeyboardEvent) {
  suggestions.onKeydown(event);
  if (event.defaultPrevented) {
    return;
  }

  if (props.asking && event.key === 'Escape') {
    // Taken here: neither the caller nor the screen leaves on it.
    event.preventDefault();
    keepWriting();
  } else if (props.asking && matchesCommandKey(event, 'Enter') && event.target === input.value) {
    // In the text, Enter answers the question rather than starting a line; on a button, a tab or a tool it is theirs.
    event.preventDefault();
    emit('discard');
  } else if (matchesCommandKey(event, 'Mod+Enter')) {
    event.preventDefault();
    emit('submit');
  } else if (event.key === 'Escape') {
    emit('cancel', event);
  }
}

// Not awaited: a click listener's promise would show the button busy.
function keepWriting() {
  emit('update:asking', false);
  void focus('end');
}

/** Keeps in the head as many groups as its room holds, in order; the rest fold, from the last, into the ⋯ menu. */
function fitTools() {
  const tools = toolsRef.value;
  if (!tools || tab.value !== 'write' || props.docked) {
    return;
  }

  for (const [index, element] of groupElements.entries()) {
    if (element?.isConnected) {
      groupWidths[index] = element.offsetWidth;
    }
  }
  if (moreRef.value) {
    moreWidth = moreRef.value.offsetWidth;
  }
  if (groupWidths.length < TOOL_GROUPS.length || groupWidths.includes(undefined)) {
    return;
  }

  const room = tools.clientWidth - (ownToolRef.value?.offsetWidth ?? 0);
  const widths = groupWidths.map(width => width ?? 0);
  let shown = TOOL_GROUPS.length;
  if (sumOver(widths, width => width) > room) {
    shown = 0;
    for (let count = TOOL_GROUPS.length - 1; count > 0; count--) {
      if (sumOver(widths.slice(0, count), width => width) + (moreWidth ?? 0) <= room) {
        shown = count;
        break;
      }
    }
  }

  folded.value = TOOL_GROUPS.length - shown;
}

/**
 * Shows the attach control with its label when its room beside the caller's buttons holds it, else the paperclip alone,
 * else nothing.
 */
function fitAttach() {
  const room = statusRef.value;
  if (!room || props.docked) {
    return;
  }

  const control = attachRef.value;
  if (control && attachFit.value === 'label') {
    attachWidths.set(attachLabel.value, control.offsetWidth);
  }
  const width = attachWidths.get(attachLabel.value);
  if (width === undefined) {
    // A label not measured yet: drawn to be, where the control is shown.
    if (attachShown.value || attachFit.value === 'hidden') {
      attachFit.value = 'label';
    }
    return;
  }

  if (width <= room.clientWidth) {
    attachFit.value = 'label';
  } else {
    attachFit.value = ATTACH_ICON_WIDTH <= room.clientWidth ? 'icon' : 'hidden';
  }
}

// The control is off without a native `disabled`, so its tooltip still says why.
function openPicker() {
  if (!attachOff.value) {
    pickerRef.value?.click();
  }
}

// Emptied after: the same file picked again is a change too.
function onPicked() {
  const picker = pickerRef.value;
  if (!picker?.files) {
    return;
  }

  const files = [...picker.files];
  picker.value = '';
  attachments.attach(files);
}

function describeError(error: AttachmentError) {
  const { name } = error;
  switch (error.reason) {
    case 'type':
      return t(l.errorType, { name });
    case 'size': {
      const type = readAttachmentType({ name, type: '', size: 0 });
      return type
        ? t(l.errorSize, { name, limit: ATTACHMENT_MAX_BYTES[type.kind] / 1024 / 1024 })
        : t(l.errorTooLarge, { name });
    }
    case 'tooLarge':
      return t(l.errorTooLarge, { name });
    case 'noAccess':
      return t(l.noAccess, { repository: props.repository });
    case 'denied':
      return t(l.errorDenied, { name, repository: props.repository });
    case 'refused':
      return error.githubMessage
        ? t(l.errorRefusedSaying, { name, message: error.githubMessage })
        : t(l.errorRefused, { name });
    case 'offline':
      return t(l.errorOffline, { name });
    default:
      return assertNever(error.reason);
  }
}

function setGroupElement(index: number, element: Element | ComponentPublicInstance | null) {
  groupElements[index] = element instanceof HTMLElement ? element : undefined;
}

function pickTool(tool: MarkdownTool) {
  pickedTool = tool;
}

// The menu gives the focus back to the ⋯ as it closes: a tool picked in it takes it to the text instead, as its button
// would.
function onMenuClosed(event: Event) {
  const tool = pickedTool;
  pickedTool = null;
  if (tool) {
    event.preventDefault();
    applyTool(tool);
  }
}

function onTab(value: string | number) {
  tab.value = value === 'preview' ? 'preview' : 'write';
}

function isCurrent({ text, repository }: { text: string; repository: string }) {
  return text === (field.value ?? '') && repository === props.repository;
}

// As typed: `insertText` keeps the edit in the text area's undo history and reports it as input, which updates the
// text. Every engine the app runs on (Chromium, WebKit, Gecko) takes it in a text area.
function applyTool(tool: MarkdownTool) {
  const element = input.value;
  if (!element) {
    return;
  }

  const edit = applyMarkdownTool(element.value, { start: element.selectionStart, end: element.selectionEnd }, tool);
  element.focus();
  element.setSelectionRange(edit.range.start, edit.range.end);
  document.execCommand('insertText', false, edit.insert);

  element.setSelectionRange(edit.selection.start, edit.selection.end);
}

/** GitHub's rendering of `text`, written in `repository`. */
interface RenderedPreview {
  readonly text: string;
  readonly repository: string;
  readonly html: string;
}
</script>

<template>
  <TabsRoot
    :model-value="tab"
    :class="[
      css.markdownEditor,
      docked && css.markdownEditor_docked,
      docked && suggestions.list && css.markdownEditor_suggesting,
      attachments.dragging && css.markdownEditor_dragging,
    ]"
    :unmount-on-hide="false"
    @update:model-value="onTab"
    @keydown="onKeydown"
    @dragenter="attachments.onDragEnter"
    @dragover="attachments.onDragOver"
    @dragleave="attachments.onDragLeave"
    @drop="attachments.onDrop"
  >
    <div
      ref="head"
      :class="css.markdownEditor_head"
    >
      <TabsList :class="css.markdownEditor_tabs">
        <TabsTrigger
          value="write"
          :class="css.markdownEditor_tab"
        >
          {{ t(l.write) }}
        </TabsTrigger>
        <TabsTrigger
          value="preview"
          :class="css.markdownEditor_tab"
        >
          {{ t(l.preview) }}
        </TabsTrigger>
      </TabsList>
      <div
        ref="tools"
        :class="css.markdownEditor_tools"
      >
        <ToolbarRoot
          v-if="tab === 'write'"
          :class="css.markdownEditor_toolbar"
          :aria-label="t(l.formatting)"
        >
          <span
            v-if="tool"
            ref="ownTool"
            :class="css.markdownEditor_group"
          >
            <Tooltip
              :text="tool.label"
              :kbd="tool.keys"
            >
              <ToolbarButton
                :class="[css.markdownEditor_tool, css.markdownEditor_tool_own]"
                :aria-label="tool.label"
                :aria-keyshortcuts="tool.keys && formatAriaKeyShortcuts(tool.keys)"
                :disabled="disabled || readonly"
                @click="emit('tool')"
              >
                <component
                  :is="tool.icon"
                  :class="css.markdownEditor_toolIcon"
                  aria-hidden="true"
                />
              </ToolbarButton>
            </Tooltip>
            <ToolbarSeparator :class="css.markdownEditor_rule" />
          </span>
          <span
            v-for="(group, index) in shownGroups"
            :key="index"
            :ref="element => setGroupElement(index, element)"
            :class="css.markdownEditor_group"
          >
            <ToolbarSeparator
              v-if="index > 0"
              :class="css.markdownEditor_rule"
            />
            <Tooltip
              v-for="formatting in group"
              :key="formatting"
              :text="t(l[formatting])"
            >
              <ToolbarButton
                :class="css.markdownEditor_tool"
                :aria-label="t(l[formatting])"
                :disabled="disabled || readonly"
                @click="applyTool(formatting)"
              >
                <component
                  :is="TOOL_ICONS[formatting]"
                  :class="css.markdownEditor_toolIcon"
                  aria-hidden="true"
                />
              </ToolbarButton>
            </Tooltip>
          </span>
          <span
            v-if="foldedGroups.length > 0"
            ref="more"
            :class="css.markdownEditor_group"
          >
            <!-- Kept with no group before it, invisible: the ⋯ is as wide as when it was measured, and after the caller's
            tool its own rule is the one. -->
            <ToolbarSeparator
              :class="[css.markdownEditor_rule, shownGroups.length === 0 && css.markdownEditor_rule_hidden]"
            />
            <Menu
              align="end"
              :modal="false"
              :label="docked ? t(l.moreTools) : undefined"
              :context="docked && itemNumber !== undefined ? `${repository}#${itemNumber}` : undefined"
              @close-auto-focus="onMenuClosed"
            >
              <template #trigger>
                <ToolbarButton
                  :class="css.markdownEditor_tool"
                  :aria-label="t(l.more)"
                  :disabled="disabled || readonly"
                >
                  <Ellipsis
                    :class="css.markdownEditor_toolIcon"
                    aria-hidden="true"
                  />
                </ToolbarButton>
              </template>
              <template
                v-for="(group, index) in foldedGroups"
                :key="index"
              >
                <!-- Docked, the insertions under their label (MB237); one list before them. -->
                <MenuLabel v-if="docked && group.includes('mention')">{{ t(l.insert) }}</MenuLabel>
                <MenuSeparator v-else-if="index > 0 && !docked" />
                <MenuItem
                  v-for="formatting in group"
                  :key="formatting"
                  :icon="TOOL_ICONS[formatting]"
                  :disabled="disabled || readonly"
                  @select="pickTool(formatting)"
                >
                  {{ t(l[formatting]) }}
                </MenuItem>
              </template>
              <!-- Docked, the footer has no room for the attach control (MB274): last under Insert. -->
              <MenuItem
                v-if="docked"
                :icon="Paperclip"
                :disabled="attachOff"
                @select="openPicker"
              >
                {{ t(l.attachFiles) }}
              </MenuItem>
            </Menu>
          </span>
        </ToolbarRoot>
      </div>
    </div>
    <TabsContent
      value="write"
      :class="css.markdownEditor_body"
      tabindex="-1"
    >
      <TextArea
        :class="css.markdownEditor_text"
        v-bind="suggestions.attrs"
        :aria-keyshortcuts="textKeys"
        @input="onInput"
        @keyup="suggestions.update()"
        @click="suggestions.update()"
        @blur="suggestions.close()"
        @paste="attachments.onPaste"
      />
      <p
        v-if="attachments.dragging"
        :class="css.markdownEditor_drop"
      >
        <Paperclip
          :class="css.markdownEditor_attachIcon"
          aria-hidden="true"
        />
        {{ t(l.dropToAttach) }}
      </p>
      <MarkdownSuggestions
        v-if="suggestions.list && suggestions.anchor"
        :id="suggestions.id"
        :suggestions="suggestions.list"
        :active="suggestions.active"
        :anchor="suggestions.anchor"
        :repository="repository"
        :docked="docked"
        :typed="suggestions.typed"
        @pick="suggestions.pick"
        @highlight="suggestions.highlight"
        @dismiss="suggestions.dismiss()"
      />
    </TabsContent>
    <TabsContent
      value="preview"
      :class="css.markdownEditor_body"
    >
      <p
        v-if="!field.value?.trim()"
        :class="css.markdownEditor_note"
      >
        {{ t(l.previewEmpty) }}
      </p>
      <GitHubHtml
        v-else-if="shownPreview"
        :class="css.markdownEditor_rendered"
        :html="shownPreview.html"
      />
      <p
        v-else-if="preview.error && !preview.pending"
        :class="css.markdownEditor_note"
      >
        {{ t(l.previewFailed) }}
      </p>
      <p
        v-else
        :class="css.markdownEditor_note"
      >
        {{ t(l.previewLoading) }}
      </p>
    </TabsContent>
    <div
      ref="footer"
      :class="css.markdownEditor_footer"
    >
      <!-- All the room the caller's buttons leave, whatever the attach control needs: what is observed to fit it. -->
      <div
        ref="status"
        :class="[css.markdownEditor_status, !attachShown && css.markdownEditor_status_inset]"
      >
        <template v-if="asking">
          <CircleAlert
            :class="css.markdownEditor_questionIcon"
            aria-hidden="true"
          />
          <span
            :class="css.markdownEditor_question"
            role="status"
            >{{ question }}</span
          >
        </template>
        <div
          v-else-if="errorLines.length > 0"
          role="alert"
        >
          <ul :class="css.markdownEditor_errors">
            <li
              v-for="line in errorLines"
              :key="line"
              :class="css.markdownEditor_error"
            >
              <CircleAlert
                :class="css.markdownEditor_attachIcon"
                aria-hidden="true"
              />
              {{ line }}
            </li>
          </ul>
        </div>
        <Tooltip
          v-else-if="attachShown"
          :text="attachHint ?? undefined"
          :disabled="!attachHint"
        >
          <button
            ref="attach"
            type="button"
            :class="[css.markdownEditor_attach, attachFit === 'icon' && css.markdownEditor_attach_icon]"
            :aria-label="attachFit === 'icon' ? attachLabel : undefined"
            :aria-disabled="attachOff || undefined"
            @click="openPicker"
          >
            <LoaderCircle
              v-if="attachments.uploading"
              :class="[css.markdownEditor_attachIcon, css.markdownEditor_spin]"
              aria-hidden="true"
            />
            <Paperclip
              v-else
              :class="css.markdownEditor_attachIcon"
              aria-hidden="true"
            />
            <template v-if="attachFit === 'label'">{{ attachLabel }}</template>
          </button>
        </Tooltip>
      </div>
      <input
        ref="picker"
        type="file"
        multiple
        :accept="ATTACHMENT_ACCEPT"
        hidden
        @change="onPicked"
      />
      <div :class="css.markdownEditor_actions">
        <template v-if="asking">
          <Button
            :size="docked ? 'lg' : 'md'"
            kbd="Escape"
            keyshortcuts="Escape"
            @click="keepWriting"
          >
            {{ keepLabel }}
          </Button>
          <Button
            :size="docked ? 'lg' : 'md'"
            variant="destructive"
            kbd="Enter"
            keyshortcuts="Enter"
            @click="emit('discard')"
          >
            {{ t(l.discard) }}
          </Button>
        </template>
        <slot
          v-else
          name="footer"
        />
      </div>
    </div>
  </TabsRoot>
</template>

<style lang="scss" module="css">
.markdownEditor {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: $color-bg-2;
  border: 1px solid $color-border-2;
  border-radius: $radius-lg;

  &:focus-within {
    border-color: $color-accent;
  }
}

// Files dragged over it (F40): the accent border, a faint accent tint over the text and "Drop to attach" under it.
.markdownEditor_dragging {
  border-color: $color-accent;

  .markdownEditor_body {
    background-image: linear-gradient($color-current-tint, $color-current-tint);
  }
}

// Above a phone's keyboard, the screen's width: upside down for the thumb — the buttons on top, the text, then the tabs
// and tools just above the keyboard. Its own scroll is the text's: the buttons and the tools stay in reach.
.markdownEditor_docked {
  border-width: 1px 0 0;
  border-radius: 0;

  &:focus-within {
    border-color: $color-border-2;
  }

  .markdownEditor_footer {
    order: -1;
    padding: $spacing-8 $spacing-12;
    border-top: none;
    border-bottom: 1px solid $color-border;
  }

  .markdownEditor_status_inset {
    padding-left: 0;
  }

  .markdownEditor_body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
  }

  .markdownEditor_head {
    order: 1;
    gap: 0;
    align-items: stretch;
    height: $touch-target-size;
    padding: 0 $spacing-4 0 $spacing-8;
    border-top: 1px solid $color-border;
    border-bottom: none;
  }

  .markdownEditor_tabs {
    align-items: stretch;
  }

  // Open at the top, into the text above them.
  .markdownEditor_tab {
    top: -1px;
    height: auto;
    padding: 0 $spacing-16;
    font-size: $font-size-lg;
    line-height: normal;
    border-top: none;
    border-bottom: 1px solid transparent;
    border-radius: 0 0 $radius-md $radius-md;
  }

  .markdownEditor_toolbar {
    flex: 1;
    gap: 0;
    justify-content: space-around;
    min-width: 0;
  }

  .markdownEditor_group {
    gap: 0;
  }

  .markdownEditor_tool {
    width: $touch-target-size;
    height: $touch-target-size;
  }

  .markdownEditor_toolIcon {
    width: 20px;
    height: 20px;
  }

  // No rules between them: a bar of targets.
  .markdownEditor_rule {
    display: none;
  }

  // iOS zooms into a text smaller than 16px: the Reading size gives way to it, the preview's headings with it.
  .markdownEditor_text,
  .markdownEditor_rendered,
  .markdownEditor_note {
    --font-size-reading: #{$font-size-phone-input};

    min-height: $touch-target-size;
    padding: $spacing-12 $spacing-16;
    font-size: $font-size-phone-input;
  }
}

// The suggestions take the tools' place under the text (MB239); they come back once it closes.
.markdownEditor_suggesting .markdownEditor_head {
  display: none;
}

.markdownEditor_head {
  display: flex;
  gap: $spacing-8;
  align-items: flex-end;
  // 48 and its line, as tall as the footer.
  height: 49px;
  padding: 0 $spacing-8;
  border-bottom: 1px solid $color-border;
}

.markdownEditor_tabs {
  display: flex;
  align-items: flex-end;
  align-self: stretch;
}

// Classic tabs: the current one is the text area's background, open at the bottom over the head's line, so it opens
// into the text area below it.
.markdownEditor_tab {
  @include focus-ring;

  position: relative;
  top: 1px;
  height: 40px;
  padding: 0 $spacing-16;
  font-family: inherit;
  font-size: $font-size-md;
  font-weight: $font-weight-medium;
  line-height: 18px;
  color: $color-fg-dim;
  cursor: pointer;
  background: none;
  border: 1px solid transparent;
  border-bottom: none;
  border-radius: $radius-md $radius-md 0 0;

  &:hover {
    color: $color-fg;
  }

  &[data-state='active'] {
    color: $color-fg;
    background: $color-bg;
    border-color: $color-border;
  }
}

// All the room the tabs leave, whatever the tools need: what is observed to fit them.
.markdownEditor_tools {
  display: flex;
  flex: 1 1 0;
  justify-content: flex-end;
  align-self: stretch;
  min-width: 0;
}

.markdownEditor_toolbar,
.markdownEditor_group {
  display: flex;
  flex: none;
  gap: $spacing-2;
  align-items: center;
}

.markdownEditor_tool {
  @include focus-ring;

  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  color: $color-fg-3;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: 7px;

  &:hover {
    color: $color-fg;
    background: $color-bg-3;
  }

  // The ⋯ while its menu is open.
  &[aria-expanded='true'] {
    color: $color-fg;
    background: $color-bg-3;
  }

  &:disabled {
    color: $color-fg-3;
    cursor: default;
    background: none;
  }
}

// The caller's tool stands out a little from the formatting after it.
.markdownEditor_tool_own {
  color: $color-fg-2;
}

.markdownEditor_toolIcon {
  width: 16px;
  height: 16px;
}

.markdownEditor_rule {
  width: 1px;
  height: 16px;
  margin: 0 $spacing-4;
  background: $color-border-2;
}

.markdownEditor_rule_hidden {
  visibility: hidden;
}

.markdownEditor_body {
  background: $color-bg;
  outline: none;

  &[hidden] {
    display: none;
  }
}

.markdownEditor_text {
  display: block;
  width: 100%;
  min-height: 70px;
  padding: $spacing-10 $spacing-12;
  font-family: $font-family-reading;
  font-size: $font-size-reading;
  // Markdown as typed: Inter's contextual alternates would draw `-->` as an arrow and `<=` as one sign.
  font-feature-settings: 'calt' 0;
  font-variant-ligatures: none;
  line-height: $line-height-reading;
  color: $color-fg;
  resize: none;
  background: none;
  border: none;
  // The editor's accent border shows where the focus is.
  outline: none;

  &::placeholder {
    color: $color-fg-dim;
  }
}

.markdownEditor_rendered,
.markdownEditor_note {
  min-height: 70px;
  padding: $spacing-10 $spacing-12;
}

.markdownEditor_rendered {
  --github-html-color: #{$color-fg};
}

.markdownEditor_note {
  margin: 0;
  font-size: $font-size-md;
  color: $color-fg-dim;
}

.markdownEditor_footer {
  display: flex;
  gap: $spacing-8;
  align-items: center;
  // The paperclip in line with the text: 6 here and 6 in the control.
  padding: $spacing-8 $spacing-10 $spacing-8 $spacing-6;
  border-top: 1px solid $color-border;
}

.markdownEditor_status {
  display: flex;
  flex: 1 1 0;
  gap: $spacing-8;
  align-items: center;
  min-width: 0;
}

// What is not the control starts where its paperclip does.
.markdownEditor_status_inset {
  padding-left: $spacing-6;
}

// One quiet ghost button (F39); `aria-disabled` without write access, so its tooltip still says why (F43).
.markdownEditor_attach {
  @include focus-ring;

  display: inline-flex;
  flex: none;
  gap: $spacing-7;
  align-items: center;
  height: 32px;
  padding: 0 $spacing-6;
  font-family: inherit;
  font-size: $font-size-md;
  line-height: 18px;
  color: $color-fg-dim;
  white-space: nowrap;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: 7px;

  .markdownEditor_attachIcon {
    color: $color-fg-3;
  }

  &:hover {
    color: $color-fg;
    background: $color-bg-3;

    .markdownEditor_attachIcon {
      color: $color-fg-2;
    }
  }

  // Darker than the label at rest, at full opacity: the icon at 3:1, which disabled text is exempt from.
  &[aria-disabled='true'],
  &[aria-disabled='true']:hover {
    color: $color-fg-3;
    cursor: default;
    background: none;

    .markdownEditor_attachIcon {
      color: $color-fg-3;
    }
  }
}

// The paperclip alone (F44): an icon button as wide as a tool.
.markdownEditor_attach_icon {
  justify-content: center;
  width: 32px;
  padding: 0;
}

.markdownEditor_attachIcon {
  flex: none;
  width: 16px;
  height: 16px;
}

.markdownEditor_spin {
  animation: markdown-editor-spin 0.8s linear infinite;
}

@keyframes markdown-editor-spin {
  to {
    transform: rotate(360deg);
  }
}

// In the control's place, one line per file (F42); two make the footer taller.
.markdownEditor_errors {
  display: flex;
  flex-direction: column;
  gap: $spacing-2;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.markdownEditor_error {
  display: flex;
  gap: $spacing-7;
  // A reason too long for the room wraps under itself, the icon by its first line.
  align-items: flex-start;
  font-size: $font-size-md;
  line-height: 18px;
  color: $color-red;

  .markdownEditor_attachIcon {
    margin-top: 1px;
  }
}

// Under the text, centred; the drop is the whole editor's.
.markdownEditor_drop {
  display: flex;
  gap: $spacing-7;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 $spacing-12 $spacing-16;
  font-size: $font-size-md;
  line-height: 18px;
  color: $color-accent;
  pointer-events: none;
}

.markdownEditor_question {
  font-size: $font-size-xs;
  color: $color-fg;
}

.markdownEditor_questionIcon {
  flex: none;
  width: 13px;
  height: 13px;
  color: $color-amber;
}

.markdownEditor_actions {
  display: flex;
  gap: $spacing-8;
  align-items: center;
  margin-left: auto;
}
</style>
