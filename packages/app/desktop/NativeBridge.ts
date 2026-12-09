import type { AttachmentAnswer } from '@githq/github/attachments.js';
import { defineInterface } from '@nzyme/ioc/Interface.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';

import type { DeviceCode, DeviceGrant } from '@/auth/DeviceFlow.js';
import type { UpdateActivity, UpdateState, UpdateStream } from '@/services/AppUpdate.js';

/** What `token_load` found from an earlier sign-in, and whether the OS credential store works. */
export interface StoredToken {
    /** What `token_save` kept, as it was given: the desktop vault's JSON of the credentials, opaque to the native side. */
    readonly token: string | null;
    /** `false`: the credential store does not work, so a token is kept for this run only. */
    readonly keychain: boolean;
}

/**
 * Why `open_external` did not open a page: `notWebPage` — not an `http:` or `https:` address; `failed` — the system
 * could not open the browser.
 */
export type OpenExternalError = 'notWebPage' | 'failed';

/**
 * Why a device sign-in command did not answer: `expired` — the code ran out before the user approved it; `denied` —
 * the user declined on GitHub; `offline` — GitHub could not be reached; `superseded` — a newer `device_start`
 * replaced the attempt; `unknownApp` — the client ID is not of an OAuth App GitHub lets sign in with the device flow
 * (unknown to GitHub, or its device flow is off); `failed` — anything else.
 */
export type DeviceSignInError = 'expired' | 'denied' | 'offline' | 'superseded' | 'unknownApp' | 'failed';

/** What `loopback_start` opens a port on `127.0.0.1` for. */
export interface LoopbackStartParams {
    /** The sign-in's `state`: only the callback carrying it ends the attempt (`OAUTH_STATE_PATTERN`). */
    readonly state: string;
    /** Where the browser is sent on once the callback came, with how it went as `result`. */
    readonly doneUrl: string;
}

/** What `loopback_start` answers: the port to put in the `redirect_uri`. */
export interface LoopbackStarted {
    readonly port: number;
}

/** What `loopback_finish` answers: GitHub's code, for the app to trade with its PKCE verifier. */
export interface LoopbackCode {
    readonly code: string;
}

/**
 * Why `loopback_finish` (or `loopback_start`) has no code: `denied` — the user declined on GitHub; `timedOut` — the
 * browser did not come back within 10 minutes; `superseded` — a newer attempt or a cancel ended this one; `failed` —
 * anything else (a port that could not be opened, a callback without a code, …).
 */
export type LoopbackSignInError = 'denied' | 'timedOut' | 'superseded' | 'failed';

/** What iOS's sign-in sheet answers: the address GitHub sent it back to, `state`, `code` or `error` and all. */
export interface AuthSessionAnswer {
    readonly url: string;
}

/**
 * Why iOS's sign-in sheet has no address: `cancelled` — the user cancelled iOS's alert or the sheet; `failed` — anything
 * else (the sheet could not open, …).
 */
export type AuthSessionError = 'cancelled' | 'failed';

/** Why `update_set_stream` refused: `notAvailable` — this platform has no choice of stream (Windows). */
export type SetUpdateStreamError = 'notAvailable';

/** Which job's log `read_job_log` reads, and the token to ask GitHub with; it goes to GitHub only. */
export interface ReadJobLogParams {
    readonly owner: string;
    readonly name: string;
    readonly jobId: number;
    readonly token: string;
}

/** What `read_job_log` answers: a log (200) or a refusal (4xx, 5xx), read in full. */
export interface JobLogAnswer {
    readonly status: number;
    /** GitHub's `x-ratelimit-*` and `retry-after`, those it sent; none from the blob. */
    readonly headers: Readonly<Record<string, string>>;
    readonly text: string;
}

/**
 * Why `read_job_log` has no answer: `invalid` — not an owner or a name GitHub could have; `refused` — GitHub redirected
 * elsewhere than to a blob over https, or the blob redirected in turn; `tooLarge` — past the 256 MB read at most;
 * `offline` — GitHub or the blob could not be reached; `failed` — anything else.
 */
export type ReadJobLogError = 'invalid' | 'refused' | 'tooLarge' | 'offline' | 'failed';

