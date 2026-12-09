import { readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test } from 'bun:test';

const TEXT = 4.5;
const GRAPHICS = 3;
const SURFACES = ['bg', 'bg-item', 'bg-2', 'bg-3', 'sel', 'current-header'];
const GRAPH_SURFACES = ['bg', 'row-stripe', 'sel'];
/** What the code sits on: every surface, and the lines of a diff over the window. */
const CODE_SURFACES = [...SURFACES, 'diff-bg-added', 'diff-bg-deleted'];
/** What a failure's message sits on: every surface, and a danger band over the window. */
const DANGER_SURFACES = [...SURFACES, 'bg-danger'];
/** The lanes of a commit graph past the default branch's (CH61). */
const GRAPH_LANES = Array.from({ length: 8 }, (_, index) => `graph-lane-${index + 1}`);
const SYNTAX = ['comment', 'keyword', 'string', 'constant', 'title', 'tag', 'builtin'].map(name => `syntax-${name}`);
/** What a line of a diff sits on: the window, the cursor's tint, an added and a deleted line's fill. */
const DIFF_SURFACES = ['bg', 'sel', 'diff-bg-added', 'diff-bg-deleted'];
/** A match of find (D47) over every line of a diff, and the current match. */
const MARK_SURFACES = [
    ...DIFF_SURFACES.map(surface => `find-match over ${surface}`),
    ...DIFF_SURFACES.map(surface => `find-match-current over ${surface}`),
];

/** The numbers of a stack's squares in the review's header, which sit on the header's window. */
const PLACE_NUMBERS = ['green', 'red', 'amber', 'purple', 'neutral'].map(name => `place-${name}`);

/** Every token against the surfaces it sits on (D30). Axe checks text, not icons, outlines and lines. */
const PAIRS: readonly (readonly [string, readonly string[], number])[] = [
    ['fg', [...CODE_SURFACES, 'bg-danger', ...MARK_SURFACES], TEXT],
    ['fg-2', SURFACES, TEXT],
    ['fg-dim', SURFACES, TEXT],
    ['accent', SURFACES, TEXT],
    ['green', SURFACES, TEXT],
    ['red', DANGER_SURFACES, TEXT],
    ['amber', SURFACES, TEXT],
    ['purple', SURFACES, TEXT],
    ['diff-added', SURFACES, TEXT],
    ['diff-removed', SURFACES, TEXT],
    ['on-light', ['accent', 'button-light', 'button-light-hover'], TEXT],
    ['on-emphasis', ['red-emphasis', 'blue-emphasis', 'purple-emphasis'], TEXT],
    ['fg-3', SURFACES, GRAPHICS],
    ['control-border', SURFACES, GRAPHICS],
    ['focus', SURFACES, GRAPHICS],
    ['red-quiet', SURFACES, GRAPHICS],
    ['graph-line', GRAPH_SURFACES, GRAPHICS],
    ['graph-line-main', GRAPH_SURFACES, GRAPHICS],
    ...GRAPH_LANES.map(token => [token, GRAPH_SURFACES, GRAPHICS] as const),
    ['find-match-outline', DIFF_SURFACES, GRAPHICS],
    ['find-match-ring', DIFF_SURFACES, GRAPHICS],
    ...SYNTAX.map(token => [token, [...CODE_SURFACES, ...MARK_SURFACES], TEXT] as const),
    ...PLACE_NUMBERS.map(token => [token, ['bg'], TEXT] as const),
];

