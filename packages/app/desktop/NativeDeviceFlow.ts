import type { DeviceFlowFailure, DeviceFlowResult, DeviceFlowShape } from '@/auth/DeviceFlow.js';

import type { NativeBridgeShape } from './NativeBridge.js';

/**
 * The desktop app's device flow: the native commands `device_start` and `device_finish`, which talk to GitHub from
 * Rust and poll there — never through githq.dev. Their rejections become the flow's failures.
 */
export function createNativeDeviceFlow(bridge: NativeBridgeShape): DeviceFlowShape {
    return {
        requestCode: clientId => settle(bridge.startDeviceSignIn(clientId)),
        // The native side stops polling once the code expires or the next `device_start` supersedes it.
        awaitGrant: () => settle(bridge.finishDeviceSignIn()),
    };
}

async function settle<T>(command: Promise<T>): Promise<DeviceFlowResult<T>> {
    try {
        return { ok: true, value: await command };
    } catch (error) {
        return { ok: false, failure: readFailure(error) };
    }
}

/**
 * The failure a native command rejected with. `superseded` answers an attempt githq itself replaced, which is
 * abandoned by then and not heard; should the current one hear it, it is `failed`, so a new code is offered rather
 * than a wait that never ends.
 */
function readFailure(error: unknown): DeviceFlowFailure {
    switch (error) {
        case 'expired':
        case 'denied':
        case 'offline':
        case 'unknownApp':
            return error;
        default:
            return 'failed';
    }
}
