import type { NativeBridgeShape } from '@/desktop/NativeBridge.js';

/**
 * A fake native side answering only the commands in `overrides`: every other one rejects, so a test notices when the
 * code under test reaches a command it did not expect.
 *
 * @util
 */
export function fakeNativeBridge(overrides: Partial<NativeBridgeShape> = {}): NativeBridgeShape {
    return {
        loadToken: notExpected,
        saveToken: notExpected,
        deleteToken: notExpected,
        openExternal: notExpected,
        startDeviceSignIn: notExpected,
        finishDeviceSignIn: notExpected,
        readJobLog: notExpected,
        uploadAttachment: notExpected,
        cancelAttachment: notExpected,
        startLoopbackSignIn: notExpected,
        finishLoopbackSignIn: notExpected,
        cancelLoopbackSignIn: notExpected,
        onUpdateState: notExpected,
        updateStatus: notExpected,
        checkForUpdate: notExpected,
        setUpdateStream: notExpected,
        restartToUpdate: notExpected,
        onWindowResized: notExpected,
        isFullscreen: notExpected,
        onScrollPhase: notExpected,
        takeOpenedLink: notExpected,
        onLinkOpened: notExpected,
        onCloseWindowPressed: notExpected,
        startAuthSession: notExpected,
        ...overrides,
    };
}

function notExpected(): Promise<never> {
    return Promise.reject(new Error('Not expected'));
}
