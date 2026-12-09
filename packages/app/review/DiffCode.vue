<!-- A line's code: its text as it is, coloured by its tokens once they arrive. The colours are all a token changes that can be seen: its spans round the line's width differently, by 1/64 px at most per span (D7). Find's matches are marked over the colours (D47), each one mark over the tokens it covers in a thin ring inside its line, the current one in a brighter ring; a mark changes no more than a token does. -->
<script lang="ts">
import type { LineMark } from './find/RowMarks.js';

const NO_MARKS: readonly LineMark[] = [];
</script>

<script lang="ts" setup>
import { computed } from 'vue';

import { getLineSpans } from './syntax/getLineSpans.js';
import type { LineTokens } from './syntax/getLineSpans.js';
import { markLineSpans } from './syntax/markLineSpans.js';

const props = defineProps<{
  text: string;
  tokens: LineTokens | null;
  /** Its 0-based place in `tokens`. */
  line: number;
  /** Find's matches in the text (D47), sorted. */
  marks?: readonly LineMark[];
}>();

const stretches = computed(() =>
  markLineSpans(getLineSpans(props.text, props.tokens, props.line), props.marks ?? NO_MARKS),
);
</script>

<template>
  <code :class="css.diffCode"
    ><template
      v-for="(stretch, stretchIndex) in stretches"
      :key="stretchIndex"
      ><mark
        v-if="stretch.mark"
        :class="[css.diffCode_mark, stretch.mark === 'current' && css.diffCode_mark_current]"
        :data-current-match="stretch.mark === 'current' ? '' : undefined"
        ><span
          v-for="(span, index) in stretch.spans"
          :key="index"
          :class="span.kind && css[`diffCode_${span.kind}`]"
          :tid="span.kind ? `code-${span.kind}` : undefined"
          >{{ span.text }}</span
        ></mark
      ><template v-else
        ><span
          v-for="(span, index) in stretch.spans"
          :key="index"
          :class="span.kind && css[`diffCode_${span.kind}`]"
          :tid="span.kind ? `code-${span.kind}` : undefined"
          >{{ span.text }}</span
        ></template
      ></template
    ></code
  >
</template>

<style lang="scss" module="css">
.diffCode {
  min-width: 0;
  font-family: $font-family-code;
  font-variant-ligatures: none;
  font-size: $font-size-code;
  line-height: $line-height-code;
  tab-size: 4;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

// The tallest font box of a Code font for its size: JetBrains Mono's and its fallback's (ascent + descent); the other
// fonts the typography settings offer, and the system monospace ones, are shorter.
$diff-code-font-box: 1.32;
// How far the ring, drawn 1 px outside a box as tall as the font's, would reach past its line on each side: none at the
// default 12/20, 1 px at the compact 12/18, more where the settings make the line tighter (16/20, 12/15). The box is at
// most 1 px taller than the ratio gives (the browser rounds the ascent and the descent to whole pixels), and the offset
// is drawn in whole pixels, so the inset is rounded up to one.
$diff-code-ring-inset: round(
  up,
  max(0px, (#{$font-size-code} * #{$diff-code-font-box} + 1px + 2px - #{$line-height-code}) / 2),
  1px
);

// A 1 px ring with a little room from the word, whole inside its line at any code size (D47): the outline is drawn
// outside the box, pulled in by the inset where the line is tighter than the font; the side room is padding taken back
// by an equal negative margin, so no line changes width (D7), and it grows by the inset so 2 px stay between the glyphs
// and the ring. The fill stays under the word. Without `box-decoration-break: clone`: a wrapped mark's fragments would
// get the padding but not the margin.
.diffCode_mark {
  padding-inline: calc(#{$spacing-2} + #{$diff-code-ring-inset});
  margin-inline: calc(-1 * #{$spacing-2} - #{$diff-code-ring-inset});
  color: inherit;
  background: $color-find-match;
  background-clip: content-box;
  border-radius: 3px;
  outline: 1px solid $color-find-match-ring;
  outline-offset: calc(-1 * #{$diff-code-ring-inset});
}

.diffCode_mark_current {
  background-color: $color-find-match-current;
  outline-color: $color-find-match-outline;
}

.diffCode_comment {
  color: $color-syntax-comment;
}

.diffCode_keyword {
  color: $color-syntax-keyword;
}

.diffCode_string {
  color: $color-syntax-string;
}

.diffCode_constant {
  color: $color-syntax-constant;
}

.diffCode_title {
  color: $color-syntax-title;
}

.diffCode_tag {
  color: $color-syntax-tag;
}

.diffCode_builtin {
  color: $color-syntax-builtin;
}
</style>