/** What `upload_attachment` uploads to GitHub's user attachments; the token goes to GitHub only. */
export interface UploadAttachmentParams {
    /** The app's id for the upload, which {@link NativeBridgeShape.cancelAttachment} names. */
    readonly id: string;
    readonly name: string;
    readonly contentType: string;
    /** The repository's numeric REST id (`databaseId`). */
    readonly repositoryId: number;
    readonly token: string;
    readonly bytes: Uint8Array;
}

/**
 * Why `upload_attachment` has no answer: `invalid` — something it was given is missing or malformed; `offline` — GitHub
 * could not be reached; `aborted` — `cancel_attachment` stopped it; `failed` — anything else.
 */
export type UploadAttachmentError = 'invalid' | 'offline' | 'aborted' | 'failed';

/** A trackpad scroll's phase (`report_scroll_phases` in `packages/desktop/src-tauri/src/lib.rs`). */
export type ScrollPhase = 'began' | 'ended' | 'cancelled';

/**
 * The native apps' commands (`packages/desktop/src-tauri/src/lib.rs`), one method each: those the desktop and the phone
 * app share, and the desktop app's own ({@link DesktopCommandsShape}). A command that fails rejects with its error code,
 * a bare string.
 */
export interface NativeBridgeShape extends DesktopCommandsShape, MobileCommandsShape {
    /** `token_load`: never rejects. */
    loadToken(): Promise<StoredToken>;
    /**
     * `token_save`: keeps `token` — any string, the desktop vault's JSON of the credentials — in place of the earlier
     * one; `false` when the credential store does not work and it is kept for this run only.
     */
    saveToken(token: string): Promise<boolean>;
    /** `token_delete`. */
    deleteToken(): Promise<void>;
    /** `open_external`: opens a web page in the system browser; rejects with an {@link OpenExternalError}. */
    openExternal(url: string): Promise<void>;
    /**
     * `device_start`: asks GitHub for a device code to sign in through an organization's own OAuth App `clientId`,
     * superseding any sign-in already started; rejects with a {@link DeviceSignInError} (`offline`, `superseded`,
     * `unknownApp`, `failed`).
     */
    startDeviceSignIn(clientId: string): Promise<DeviceCode>;
    /**
     * `device_finish`: waits until the user approved the started sign-in on GitHub; rejects with a
     * {@link DeviceSignInError}.
     */
    finishDeviceSignIn(): Promise<DeviceGrant>;
    /** `read_job_log`: asks GitHub for a job's log and reads where it redirects; rejects with a {@link ReadJobLogError}. */
    readJobLog(params: ReadJobLogParams): Promise<JobLogAnswer>;
    /**
     * `upload_attachment`: uploads a file to GitHub's user attachments and answers GitHub's answer, whatever its status;
     * rejects with an {@link UploadAttachmentError}.
     */
    uploadAttachment(params: UploadAttachmentParams): Promise<AttachmentAnswer>;
    /** `cancel_attachment`: stops the upload with this id, which then rejects `aborted`; nothing if it has ended. */
    cancelAttachment(id: string): Promise<void>;
}

/**
 * The desktop app's own commands — its sign-in in the browser, its updater, its window, its trackpad, its opened links,
 * ⌘W — in the desktop build only (`__DESKTOP__`): in the mobile build they reject, and nothing there calls them.
 */
