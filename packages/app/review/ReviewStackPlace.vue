<!-- The stack's place in the review's header, after the pull request's title (code review CR170, CR195, `Review / Stack place`): one bordered group of the stack's icon — a button opening the command menu on its Stack tab (⌘J) —, a numbered square per place and the ⌘J chip. A square is a link to that pull request's review replacing the address (D2), its tooltip "2: #728 title", in its state's colour: quiet when not open (the border at 33 %, the number at 90 %), at full strength when open, a draft or one waiting for its base neutral; the viewer's draft review an amber dot on its corner; a place the copy doesn't hold a hollow square. Given a `window` (`getStackWindows`), only those places show, a bare chevron at each edge where some are hidden, red when a hidden one fails; a click on it opens the Stack tab too. -->
<script lang="ts" setup>
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { ChevronLeft, ChevronRight, Layers } from 'lucide-vue-next';
import { computed } from 'vue';

import { goToStackPullRequest } from '@/commands/definitions/index.js';
import { formatAriaKeyShortcuts } from '@/commands/formatAriaKeyShortcuts.js';
import { keyOf } from '@/commands/keyOf.js';
import IconButton from '@/components/IconButton.vue';
import Kbd from '@/components/Kbd.vue';
import { getItemReference, getReviewPath } from '@/item/itemRoutes.js';
import * as l from '@/lists/StackPlaces.loc.js';
import { getPullRequestLook } from '@/lists/utils/getPullRequestLook.js';
import { getStackMemberKind } from '@/lists/utils/getStackMemberKind.js';
import type { StackLook } from '@/lists/useStackFacts.js';
import type { StackDescription } from '@/store/stacks/describeStack.js';
import { getStackMemberTitle } from '@/store/stacks/getStackMemberTitle.js';

import type { StackWindow } from './utils/getStackWindows.js';

const props = defineProps<{
  stack: StackDescription;
  /** The id of the pull request under review. */
  currentId: string;
  /** The places shown; the whole stack when not given. */
  window?: StackWindow;
}>();

const emit = defineEmits<{
  /** The icon or a chevron clicked: open the command menu on the Stack tab. */
  openStack: [];
}>();

const t = useTranslate();

const squares = computed(() =>
  props.stack.pips.map((pip, index) => {
    const position = index + 1;
    if (pip.kind === 'missing') {
      return { position, place: null, danger: false };
    }

    const { pullRequest } = pip;
    const tone = getPullRequestLook(getStackMemberKind(pip)).tone;
    return {
      position,
      danger: tone === 'danger',
      place: {
        path: getReviewPath(getItemReference(pullRequest)),
        label: t(pullRequest.pendingReview ? l.pullRequestWithDraft : l.pullRequest, {
          position,
          number: pullRequest.number,
          title: getStackMemberTitle(props.stack.name, pullRequest),
        }),
        draft: pullRequest.pendingReview !== null,
        colour: getColour(tone),
        current: pullRequest.id === props.currentId,
      },
    };
  }),
);
const start = computed(() => props.window?.start ?? 0);
const end = computed(() => props.window?.end ?? squares.value.length);
const shown = computed(() => squares.value.slice(start.value, end.value));
const before = computed(() =>
  props.window?.before ? { danger: squares.value.slice(0, start.value).some(square => square.danger) } : null,
);
const after = computed(() =>
  props.window?.after ? { danger: squares.value.slice(end.value).some(square => square.danger) } : null,
);

/** The colour a square is drawn in: its state's, a draft or waiting one neutral. */
function getColour(tone: StackLook['tone']) {
  switch (tone) {
    case 'success':
      return 'green';
    case 'done':
      return 'purple';
    case 'warning':
      return 'amber';
    case 'danger':
      return 'red';
    case 'accent':
    case 'dim':
    case 'muted':
      return 'neutral';
    default:
      return assertNever(tone);
  }
}
</script>

