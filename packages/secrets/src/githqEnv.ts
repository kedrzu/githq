import { defineEnvVariable } from '@nzyme/ioc/defineEnvVariable.js';

/**
 * Which secrets to read: `dev` (default), `prod`, `stats` for the usage statistics script alone, or `review` for the App Review demo
 * account's script alone. Picks the store's
 * prefix (`GithqSecretStore`); `secrets.ts` reads the same variable to say which secrets apply.
 */
export const GITHQ_ENV = defineEnvVariable('GITHQ_ENV', { default: 'dev' });