export interface DesktopCommandsShape {
    /**
     * `loopback_start`: opens a port on `127.0.0.1` for the browser sign-in's callback, closing any attempt under way;
     * rejects with a {@link LoopbackSignInError} (`failed`).
     */
    startLoopbackSignIn(params: LoopbackStartParams): Promise<LoopbackStarted>;
    /** `loopback_finish`: waits for the browser to come back to the started attempt; rejects with a {@link LoopbackSignInError}. */
    finishLoopbackSignIn(): Promise<LoopbackCode>;
    /** `loopback_cancel`: closes the port of the attempt under way, whose `loopback_finish` answers `superseded`. */
    cancelLoopbackSignIn(): Promise<void>;
    /**
     * Calls `listener` with the whole state each time it changes (the `update-state` event; a payload that isn't one is
     * ignored); resolves once it listens. Then ask {@link updateStatus}: what changed before is not told again.
     */
    onUpdateState(listener: (state: UpdateState) => void): Promise<void>;
    /** `update_status`: the updater's state now; never rejects. */
    updateStatus(): Promise<UpdateState>;
    /** `update_check`: asks for a check at the user's word; if one is under way, it runs after that. */
    checkForUpdate(): Promise<void>;
    /** `update_set_stream`: follows `stream` and checks it; rejects with a {@link SetUpdateStreamError}. */
    setUpdateStream(stream: UpdateStream): Promise<void>;
    /**
     * `update_restart`: restarts into the ready update, installing it first on Linux and Windows, where the state
     * reports how that goes. Does nothing while checking, downloading or installing.
     */
    restartToUpdate(): Promise<void>;
    /**
     * Calls `listener` each time the window resizes (Tauri's `tauri://resize`), the last time after a change to or from
     * full screen has ended; resolves once it listens.
     */
    onWindowResized(listener: () => void): Promise<void>;
    /** Tauri's `is_fullscreen`: whether the window is in full screen or on its way there. */
    isFullscreen(): Promise<boolean>;
    /**
     * Calls `listener` as the fingers come down on a Mac's trackpad to scroll, lift off, or the system cancels the scroll
     * (the `scroll-phase` event; a payload that isn't one is ignored); resolves once it listens.
     */
    onScrollPhase(listener: (phase: ScrollPhase) => void): Promise<void>;
    /**
     * `link_take`: the app address of the last githq link opened in the desktop app (`/acme/web/issues/12`) that was
     * not taken yet, which it forgets; `null` when there is none. Never rejects.
     */
    takeOpenedLink(): Promise<string | null>;
    /**
     * Calls `listener` each time a githq link is opened in the app (the `link-opened` event, with no payload); resolves
     * once it listens. Then ask {@link takeOpenedLink}: a link opened before is not told again.
     */
    onLinkOpened(listener: () => void): Promise<void>;
    /**
     * Calls `listener` each time ⌘W is pressed on a Mac, or Close Window chosen in its menu, which no longer close the
     * window (the `close-window-pressed` event, `menu.rs`); resolves once it listens.
     */
    onCloseWindowPressed(listener: () => void): Promise<void>;
}

/**
 * The phone app's own commands — its sign-in sheet — in the mobile build only (`__MOBILE__`): in the desktop build they
 * reject, and nothing there calls them.
 */
export interface MobileCommandsShape {
    /**
     * `plugin:auth-session|start` (`packages/desktop/src-tauri/plugins/auth-session`): opens `url` in iOS's sign-in sheet
     * and answers the address GitHub sent the sheet back to; rejects with Tauri's `{ message, code }`, read by
     * {@link readAuthSessionError}.
     */
    startAuthSession(url: string): Promise<AuthSessionAnswer>;
}

/**
 * The native side of a native app, the desktop's or the phone's, through what Tauri injects into its window — the
 * only code that touches it. Resolving it anywhere else (a browser) throws rather than let the app run half working.
 * Native events are listened to as Tauri's own `listen` does: the event plugin's `plugin:event|listen` command, with
 * a callback registered by `transformCallback`.
 */
export const NativeBridge = defineInterface<NativeBridgeShape>({
    name: 'NativeBridge',
    default: () => createTauriBridge(),
});

/** The part of `window.__TAURI_INTERNALS__` the bridge uses. */
interface TauriInternals {
    /**
     * Runs a command; resolves with what it returns, rejects with its error. A typed array as `args` goes as the raw
     * body, which the command reads with its `headers`.
     */
    invoke<T>(command: string, args?: Record<string, unknown> | Uint8Array, options?: TauriInvokeOptions): Promise<T>;
    /** Registers a callback the native side can call; answers its id. */
    transformCallback(callback: (message: unknown) => void, once?: boolean): number;
}

/** What else an invoke sends. */
interface TauriInvokeOptions {
    /** Header values are Latin-1 only: anything else is percent-encoded first. */
    readonly headers?: Readonly<Record<string, string>>;
}

