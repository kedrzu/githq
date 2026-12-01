import type { Fetch } from '@nzyme/types/Fetch.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';
import { expect, test } from 'bun:test';

import { createGitHubRequester } from './createGitHubRequester.js';
import { getSdk } from './generated.gen.js';
import { GitHubApiError } from './GitHubApiError.js';
import { readCheckRunAnnotations } from './readCheckRunAnnotations.js';
import type { WorkflowJobAnnotation } from './readCheckRunAnnotations.js';

test('reads failures and warnings in GitHub’s order, leaves notices out, and tells an empty title as none', async () => {
    const sdk = answering([], () => ({
        nodes: [
            {
                id: 'CR_1',
                annotations: {
                    nodes: [
                        { annotationLevel: 'NOTICE', title: 'Note', message: 'Cache restored' },
                        {
                            annotationLevel: 'FAILURE',
                            title: '',
                            message: 'The job was not acquired by Runner of type hosted even after multiple attempts',
                        },
                        null,
                        { annotationLevel: 'WARNING', title: 'Node 16', message: 'Node.js 16 actions are deprecated' },
                    ],
                },
            },
            { id: 'CR_2', annotations: { nodes: [] } },
        ],
    }));

    const expected = new Map<string, WorkflowJobAnnotation[]>([
        [
            'CR_1',
            [
                {
                    level: 'failure',
                    title: null,
                    message: 'The job was not acquired by Runner of type hosted even after multiple attempts',
                },
                { level: 'warning', title: 'Node 16', message: 'Node.js 16 actions are deprecated' },
            ],
        ],
        ['CR_2', []],
    ]);
    expect(await readCheckRunAnnotations(sdk, ['CR_1', 'CR_2'])).toEqual(expected);
});

test('asks at most 100 ids a call and reads the answers of every call', async () => {
    const asked: string[][] = [];
    const sdk = answering(asked, ids => ({ nodes: ids.map(id => ({ id, annotations: { nodes: [] } })) }));
    const ids = Array.from({ length: 201 }, (_, index) => `CR_${index}`);

    const annotations = await readCheckRunAnnotations(sdk, ids);

    expect(asked.map(chunk => chunk.length)).toEqual([100, 100, 1]);
    expect(asked.flat()).toEqual(ids);
    expect([...annotations.keys()]).toEqual(ids);
});

test('asks nothing for no ids', async () => {
    const asked: string[][] = [];

    expect(
        await readCheckRunAnnotations(
            answering(asked, () => ({ nodes: [] })),
            [],
        ),
    ).toEqual(new Map());
    expect(asked).toEqual([]);
});

test('a refused chunk fails the read', async () => {
    const fetch: Fetch = (_, init) => {
        const ids = readIds(init);
        return Promise.resolve(
            ids.includes('CR_150')
                ? Response.json({ data: null, errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible' }] })
                : Response.json({ data: { nodes: ids.map(id => ({ id, annotations: { nodes: [] } })) } }),
        );
    };
    const sdk = getSdk(createGitHubRequester({ getToken: () => 'token', fetch }));
    const ids = Array.from({ length: 200 }, (_, index) => `CR_${index}`);

    await expect(readCheckRunAnnotations(sdk, ids)).rejects.toBeInstanceOf(GitHubApiError);
});

function answering(asked: string[][], answer: (ids: string[]) => unknown) {
    const fetch: Fetch = (_, init) => {
        const ids = readIds(init);
        asked.push(ids);
        return Promise.resolve(Response.json({ data: answer(ids) }));
    };

    return getSdk(createGitHubRequester({ getToken: () => 'token', fetch }));
}

function readIds(init: RequestInit | undefined) {
    const body: unknown = JSON.parse(typeof init?.body === 'string' ? init.body : '{}');
    const ids = isPlainObject(body) && isPlainObject(body.variables) ? body.variables.ids : undefined;
    const read: string[] = [];
    for (const id of Array.isArray(ids) ? ids : []) {
        if (typeof id === 'string') {
            read.push(id);
        }
    }

    return read;
}