<template>
  <div :class="css.reviewStackPlace">
    <IconButton
      :class="css.reviewStackPlace_open"
      :icon="Layers"
      :label="t(goToStackPullRequest.title)"
      :kbd="keyOf(goToStackPullRequest)"
      :keyshortcuts="formatAriaKeyShortcuts(keyOf(goToStackPullRequest))"
      @click="emit('openStack')"
    />
    <div :class="css.reviewStackPlace_segments">
      <!-- The Stack tab, a click away for the mouse; the icon before it is the keyboard's way there. -->
      <span
        v-if="before"
        :class="[css.reviewStackPlace_edge, before.danger && css.reviewStackPlace_edge_danger]"
        tid="review-stack-before"
        @click="emit('openStack')"
      >
        <ChevronLeft aria-hidden="true" />
      </span>
      <ol
        :class="css.reviewStackPlace_squares"
        :aria-label="t(l.places)"
      >
        <li
          v-for="square in shown"
          :key="square.position"
        >
          <RouterLink
            v-if="square.place"
            :to="square.place.path"
            replace
            :class="[
              css.reviewStackPlace_square,
              css[`reviewStackPlace_square_${square.place.colour}`],
              square.place.current && css.reviewStackPlace_square_current,
            ]"
            :aria-label="square.place.label"
            :aria-current="square.place.current ? 'true' : undefined"
            :title="square.place.label"
          >
            {{ square.position }}
            <span
              v-if="square.place.draft"
              :class="css.reviewStackPlace_draft"
            />
          </RouterLink>
          <span
            v-else
            :class="[css.reviewStackPlace_square, css.reviewStackPlace_square_missing]"
          >
            {{ square.position }}
          </span>
        </li>
      </ol>
      <span
        v-if="after"
        :class="[css.reviewStackPlace_edge, after.danger && css.reviewStackPlace_edge_danger]"
        tid="review-stack-after"
        @click="emit('openStack')"
      >
        <ChevronRight aria-hidden="true" />
      </span>
    </div>
    <Kbd
      :class="css.reviewStackPlace_kbd"
      :keys="keyOf(goToStackPullRequest)"
    />
  </div>
</template>

<style lang="scss" module="css">
.reviewStackPlace {
  box-sizing: border-box;
  display: flex;
  flex: none;
  align-items: center;
  height: 24px;
  padding: 0 $spacing-4 0 0;
  border: 1px solid $color-border;
  border-radius: $radius-md;
}

// Over the group's full height, a whole 24 px target as WCAG 2.5.8 asks of one this close to the squares, and 2 px clear
// of the first: a square's 24 px circle reaches that far past it.
.reviewStackPlace_open {
  --icon-button-glyph-size: 13px;
  --icon-button-radius: 5px 0 0 5px;

  margin: -1px $spacing-2 -1px 0;
}

.reviewStackPlace_segments {
  display: flex;
  gap: $spacing-4;
  align-items: center;
}

.reviewStackPlace_squares {
  display: flex;
  gap: $spacing-4;
  align-items: center;
  padding: 0;
  margin: 0;
  list-style: none;
}

// 20 px squares 24 px apart: the spacing WCAG 2.5.8 asks of a target under 24 px.
.reviewStackPlace_square {
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  font-size: $font-size-xs;
  line-height: 1;
  color: var(--square-number);
  text-decoration: none;
  border: 1px solid color-mix(in srgb, var(--square-colour) 33%, transparent);
  border-radius: $radius-sm;

  @include focus-ring;
}

.reviewStackPlace_square_green {
  --square-colour: #{$color-green};
  --square-number: #{$color-place-green};
}

.reviewStackPlace_square_purple {
  --square-colour: #{$color-purple};
  --square-number: #{$color-place-purple};
}

.reviewStackPlace_square_amber {
  --square-colour: #{$color-amber};
  --square-number: #{$color-place-amber};
}

.reviewStackPlace_square_red {
  --square-colour: #{$color-red};
  --square-number: #{$color-place-red};
}

.reviewStackPlace_square_neutral {
  --square-colour: #{$color-fg-2};
  --square-number: #{$color-place-neutral};
}

// The open one: its state at full strength, by colour alone (CR195).
.reviewStackPlace_square_current {
  font-weight: $font-weight-semibold;
  color: var(--square-colour);
  border-color: var(--square-colour);
}

// A draft or waiting one has no colour of its own: the brightest text instead.
.reviewStackPlace_square_neutral.reviewStackPlace_square_current {
  color: $color-fg;
}

.reviewStackPlace_square_missing {
  color: $color-fg-dim;
  border: 1px dashed $color-border-2;
}

// `Review / Stack segment · draft`: on the square's corner.
.reviewStackPlace_draft {
  position: absolute;
  top: 2px;
  left: 12px;
  width: 5px;
  height: 5px;
  background: $color-amber;
  border-radius: 50%;
}

.reviewStackPlace_edge {
  display: flex;
  align-items: center;
  color: $color-fg-3;
  cursor: pointer;

  > svg {
    width: 12px;
    height: 12px;
  }

  &:hover {
    color: $color-fg-2;
  }
}

.reviewStackPlace_edge_danger,
.reviewStackPlace_edge_danger:hover {
  color: $color-red;
}

.reviewStackPlace_kbd {
  margin-left: $spacing-6;
}
</style>