/** What a native event's callback receives. */
interface TauriEventMessage {
    readonly event: string;
    readonly payload: unknown;
}

function createTauriBridge(): NativeBridgeShape {
    const tauri = readTauriInternals();
    return {
        loadToken: () => tauri.invoke<StoredToken>('token_load'),
        saveToken: token => tauri.invoke<boolean>('token_save', { token }),
        deleteToken: async () => {
            await tauri.invoke<null>('token_delete');
        },
        openExternal: async url => {
            await tauri.invoke<null>('open_external', { url });
        },
        // Tauri hands `clientId` to the command's `client_id`.
        startDeviceSignIn: clientId => tauri.invoke<DeviceCode>('device_start', { clientId }),
        finishDeviceSignIn: () => tauri.invoke<DeviceGrant>('device_finish'),
        readJobLog: ({ owner, name, jobId, token }) =>
            tauri.invoke<JobLogAnswer>('read_job_log', { owner, name, jobId, token }),
        // The file as the raw body: as arguments it would go as JSON, a number per byte. The name is percent-encoded,
        // as a header can carry no macOS screenshot's narrow no-break space, nor a Polish letter.
        uploadAttachment: ({ id, name, contentType, repositoryId, token, bytes }) =>
            tauri.invoke<AttachmentAnswer>('upload_attachment', bytes, {
                headers: {
                    'x-githq-upload-id': id,
                    'x-githq-name': encodeURIComponent(name),
                    'x-githq-content-type': contentType,
                    'x-githq-repository-id': String(repositoryId),
                    'x-githq-token': token,
                },
            }),
        cancelAttachment: async id => {
            await tauri.invoke<null>('cancel_attachment', { id });
        },
        // The mobile build drops the desktop app's own commands, with all their code, and the desktop build the phone
        // app's.
        ...(__DESKTOP__ ? createDesktopCommands() : NO_DESKTOP_COMMANDS),
        ...(__MOBILE__ ? createMobileCommands(tauri) : NO_MOBILE_COMMANDS),
    };
}

/** The phone app's own commands, through what Tauri injects into its window. */
function createMobileCommands(tauri: TauriInternals): MobileCommandsShape {
    return {
        startAuthSession: url => tauri.invoke<AuthSessionAnswer>('plugin:auth-session|start', { url }),
    };
}

/** The phone app's own commands in the desktop build, which has none of them and never calls them. */
const NO_MOBILE_COMMANDS: MobileCommandsShape = {
    startAuthSession: () => Promise.reject(new Error('Not a command of the githq desktop app')),
};

/**
 * The {@link AuthSessionError} `startAuthSession` rejected with: a plugin's Swift side rejects with `{ message, code }`
 * rather than a bare code, as the app's own commands do. Anything else is `failed`.
 * @__NO_SIDE_EFFECTS__
 */
export function readAuthSessionError(error: unknown): AuthSessionError {
    return isPlainObject(error) && error.code === 'cancelled' ? 'cancelled' : 'failed';
}

/**
 * The desktop app's own commands, through what Tauri injects into its window. Exported for the bridge's spec, which
 * runs the web's build constants (`__DESKTOP__` is `false` there).
 */
export function createDesktopCommands(): DesktopCommandsShape {
    const tauri = readTauriInternals();
    return {
        // `doneUrl` goes to the command's `done_url`.
        startLoopbackSignIn: ({ state, doneUrl }) =>
            tauri.invoke<LoopbackStarted>('loopback_start', { state, doneUrl }),
        finishLoopbackSignIn: () => tauri.invoke<LoopbackCode>('loopback_finish'),
        cancelLoopbackSignIn: async () => {
            await tauri.invoke<null>('loopback_cancel');
        },
        onUpdateState: listener =>
            listen(tauri, 'update-state', payload => {
                if (isUpdateState(payload)) {
                    listener(payload);
                }
            }),
        updateStatus: () => tauri.invoke<UpdateState>('update_status'),
        checkForUpdate: async () => {
            await tauri.invoke<null>('update_check');
        },
        setUpdateStream: async stream => {
            await tauri.invoke<null>('update_set_stream', { stream });
        },
        restartToUpdate: async () => {
            await tauri.invoke<null>('update_restart');
        },
        onWindowResized: listener => listen(tauri, 'tauri://resize', () => listener()),
        isFullscreen: () => tauri.invoke<boolean>('plugin:window|is_fullscreen'),
        onScrollPhase: listener =>
            listen(tauri, 'scroll-phase', payload => {
                if (payload === 'began' || payload === 'ended' || payload === 'cancelled') {
                    listener(payload);
                }
            }),
        takeOpenedLink: () => tauri.invoke<string | null>('link_take'),
        onLinkOpened: listener => listen(tauri, 'link-opened', () => listener()),
        onCloseWindowPressed: listener => listen(tauri, 'close-window-pressed', () => listener()),
    };
}

