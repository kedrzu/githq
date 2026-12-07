/// <reference types="bun" />
import { expect, test } from 'bun:test';

import { createPromise } from '@nzyme/utils/createPromise.js';

import type { DeviceCode, DeviceGrant } from '@/auth/DeviceFlow.js';

import type { NativeBridgeShape } from './NativeBridge.js';
import { createNativeDeviceFlow } from './NativeDeviceFlow.js';

const CODE: DeviceCode = { userCode: 'WDJB-MJHT', verificationUri: 'https://github.com/login/device', expiresIn: 900 };
const GRANT: DeviceGrant = {
    token: 'gho_octocat',
    scope: 'repo,project,read:org',
    refreshToken: null,
    expiresIn: null,
};

test('passes the client ID to the native side and answers what it answers', async () => {
    const started: string[] = [];
    const flow = createNativeDeviceFlow(
        createBridge({
            startDeviceSignIn: clientId => {
                started.push(clientId);
                return Promise.resolve(CODE);
            },
            finishDeviceSignIn: () => Promise.resolve(GRANT),
        }),
    );

    expect(await flow.requestCode('Ov23liAAAAAAAAAAAAAA')).toEqual({ ok: true, value: CODE });
    expect(started).toEqual(['Ov23liAAAAAAAAAAAAAA']);
    expect(await flow.awaitGrant(new AbortController().signal)).toEqual({ ok: true, value: GRANT });
});

test("the native side's rejections become the flow's failures; anything else, `superseded` too, is `failed`", async () => {
    const cases = [
        ['expired', 'expired'],
        ['denied', 'denied'],
        ['offline', 'offline'],
        ['unknownApp', 'unknownApp'],
        ['failed', 'failed'],
        ['superseded', 'failed'],
        [new Error('IPC'), 'failed'],
    ] as const;
    for (const [error, failure] of cases) {
        const flow = createNativeDeviceFlow(
            createBridge({
                startDeviceSignIn: () => rejectWith<DeviceCode>(error),
                finishDeviceSignIn: () => rejectWith<DeviceGrant>(error),
            }),
        );

        expect(await flow.requestCode('Ov23liAAAAAAAAAAAAAA')).toEqual({ ok: false, failure });
        expect(await flow.awaitGrant(new AbortController().signal)).toEqual({ ok: false, failure });
    }
});

/** A promise rejected as the native side rejects: with the bare error code. */
function rejectWith<T>(error: unknown): Promise<T> {
    const answer = createPromise<T>();
    answer.reject(error);
    return answer.promise;
}

/** The native side with only the device sign-in commands answering. */
function createBridge(device: Pick<NativeBridgeShape, 'startDeviceSignIn' | 'finishDeviceSignIn'>): NativeBridgeShape {
    const notExpected = () => Promise.reject(new Error('Not expected'));
    return {
        ...device,
        loadToken: notExpected,
        saveToken: notExpected,
        deleteToken: notExpected,
        openExternal: notExpected,
        readJobLog: notExpected,
        uploadAttachment: notExpected,
        cancelAttachment: notExpected,
        startLoopbackSignIn: notExpected,
        finishLoopbackSignIn: notExpected,
        cancelLoopbackSignIn: notExpected,
        onUpdateState: notExpected,
        checkForUpdate: notExpected,
        setUpdateStream: notExpected,
        updateStatus: notExpected,
        restartToUpdate: notExpected,
        onWindowResized: notExpected,
        isFullscreen: notExpected,
        onScrollPhase: notExpected,
        takeOpenedLink: notExpected,
        onLinkOpened: notExpected,
        onCloseWindowPressed: notExpected,
        startAuthSession: notExpected,
    };
}
