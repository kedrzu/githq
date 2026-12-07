import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { computed, defineComponent, ref, shallowRef } from 'vue';

import { StoryPage } from '@/.storybook/StoryLayout.jsx';
import { findMatches, prepareMatchTexts } from '@/utils/findMatches.js';

import type { FilterListGroup, FilterListHandle, FilterListRow, FilterListView } from './FilterList.vue';
import FilterList from './FilterList.vue';

// A generic component: Storybook's types take no generic one as `component`.
const meta = {
    title: 'Components/FilterList',
} satisfies Meta;

export default meta;

type Story = StoryObj;

/** A row of the story's list. */
interface FruitRow extends FilterListRow {
    readonly label: string;
}

const FRUIT: readonly FruitRow[] = [
    { value: 'apple', label: 'Apple' },
    { value: 'apricot', label: 'Apricot' },
    { value: 'banana', label: 'Banana', disabled: true },
    { value: 'cherry', label: 'Cherry' },
    { value: 'date', label: 'Date', disabled: true },
];

/** Type to narrow, ↑/↓ and Enter: Enter picks the best match; a disabled row is shown, not picked. */
export const Filtered: Story = {
    render: () =>
        defineComponent({
            setup() {
                const query = ref('');
                const picked = ref('Nothing picked');
                const groups = computed((): FilterListGroup<FruitRow>[] => [
                    {
                        key: 'fruit',
                        heading: 'Fruit',
                        rows: findMatches(
                            query.value,
                            prepareMatchTexts(FRUIT, row => [row.label]),
                        ).map(({ row }) => row),
                    },
                ]);

                return () => (
                    <StoryPage>
                        <div style={{ width: '360px', border: '1px solid var(--color-border)' }}>
                            <FilterList
                                v-model:query={query.value}
                                modelValue={null}
                                label="Fruit"
                                groups={groups.value}
                                placeholder="Filter fruit…"
                                message={groups.value[0]?.rows.length === 0 ? 'Nothing matches' : null}
                                hints={[{ keys: 'Enter', label: 'Pick' }]}
                                onUpdate:modelValue={value => (picked.value = `Picked: ${String(value)}`)}
                            >
                                {{
                                    row: ({ row }: { row: FruitRow }) => <span>{row.label}</span>,
                                }}
                            </FilterList>
                        </div>
                        <p tid="picked">{picked.value}</p>
                    </StoryPage>
                );
            },
        }),
};

/** Args of {@link Levels}. */
interface LevelsArgs {
    /** The filter under the rows, the last row the best match (a phone's command menu). */
    fromBelow: boolean;
    /** The list leaves the page while the other level shows, mounting again on the way back (a form level). */
    remount: boolean;
}

/** The level {@link Levels} left for the vegetables. */
interface LeftLevel {
    readonly query: string;
    readonly view?: FilterListView;
}

const MANY_FRUIT: readonly FruitRow[] = Array.from({ length: 30 }, (_, index) => ({
    value: `fruit-${index + 1}`,
    label: `Fruit ${index + 1}`,
}));

const VEGETABLES: readonly FruitRow[] = [
    { value: 'carrot', label: 'Carrot' },
    { value: 'leek', label: 'Leek' },
];

/**
 * Levels, as the command menu has them: Tab opens vegetables, ⌫ with nothing typed (or Back) comes back to the fruit as
 * they were left — the text, the highlighted row and the scroll.
 */
export const Levels: StoryObj<LevelsArgs> = {
    args: { fromBelow: false, remount: false },
    render: args =>
        defineComponent({
            setup() {
                const list = shallowRef<FilterListHandle>();
                const inVegetables = ref(false);
                const query = ref('');
                const pendingView = shallowRef<FilterListView>();
                const picked = ref('Nothing picked');
                let left: LeftLevel = { query: '' };
                const groups = computed((): FilterListGroup<FruitRow>[] => [
                    {
                        key: inVegetables.value ? 'vegetables' : 'fruit',
                        heading: null,
                        rows: findMatches(
                            query.value,
                            prepareMatchTexts(inVegetables.value ? VEGETABLES : MANY_FRUIT, row => [row.label]),
                        ).map(({ row }) => row),
                    },
                ]);

                return () => (
                    <StoryPage>
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                width: '360px',
                                height: '320px',
                                border: '1px solid var(--color-border)',
                            }}
                        >
                            {args.remount && inVegetables.value ? (
                                <button onClick={back}>Back</button>
                            ) : (
                                <FilterList
                                    ref={list}
                                    v-model:query={query.value}
                                    pendingView={pendingView.value}
                                    modelValue={null}
                                    label={inVegetables.value ? 'Vegetables' : 'Fruit'}
                                    groups={groups.value}
                                    placeholder={inVegetables.value ? 'Filter vegetables…' : 'Filter fruit…'}
                                    fromBelow={args.fromBelow}
                                    size="lg"
                                    onUpdate:modelValue={value => (picked.value = `Picked: ${String(value)}`)}
                                    onUpdate:pendingView={() => (pendingView.value = undefined)}
                                    onFilterKeydown={onFilterKeydown}
                                >
                                    {{
                                        row: ({ row }: { row: FruitRow }) => <span>{row.label}</span>,
                                    }}
                                </FilterList>
                            )}
                        </div>
                        <p tid="picked">{picked.value}</p>
                    </StoryPage>
                );

                function onFilterKeydown(event: KeyboardEvent) {
                    if (event.key === 'Tab' && !inVegetables.value) {
                        event.preventDefault();
                        left = { query: query.value, view: list.value?.readView() };
                        inVegetables.value = true;
                        query.value = '';
                    } else if (event.key === 'Backspace' && query.value === '' && inVegetables.value) {
                        event.preventDefault();
                        back();
                    }
                }

                function back() {
                    inVegetables.value = false;
                    query.value = left.query;
                    pendingView.value = left.view;
                }
            },
        }),
};
