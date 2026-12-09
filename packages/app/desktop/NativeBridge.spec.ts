import { createContainer } from '@nzyme/vue-ioc/createContainer.js';
import { expect, onTestFinished, test } from 'vitest';

import { createDesktopCommands, NativeBridge } from './NativeBridge.js';

// The desktop app's own commands are created directly: the bridge resolved here has none of them, as the specs build
// with the web's constants (`__DESKTOP__` is `false`).

const STATE = {
    version: '0.2.0',
    commit: null,
    stream: 'stable',
    canChoose: true,
    manual: false,
    checkedAt: null,
    activity: { kind: 'idle' },
} as const;

test("the updater's state is listened for as Tauri listens, unknown fields tolerated and anything malformed ignored", async () => {
    const tauri = fakeTauri();
    const bridge = createDesktopCommands();
    const states: unknown[] = [];

    await bridge.onUpdateState(state => states.push(state));

    expect(tauri.invoked).toEqual([
        { command: 'plugin:event|listen', args: { event: 'update-state', target: { kind: 'Any' }, handler: 1 } },
    ]);

    const downloading = { ...STATE, activity: { kind: 'downloading', version: '0.3.0', percent: null } };
    const withMore = { ...STATE, checkedAt: 5, added: 1, activity: { kind: 'ready', version: '0.3.0', added: 2 } };
    tauri.call(1, { event: 'update-state', id: 1, payload: downloading });
    tauri.call(1, { event: 'update-state', id: 2, payload: withMore });

    for (const malformed of [
        null,
        { ...STATE, version: 2 },
        { ...STATE, stream: 'nightly' },
        { ...STATE, activity: { kind: 'somethingNew' } },
        { ...STATE, activity: { kind: 'ready' } },
        { ...STATE, activity: { kind: 'failed', reason: 'other' } },
    ]) {
        tauri.call(1, { event: 'update-state', id: 3, payload: malformed });
    }

    // Anything else on the callback is not the updater's.
    tauri.call(1, { event: 'something-else', id: 4, payload: STATE });
    expect(states).toEqual([downloading, withMore]);
});

test("the updater's commands are the native ones, the stream its argument", async () => {
    const tauri = fakeTauri();
    const bridge = createDesktopCommands();

    await bridge.updateStatus();
    await bridge.checkForUpdate();
    await bridge.setUpdateStream('development');
    await bridge.restartToUpdate();

    expect(tauri.invoked).toEqual([
        { command: 'update_status' },
        { command: 'update_check' },
        { command: 'update_set_stream', args: { stream: 'development' } },
        { command: 'update_restart' },
    ]);
});

test("a device sign-in starts with the organization app's client ID as the command's argument", async () => {
    const tauri = fakeTauri();
    const bridge = createContainer().resolve(NativeBridge);

    await bridge.startDeviceSignIn('Ov23lif2w5Bag9u6xwag');

    expect(tauri.invoked).toEqual([{ command: 'device_start', args: { clientId: 'Ov23lif2w5Bag9u6xwag' } }]);
});

test("the browser sign-in's commands are the native ones, the state and where the browser goes after as arguments", async () => {
    const tauri = fakeTauri();
    const bridge = createDesktopCommands();

    await bridge.startLoopbackSignIn({ state: 'state-0123456789abcdef', doneUrl: 'https://githq.dev/auth/desktop' });
    await bridge.finishLoopbackSignIn();
    await bridge.cancelLoopbackSignIn();

    expect(tauri.invoked).toEqual([
        {
            command: 'loopback_start',
            args: { state: 'state-0123456789abcdef', doneUrl: 'https://githq.dev/auth/desktop' },
        },
        { command: 'loopback_finish' },
        { command: 'loopback_cancel' },
    ]);
});

test("the window's resizing is listened for as Tauri listens, and full screen asked of Tauri's own window command", async () => {
    const tauri = fakeTauri();
    const bridge = createDesktopCommands();
    let resized = 0;

    await bridge.onWindowResized(() => resized++);
    await bridge.isFullscreen();

    expect(tauri.invoked).toEqual([
        { command: 'plugin:event|listen', args: { event: 'tauri://resize', target: { kind: 'Any' }, handler: 1 } },
        { command: 'plugin:window|is_fullscreen' },
    ]);

    tauri.call(1, { event: 'tauri://resize', id: 1, payload: { width: 1, height: 1 } });
    tauri.call(1, { event: 'something-else', id: 2, payload: null });
    expect(resized).toBe(1);
});

test('an attachment goes as the raw body, what it is as headers, its name percent-encoded; a cancel names it', async () => {
    const tauri = fakeTauri();
    const bridge = createContainer().resolve(NativeBridge);
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    // macOS names a screenshot with a narrow no-break space (U+202F), which no header can carry.
    const name = 'Zrzut ekranu 2026-12-01 o 10.41.07\u202fPM żółć.png';

    await bridge.uploadAttachment({
        id: 'u-1',
        name,
        contentType: 'image/png',
        repositoryId: 1296269,
        token: 'gho_x',
        bytes,
    });
    await bridge.cancelAttachment('u-1');

    expect(tauri.invoked).toEqual([
        {
            command: 'upload_attachment',
            args: bytes,
            options: {
                headers: {
                    'x-githq-upload-id': 'u-1',
                    'x-githq-name':
                        'Zrzut%20ekranu%202026-12-01%20o%2010.41.07%E2%80%AFPM%20%C5%BC%C3%B3%C5%82%C4%87.png',
                    'x-githq-content-type': 'image/png',
                    'x-githq-repository-id': '1296269',
                    'x-githq-token': 'gho_x',
                },
            },
        },
        { command: 'cancel_attachment', args: { id: 'u-1' } },
    ]);
    // What Tauri's own `invoke` does with them: a header beyond Latin-1 would throw here.
    const [upload] = tauri.invoked;
    expect(() => new Headers(upload?.options?.headers)).not.toThrow();
});

/** A command the fake Tauri was asked to run. */
interface FakeInvocation {
    readonly command: string;
    readonly args?: Record<string, unknown> | Uint8Array;
    readonly options?: FakeInvokeOptions;
}

interface FakeInvokeOptions {
    readonly headers?: Readonly<Record<string, string>>;
}

/** Puts a fake of what Tauri injects into the window for the test's length. */
function fakeTauri() {
    const callbacks = new Map<number, (message: unknown) => void>();
    const invoked: FakeInvocation[] = [];
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
        configurable: true,
        value: {
            invoke: (command: string, args?: Record<string, unknown> | Uint8Array, options?: FakeInvokeOptions) => {
                invoked.push({
                    command,
                    ...(args === undefined ? {} : { args }),
                    ...(options === undefined ? {} : { options }),
                });
                return Promise.resolve(null);
            },
            transformCallback: (callback: (message: unknown) => void) => {
                const id = callbacks.size + 1;
                callbacks.set(id, callback);
                return id;
            },
        },
    });
    onTestFinished(() => {
        Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
    });

    return {
        invoked,
        /** Calls a registered callback, as the native side does. */
        call: (id: number, message: unknown) => callbacks.get(id)?.(message),
    };
}
