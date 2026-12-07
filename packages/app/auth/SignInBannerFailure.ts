import type { SignInFailure } from './AuthStore.js';

/**
 * What the sign-in banner (`SignInBanner.vue`) explains: why the session ended or a sign-in failed, and two more of the
 * phone app's own sign-in (IP6) — `offline`, GitHub or githq's token service could not be reached; `noKeychain`, the
 * Keychain does not work, so a sign-in lasts this run only.
 */
export type SignInBannerFailure = SignInFailure | 'offline' | 'noKeychain';