/** The desktop app's own commands in the mobile build, which has none of them and never calls them. */
const NO_DESKTOP_COMMANDS: DesktopCommandsShape = {
    startLoopbackSignIn: rejectDesktopCommand,
    finishLoopbackSignIn: rejectDesktopCommand,
    cancelLoopbackSignIn: rejectDesktopCommand,
    onUpdateState: rejectDesktopCommand,
    updateStatus: rejectDesktopCommand,
    checkForUpdate: rejectDesktopCommand,
    setUpdateStream: rejectDesktopCommand,
    restartToUpdate: rejectDesktopCommand,
    onWindowResized: rejectDesktopCommand,
    isFullscreen: rejectDesktopCommand,
    onScrollPhase: rejectDesktopCommand,
    takeOpenedLink: rejectDesktopCommand,
    onLinkOpened: rejectDesktopCommand,
    onCloseWindowPressed: rejectDesktopCommand,
};

function rejectDesktopCommand(): Promise<never> {
    return Promise.reject(new Error('Not a command of the githq phone app'));
}

/** Calls `handler` with the payload of each `event` the native side emits; resolves once it listens. */
async function listen(tauri: TauriInternals, event: string, handler: (payload: unknown) => void) {
    const callback = tauri.transformCallback(message => {
        if (isEventMessage(message) && message.event === event) {
            handler(message.payload);
        }
    });
    await tauri.invoke<number>('plugin:event|listen', { event, target: { kind: 'Any' }, handler: callback });
}

function readTauriInternals(): TauriInternals {
    const internals: unknown = '__TAURI_INTERNALS__' in window ? window.__TAURI_INTERNALS__ : undefined;
    if (!isTauriInternals(internals)) {
        throw new Error('A native build of githq runs in the githq desktop or phone app only');
    }

    return internals;
}

function isTauriInternals(value: unknown): value is TauriInternals {
    return (
        typeof value === 'object' &&
        value !== null &&
        'invoke' in value &&
        typeof value.invoke === 'function' &&
        'transformCallback' in value &&
        typeof value.transformCallback === 'function'
    );
}

function isEventMessage(value: unknown): value is TauriEventMessage {
    return (
        typeof value === 'object' &&
        value !== null &&
        'event' in value &&
        typeof value.event === 'string' &&
        'payload' in value
    );
}

function isUpdateState(payload: unknown): payload is UpdateState {
    return (
        isPlainObject(payload) &&
        typeof payload.version === 'string' &&
        (payload.commit === null || typeof payload.commit === 'string') &&
        (payload.stream === 'stable' || payload.stream === 'development') &&
        typeof payload.canChoose === 'boolean' &&
        typeof payload.manual === 'boolean' &&
        (payload.checkedAt === null || typeof payload.checkedAt === 'number') &&
        isUpdateActivity(payload.activity)
    );
}

function isUpdateActivity(activity: unknown): activity is UpdateActivity {
    if (!isPlainObject(activity)) {
        return false;
    }

    switch (activity.kind) {
        case 'idle':
        case 'checking':
        case 'upToDate':
        case 'noRelease':
            return true;
        case 'ready':
        case 'installing':
        case 'installFailed':
            return typeof activity.version === 'string';
        case 'downloading':
            return (
                typeof activity.version === 'string' &&
                (activity.percent === null || typeof activity.percent === 'number')
            );
        case 'failed':
            return activity.reason === 'offline' || activity.reason === 'unreachable';
        default:
            return false;
    }
}