/** The Primer dark value (a `#rrggbb`, or `<hex>/<alpha>` composited over the window) each colour is taken from. */
const TAKEN_FROM: Readonly<Record<string, string>> = {
    bg: '#0d1117', // bgColor-default
    'bg-2': '#151b23', // bgColor-muted
    border: '#2f353d', // borderColor-muted (#3D444DB3) over bg
    'border-2': '#3d444d', // borderColor-default
    'scrollbar-thumb': '#2f353d',
    'scrollbar-thumb-hover': '#3d444d',
    fg: '#f0f6fc', // fgColor-default
    'fg-2': '#9198a1', // fgColor-muted
    'fg-3': '#656c76', // fgColor-disabled
    'on-light': '#0d1117',
    green: '#3fb950', // fgColor-success
    red: '#f85149', // fgColor-danger
    amber: '#d29922', // fgColor-attention
    'red-emphasis': '#da3633', // bgColor-danger-emphasis
    'blue-emphasis': '#1f6feb', // bgColor-accent-emphasis
    'purple-emphasis': '#8957e5', // bgColor-done-emphasis
    'on-emphasis': '#ffffff', // fgColor-onEmphasis
    purple: '#ab7df8', // fgColor-done
    'diff-added': '#7ee787',
    'diff-removed': '#ffa198',
    'diff-bg-added': '#2ea043/0.15', // bgColor-success-muted
    'bg-danger': '#f85149/0.1', // bgColor-danger-muted
    'diff-bg-deleted': '#f85149/0.1', // bgColor-danger-muted
    'syntax-comment': '#9198a1', // prettylights-syntax-comment
    'syntax-keyword': '#ff7b72',
    'syntax-string': '#a5d6ff',
    'syntax-constant': '#79c0ff',
    'syntax-title': '#d2a8ff', // prettylights-syntax-entity
    'syntax-tag': '#7ee787', // prettylights-syntax-entity-tag
    'syntax-builtin': '#ffa657', // prettylights-syntax-variable
};

/** Values that differ from Primer on purpose, and why. Anything else that is not `TAKEN_FROM` is an accident. */
const EXCEPTIONS: Readonly<Record<string, string>> = {
    'bg-item': "an opened item's background, between Primer's bgColor-default and bgColor-muted",
    'bg-3': "Primer's control-bgColor-rest #212830 fails red (4.44) and fg-3 (2.81) on it",
    sel: 'accent at 10.2% over bg, as bgColor-accent-muted is over GitHub',
    'fg-dim': 'Primer has two levels of text, we have three',
    'graph-line-main': "the default branch's line stays brighter",
    ...Object.fromEntries(
        GRAPH_LANES.map(token => [token, 'a lane of the commit graph (CH61): Primer has no palette for lanes']),
    ),
    accent: 'the brand',
    'red-quiet': "Primer's #B62324 reads 2.93 on bg",
    'border-danger': "red at 35%, a little weaker than Primer's borderColor-danger-muted (40%)",
    'border-danger-strong': "red at 50%, between Primer's borderColor-danger-muted and borderColor-danger-emphasis",
    'current-edge': "accent at 60% over the window, opaque so the block's overlapping corners don't show stronger",
    'current-header': "accent at 6% over bg-2, the current file's header, faint enough for AA on it",
    'cursor-tint':
        "the reading cursor's row, sel's accent at 10.2% left translucent to lie over any of the thread's fills",
    'current-tint':
        'the comment of a code thread under the reading cursor, with its code when first: accent at 6.5%, translucent to lie over the card and the excerpt row, faint enough for AA',
    'find-match': "the amber of a match of find (D47), dark and faint enough for every syntax colour's AA on it",
    'find-match-current': 'the current match, stronger than a match and outlined, still AA for every syntax colour',
    'find-match-outline': "the current match's ring, drawn on the line past a little room, as the design has it",
    'find-match-ring':
        "a match's light ring (owner, 2026-11-14), drawn on the line past a little room, as faint as keeps 3:1",
    ...Object.fromEntries(
        PLACE_NUMBERS.map(token => [
            token,
            "a stack's square in the review's header that is not open: its state at 90%",
        ]),
    ),
};

const tokens = readTokens();

test.each(PAIRS)('%s reaches its contrast on every surface it sits on', (token, surfaces, required) => {
    const failing = surfaces.filter(surface => contrast(token, surface) < required);
    expect(failing).toEqual([]);
});

test.each(Object.entries(TAKEN_FROM))('%s is the Primer value %s', (token, primer) => {
    const [hex, alpha] = primer.split('/') as [string, string | undefined];
    const color = tokens.get(token);
    expect(color).toBeDefined();
    expect(toHex(color!)).toBe(hex);
    expect(color!.a).toBeCloseTo(alpha === undefined ? 1 : Number(alpha), 5);
});

test('every other colour is a named exception, an alias, or outside the palette', () => {
    const unnamed = [...tokens.keys()].filter(
        token =>
            !(token in TAKEN_FROM) &&
            !(token in EXCEPTIONS) &&
            !(
                token.startsWith('landing-') ||
                token.startsWith('button-light') ||
                token.startsWith('row-stripe') ||
                token.startsWith('skeleton-')
            ) &&
            !['control-border', 'graph-line', 'focus'].includes(token),
    );
    expect(unnamed).toEqual([]);
});

interface Color {
    r: number;
    g: number;
    b: number;
    a: number;
}

function contrast(a: string, b: string) {
    const surface = paint(b);
    const [lighter, darker] = [luminance(blend(get(a), surface)), luminance(surface)].toSorted((x, y) => y - x) as [
        number,
        number,
    ];
    return (lighter + 0.05) / (darker + 0.05);
}

/** A surface as it looks: its layers, the top first (`find-match over diff-bg-added`), painted over the window. */
function paint(surface: string): Color {
    let color = get('bg');
    for (const layer of surface.split(' over ').toReversed()) {
        color = blend(get(layer), color);
    }
    return color;
}

/** A colour painted over an opaque one. */
function blend(color: Color, under: Color): Color {
    return {
        r: color.r * color.a + under.r * (1 - color.a),
        g: color.g * color.a + under.g * (1 - color.a),
        b: color.b * color.a + under.b * (1 - color.a),
        a: 1,
    };
}

function luminance(color: Color) {
    const [r, g, b] = [color.r, color.g, color.b].map(value => {
        const channel = value / 255;
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function toHex(color: Color) {
    return `#${[color.r, color.g, color.b].map(value => Math.round(value).toString(16).padStart(2, '0')).join('')}`;
}

function get(token: string) {
    const color = tokens.get(token);
    if (!color) {
        throw new Error(`No such token: ${token}`);
    }
    return color;
}

function hexColor(hex: string, a = 1): Color {
    const [r, g, b] = [1, 3, 5].map(start => Number.parseInt(hex.slice(start, start + 2), 16)) as [
        number,
        number,
        number,
    ];
    return { r, g, b, a };
}

/** Reads `$color-*` declarations: a hex, an alias, `rgba(<hex or alias>, a)` or `rgb(255 255 255 / 2%)`. */
function readTokens() {
    const source = readFileSync(path.join(import.meta.dirname, 'tokens.scss'), 'utf8');
    const found = new Map<string, Color>();
    const resolve = (value: string) =>
        value.startsWith('#') ? hexColor(value) : found.get(value.slice('$color-'.length));
    for (const match of source.matchAll(/^\$color-([\w-]+):\s*([^;]+);/gm)) {
        const [, name, value] = match as unknown as [string, string, string];
        const rgba = /^rgba\((#[0-9a-f]{6}|\$color-[\w-]+),\s*([\d.]+)\)$/i.exec(value);
        const rgb = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)%\)$/.exec(value);
        let color: Color | undefined;
        if (rgba) {
            const base = resolve(rgba[1]!);
            color = base && { ...base, a: Number(rgba[2]) };
        } else if (rgb) {
            color = { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a: Number(rgb[4]) / 100 };
        } else if (/^(#[0-9a-f]{6}|\$color-[\w-]+)$/i.test(value)) {
            color = resolve(value);
        }
        if (color) {
            found.set(name, color);
        }
    }
    return found;
}
