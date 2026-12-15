<!-- Signing in through the user's organization's own OAuth App (githq.pen "Own app / Column", G20–G31, S6–S7), in the landing page's top bar on the web and the desktop window's chrome there: three steps — the app, created once by an owner (`OrganizationAppCreateStep`); its client ID (`OrganizationAppClientIdForm`); the code to enter on GitHub (`DeviceCodePanel`) — each folding to one line once done. A failure shows its notice on the step it concerns: the client ID on step 2 (G23), the code on step 3 (G25–G27, G29), the expiring-tokens setting on step 1, unfolded (G28); a session GitHub stopped accepting above the steps (G30). Signed in, it says through which app instead and leads back into githq (G31). Enter runs the main action shown, Esc abandons the code. In the phone app (IP13–IP15) it sits under the phone's top bar, back to Sign in, the page's title moving into the bar once scrolled past; the token goes to this iPhone, every field and button is a finger's size, and Continue brings the code into view. -->
<script lang="ts">
/** The session the page was opened in (G31). */
export interface OrganizationAppSession {
  readonly login: string;
  readonly avatarUrl: string;
  /** The organization's app it signed in through; `null` for githq's own. */
  readonly clientId: string | null;
}
</script>

<script lang="ts" setup>
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { provideContext } from '@nzyme/vue-utils/context.js';
import { useIntersectionObserver } from '@nzyme/vue-utils/useIntersectionObserver.js';
import { ArrowLeft, ArrowUpRight, RotateCw } from 'lucide-vue-next';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { RouterLink, useRouter } from 'vue-router';

import { bindCommand } from '@/commands/bindCommand.js';
import { cancelSignIn, signIn } from '@/commands/definitions/index.js';
import { keyOf } from '@/commands/keyOf.js';
import { useCommands } from '@/commands/useCommands.js';
import Avatar from '@/components/Avatar.vue';
import Button from '@/components/Button.vue';
import { KeyHintsContext } from '@/components/KeyHintsContext.js';
import { DOCS_URL } from '@/landing/docsUrl.js';
import LandingNav from '@/landing/LandingNav.vue';
import PhoneBackButton from '@/shell/PhoneBackButton.vue';
import PhoneTopBar from '@/shell/PhoneTopBar.vue';
import { WINDOW_CONTROLS_OVERLAID } from '@/shell/windowControls.js';
import { goBack } from '@/utils/goBack.js';

import DeviceCodePanel from './DeviceCodePanel.vue';
import type { DeviceSignInFailure, DeviceSignInState } from './DeviceSignIn.js';
import OrganizationAppClientIdForm from './OrganizationAppClientIdForm.vue';
import OrganizationAppCreateStep from './OrganizationAppCreateStep.vue';
import OrganizationAppNotice from './OrganizationAppNotice.vue';
import * as l from './OrganizationAppScreen.loc.js';
import OrganizationAppStep from './OrganizationAppStep.vue';
import { isGitHubLogin } from './utils/isGitHubLogin.js';

/** Where "How it works" leads: the docs on what githq can see, and how an organization's own app changes it. */
const HOW_IT_WORKS_URL = `${DOCS_URL}how-it-works/privacy-and-permissions#your-organisations-own-app`;

const props = defineProps<{
  state: DeviceSignInState;
  /**
   * In a native app: the desktop's window (S6, S7), its chrome and the token going straight to this computer; or the
   * phone's (IP13–IP15), its top bar and the token going to this iPhone. On the web without it.
   */
  app?: 'desktop' | 'phone';
  /** The origin githq signs in on, which the app's Homepage URL names (`https://githq.dev`), and githq's icon is on. */
  origin: string;
  /** The client ID to start with: a remembered app's (steps 1 and 2 folded), or the last one's after G30. */
  clientId?: string | null;
  /** The organization owning that app, when known. */
  organization?: string | null;
  /** GitHub stopped accepting the session's organization app (G30). */
  rejected?: boolean;
  /** Opened while signed in (G31). */
  session?: OrganizationAppSession | null;
  /** "Other ways to sign in" (web), "Back" (desktop) or back to "Sign in" (phone). */
  otherWaysLink: RouteLocationRaw;
  /** "Open githq" while signed in. */
  appLink: RouteLocationRaw;
}>();

const emit = defineEmits<{
  /** Continue, "Get a new code", "Try again": ask GitHub for a code for the app. */
  start: [clientId: string, organization: string | null];
  /** "Copy code and open GitHub". */
  open: [];
  /** "Cancel", Esc, Change, or the client ID edited after GitHub refused it: abandon the attempt. */
  cancel: [];
  /** A copy button: copy the text. */
  copy: [text: string];
  /** "Open on GitHub": open the page beside githq. */
  openUrl: [url: string];
}>();

const t = useTranslate();
const router = useRouter();
const clientIdForm = ref<InstanceType<typeof OrganizationAppClientIdForm>>();
const scroller = useTemplateRef('scroller');
const headline = useTemplateRef('headline');
const steps = useTemplateRef('steps');

const desktop = props.app === 'desktop';
const phone = props.app === 'phone';

const clientId = ref(props.clientId ?? '');
const organization = ref(props.organization ?? '');
// Step 1 unfolded: from the start unless an app is already known, and on "Show the steps".
const stepsShown = ref(!props.clientId);
// Whether the attempt under way got as far as a code, so a failure it ends with concerns step 3 rather than step 2.
const reachedCode = ref(props.state.kind === 'waiting');

const failure = computed(() => (props.state.kind === 'failed' ? props.state.failure : null));
const failureStep = computed(() => (failure.value === null ? null : getFailureStep(failure.value)));
const notice = computed(() => (failure.value === null ? null : getNotice(failure.value)));
const codeOpen = computed(() => props.state.kind === 'waiting' || failureStep.value === 3);
const appStepOpen = computed(() => stepsShown.value || failureStep.value === 1);
const clientIdStepOpen = computed(() => !codeOpen.value && failureStep.value !== 1);
const showRejected = computed(() => props.rejected && props.state.kind === 'idle');
// On the phone, the page's title is in the top bar once it is scrolled past, as on iOS.
const headlineHidden = ref(false);
const validOrganization = computed(() => {
  const login = organization.value.trim();
  return login !== '' && isGitHubLogin(login) ? login : null;
});

// A phone has no keyboard to press ↵ or Esc on.
if (phone) {
  provideContext(KeyHintsContext, { hidden: true });
}

useIntersectionObserver({
  element: () => (phone ? headline.value : null),
  options: () => ({ root: scroller.value }),
  onVisible: () => {
    headlineHidden.value = false;
  },
  onHidden: () => {
    headlineHidden.value = true;
  },
});

watch(
  () => props.state.kind,
  async kind => {
    if (kind === 'waiting') {
      reachedCode.value = true;
      // On the phone the code is below the fold: Continue brings it into view, steps 1 and 2 folded above it.
      if (phone) {
        await nextTick();
        steps.value?.scrollIntoView({ block: 'start' });
      }
    } else if (kind !== 'failed') {
      reachedCode.value = false;
    }
  },
);
// GitHub refused the client ID: editing it clears the notice (G23).
watch(clientId, () => {
  if (failureStep.value === 2) {
    emit('cancel');
  }
});

useCommands(() => [
  bindCommand(
    signIn,
    {
      title: getMainActionTitle(),
      section: 'view',
      once: true,
      when: () => getMainAction() !== null,
      run: runMainAction,
    },
    t,
  ),
  bindCommand(
    cancelSignIn,
    {
      section: 'view',
      once: true,
      when: () => !props.session && (props.state.kind === 'waiting' || props.state.kind === 'requesting'),
      run: () => emit('cancel'),
    },
    t,
  ),
]);

/** What Enter does on the page shown; `null` where it is the client ID field's own (Continue). */
function getMainAction() {
  if (props.session) {
    return 'openApp';
  }

  if (props.state.kind === 'waiting') {
    return 'open';
  }

  return failureStep.value === 1 || failureStep.value === 3 ? 'retry' : null;
}

function getMainActionTitle() {
  switch (getMainAction()) {
    case 'openApp':
      return t(l.openGithq);
    case 'open':
      return t(l.copyAndOpen);
    case 'retry':
      return t(failureStep.value === 1 ? l.tryAgain : l.newCode);
    default:
      return undefined;
  }
}

function runMainAction() {
  switch (getMainAction()) {
    case 'openApp':
      void router.push(props.appLink);
      break;
    case 'open':
      emit('open');
      break;
    case 'retry':
      retry();
      break;
    default:
      break;
  }
}

function start(value: string) {
  stepsShown.value = false;
  emit('start', value, validOrganization.value);
}

/** Asks for a new code for the same app. */
function retry() {
  start(clientId.value.trim());
}

/** "Enter its client ID": the app exists, so step 1 folds and the cursor goes to the field. */
async function enterClientId() {
  stepsShown.value = false;
  await nextTick();
  clientIdForm.value?.focus();
}

/** Change: the code is abandoned and the field is back, with the cursor in it. */
async function changeClientId() {
  emit('cancel');
  await nextTick();
  clientIdForm.value?.focus();
}

function back() {
  goBack(router, props.otherWaysLink);
}

function getLead() {
  switch (props.app) {
    case 'desktop':
      return l.leadDesktop;
    case 'phone':
      return l.leadPhone;
    case undefined:
      return l.lead;
    default:
      return assertNever(props.app, 'Unknown app');
  }
}

function getCodeLead() {
  switch (props.app) {
    case 'desktop':
      return l.codeLeadDesktop;
    case 'phone':
      return l.codeLeadPhone;
    case undefined:
      return l.codeLead;
    default:
      return assertNever(props.app, 'Unknown app');
  }
}

function getSignedInLead(session: OrganizationAppSession) {
  const own = session.clientId === null;
  switch (props.app) {
    case 'desktop':
      return own ? l.signedInOwnLeadDesktop : l.signedInLeadDesktop;
    case 'phone':
      return own ? l.signedInOwnLeadPhone : l.signedInLeadPhone;
    case undefined:
      return own ? l.signedInOwnLead : l.signedInLead;
    default:
      return assertNever(props.app, 'Unknown app');
  }
}

/** Which step a failure is explained on: 1 the app's settings, 2 the client ID, 3 the code. */
function getFailureStep(value: DeviceSignInFailure) {
  switch (value) {
    case 'expiringToken':
      return 1;
    case 'unknownApp':
      return 2;
    case 'expired':
    case 'denied':
    case 'missingScopes':
      return 3;
    case 'offline':
    case 'failed':
      return reachedCode.value ? 3 : 2;
    default:
      return assertNever(value, 'Unknown device sign-in failure');
  }
}

function getNotice(value: DeviceSignInFailure) {
  switch (value) {
    case 'expiringToken':
      return { title: t(l.expiringTokenTitle), detail: t(l.expiringTokenDetail) };
    case 'unknownApp':
      return { title: t(l.unknownAppTitle), detail: t(l.unknownAppDetail) };
    case 'expired':
      return { title: t(l.expiredTitle), detail: t(l.expiredDetail) };
    case 'denied':
      return { title: t(l.deniedTitle), detail: t(l.deniedDetail) };
    case 'missingScopes':
      return { title: t(l.missingScopesTitle), detail: t(l.missingScopesDetail) };
    case 'offline':
      return { title: t(l.offlineTitle), detail: t(reachedCode.value ? l.offlineDetail : l.offlineBeforeCodeDetail) };
    case 'failed':
      return { title: t(l.failedTitle), detail: t(reachedCode.value ? l.failedDetail : l.failedBeforeCodeDetail) };
    default:
      return assertNever(value, 'Unknown device sign-in failure');
  }
}
</script>

<template>
  <div :class="[css.organizationAppScreen, phone && css.organizationAppScreen_phone]">
    <PhoneTopBar
      v-if="phone"
      :title="headlineHidden ? t(l.barTitle) : undefined"
    >
      <template #start>
        <PhoneBackButton
          :place="t(l.signIn)"
          @click="back()"
        />
      </template>
    </PhoneTopBar>
    <template v-else-if="desktop">
      <!-- macOS's window controls sit over the window's corner, with no title bar to move the window by. -->
      <div
        v-if="WINDOW_CONTROLS_OVERLAID"
        :class="css.organizationAppScreen_windowBar"
        data-tauri-drag-region
      />
    </template>
    <LandingNav
      v-else
      elsewhere
      :signed-in="!!session"
      :sign-in-link="otherWaysLink"
    />

    <main
      ref="scroller"
      :class="css.organizationAppScreen_main"
    >
      <div :class="css.organizationAppScreen_column">
        <template v-if="session">
          <h1
            ref="headline"
            :class="css.organizationAppScreen_headline"
          >
            {{ t(session.clientId === null ? l.signedInOwnHeadline : l.signedInHeadline) }}
          </h1>
          <p :class="css.organizationAppScreen_lead">{{ t(getSignedInLead(session)) }}</p>

          <dl :class="css.organizationAppScreen_session">
            <div :class="css.organizationAppScreen_sessionRow">
              <dt :class="css.organizationAppScreen_sessionLabel">{{ t(l.account) }}</dt>
              <dd :class="css.organizationAppScreen_sessionValue">
                <Avatar
                  :name="session.login"
                  :src="session.avatarUrl"
                  decorative
                />
                {{ session.login }}
              </dd>
            </div>
            <div :class="css.organizationAppScreen_sessionRow">
              <template v-if="session.clientId === null">
                <dt :class="css.organizationAppScreen_sessionLabel">{{ t(l.app) }}</dt>
                <dd :class="css.organizationAppScreen_sessionValue">{{ t(l.githqApp) }}</dd>
              </template>
              <template v-else>
                <dt :class="css.organizationAppScreen_sessionLabel">{{ t(l.clientIdStep) }}</dt>
                <dd :class="[css.organizationAppScreen_sessionValue, css.organizationAppScreen_mono]">
                  {{ session.clientId }}
                </dd>
              </template>
            </div>
          </dl>

          <div>
            <Button
              variant="light"
              size="lg"
              :link="appLink"
              :kbd="keyOf(signIn)"
              :keyshortcuts="keyOf(signIn)"
            >
              {{ t(l.openGithq) }}
            </Button>
          </div>
          <p :class="css.organizationAppScreen_small">{{ t(l.signOutFirst) }}</p>
        </template>

        <template v-else>
          <RouterLink
            v-if="!phone"
            :to="otherWaysLink"
            :class="css.organizationAppScreen_back"
          >
            <ArrowLeft
              :class="css.organizationAppScreen_backIcon"
              aria-hidden="true"
            />
            {{ t(desktop ? l.back : l.otherWays) }}
          </RouterLink>
          <h1
            ref="headline"
            :class="css.organizationAppScreen_headline"
          >
            {{ t(l.headline) }}
          </h1>
          <p :class="css.organizationAppScreen_lead">{{ t(getLead()) }}</p>

          <OrganizationAppNotice
            v-if="showRejected"
            :title="t(l.rejectedTitle)"
            :detail="t(l.rejectedDetail)"
          />

          <div
            ref="steps"
            :class="css.organizationAppScreen_steps"
          >
            <OrganizationAppStep
              :number="1"
              :title="t(l.appStep)"
              :status="appStepOpen ? 'open' : 'done'"
              :summary="appStepOpen ? undefined : t(l.appStepDone)"
              :phone="phone"
            >
              <template
                v-if="!appStepOpen"
                #action
              >
                <Button
                  variant="link"
                  tone="accent"
                  @click="stepsShown = true"
                >
                  {{ t(l.showSteps) }}
                </Button>
              </template>
              <OrganizationAppNotice
                v-if="failureStep === 1 && notice"
                :title="notice.title"
                :detail="notice.detail"
              >
                <template #action>
                  <Button
                    variant="link"
                    tone="accent"
                    @click="retry()"
                  >
                    {{ t(l.tryAgain) }}
                  </Button>
                </template>
              </OrganizationAppNotice>
              <OrganizationAppCreateStep
                v-model:organization="organization"
                :origin="origin"
                :app="app"
                @copy="emit('copy', $event)"
                @open-url="emit('openUrl', $event)"
                @enter-client-id="enterClientId()"
              />
            </OrganizationAppStep>

            <OrganizationAppStep
              :number="2"
              :title="t(l.clientIdStep)"
              :status="clientIdStepOpen ? 'open' : 'done'"
              :summary="clientIdStepOpen ? undefined : clientId.trim()"
              :summary-mono="!clientIdStepOpen"
              :phone="phone"
            >
              <template
                v-if="!clientIdStepOpen"
                #action
              >
                <Button
                  variant="link"
                  tone="accent"
                  @click="changeClientId()"
                >
                  {{ t(l.change) }}
                </Button>
              </template>
              <p :class="css.organizationAppScreen_stepLead">{{ t(l.clientIdStepLead) }}</p>
              <OrganizationAppClientIdForm
                ref="clientIdForm"
                v-model:client-id="clientId"
                :busy="state.kind === 'requesting'"
                :hint="showRejected ? t(l.lastClientId) : undefined"
                :phone="phone"
                @submit="start"
              >
                <template
                  v-if="failureStep === 2 && notice"
                  #notice
                >
                  <OrganizationAppNotice
                    :title="notice.title"
                    :detail="notice.detail"
                  >
                    <template
                      v-if="failure === 'unknownApp'"
                      #action
                    >
                      <Button
                        variant="link"
                        tone="accent"
                        @click="stepsShown = true"
                      >
                        {{ t(l.showSteps) }}
                      </Button>
                    </template>
                  </OrganizationAppNotice>
                </template>
              </OrganizationAppClientIdForm>
            </OrganizationAppStep>

            <OrganizationAppStep
              :number="3"
              :title="t(l.codeStep)"
              :status="codeOpen ? 'open' : 'later'"
              :summary="codeOpen ? undefined : t(l.codeStepLater)"
              :phone="phone"
            >
              <p :class="css.organizationAppScreen_stepLead">{{ t(getCodeLead()) }}</p>
              <DeviceCodePanel
                v-if="state.kind === 'waiting'"
                :code="state.code"
                :phone="phone"
                @open="emit('open')"
                @cancel="emit('cancel')"
              />
              <template v-else-if="notice">
                <OrganizationAppNotice
                  :title="notice.title"
                  :detail="notice.detail"
                />
                <div>
                  <Button
                    :variant="phone ? 'primary' : 'light'"
                    :size="phone ? 'xl' : 'lg'"
                    :class="phone && css.organizationAppScreen_wide"
                    :icon="RotateCw"
                    :kbd="keyOf(signIn)"
                    :keyshortcuts="keyOf(signIn)"
                    @click="retry()"
                  >
                    {{ t(l.newCode) }}
                  </Button>
                </div>
              </template>
            </OrganizationAppStep>
          </div>
        </template>

        <p :class="css.organizationAppScreen_footnote">
          {{ t(l.revokeNote) }}
          <a
            :class="css.organizationAppScreen_howItWorks"
            :href="HOW_IT_WORKS_URL"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ t(l.howItWorks) }}
            <ArrowUpRight
              :class="css.organizationAppScreen_howItWorksIcon"
              aria-hidden="true"
            />
          </a>
        </p>
      </div>
    </main>

    <footer
      v-if="desktop"
      :class="css.organizationAppScreen_footer"
    >
      <span>{{ t(l.footerOpenSource) }}</span>
      <span>{{ t(l.footerStaysOnGitHub) }}</span>
    </footer>
  </div>
</template>

<style lang="scss" module="css">
// The window's height, scrolling within itself: the iOS app's web view doesn't scroll the page (mobile D54).
.organizationAppScreen {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow-y: auto;
  background: $color-bg;
}

.organizationAppScreen_windowBar {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  height: $window-controls-height;
}

.organizationAppScreen_main {
  display: flex;
  flex: 1;
  justify-content: center;
  padding: 72px $spacing-24 $spacing-96;
}

.organizationAppScreen_column {
  display: flex;
  flex-direction: column;
  gap: 22px;
  width: 600px;
  max-width: 100%;
}

// A 32px hit area round the arrow and the text (G20), its padding taken back by the margin so they stay in place.
.organizationAppScreen_back {
  @include focus-ring;

  display: inline-flex;
  gap: $spacing-6;
  align-items: center;
  align-self: flex-start;
  min-height: 32px;
  padding: $spacing-8;
  margin: -$spacing-8;
  font-size: $font-size-md;
  color: $color-fg-2;
  text-decoration: none;
  border-radius: $radius-md;

  &:hover {
    color: $color-fg;
    background: $color-bg-2;
  }
}

.organizationAppScreen_backIcon {
  width: 14px;
  height: 14px;
}

.organizationAppScreen_headline {
  font-size: $font-size-display;
  font-weight: $font-weight-semibold;
  line-height: $line-height-tight;
  letter-spacing: -0.6px;
  color: $color-fg;
}

.organizationAppScreen_lead {
  font-size: $font-size-xl;
  line-height: 1.55;
  color: $color-fg-2;
}

.organizationAppScreen_steps {
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid $color-border;
}

.organizationAppScreen_stepLead {
  font-size: $font-size-md;
  line-height: $line-height-normal;
  color: $color-fg-2;
}

.organizationAppScreen_session {
  padding: $spacing-8 0;
  margin: 0;
  background: $color-bg-2;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
}

.organizationAppScreen_sessionRow {
  display: grid;
  grid-template-columns: minmax(120px, 1fr) 2fr;
  gap: $spacing-12;
  align-items: center;
  padding: $spacing-10 $spacing-16;
}

.organizationAppScreen_sessionLabel {
  font-size: $font-size-md;
  color: $color-fg-2;
}

.organizationAppScreen_sessionValue {
  display: flex;
  gap: $spacing-8;
  align-items: center;
  margin: 0;
  font-size: $font-size-md;
  color: $color-fg;
}

.organizationAppScreen_mono {
  font-family: $font-family-mono;
  overflow-wrap: anywhere;
}

.organizationAppScreen_small {
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-2;
}

.organizationAppScreen_footnote {
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-2;
}

.organizationAppScreen_howItWorks {
  @include focus-ring;

  display: inline-flex;
  gap: $spacing-4;
  align-items: center;
  margin-left: $spacing-4;
  font-weight: $font-weight-medium;
  color: $color-fg-2;
  text-decoration: none;

  &:hover {
    color: $color-fg;
  }
}

.organizationAppScreen_howItWorksIcon {
  width: 12px;
  height: 12px;
}

.organizationAppScreen_footer {
  display: flex;
  justify-content: space-between;
  padding: $spacing-16 $spacing-24;
  font-size: $font-size-xs;
  color: $color-fg-dim;
}

// The phone (IP13–IP15): the top bar stays while the page scrolls under it, the column at a phone's sizes.
.organizationAppScreen_phone {
  height: 100%;
  min-height: 0;

  .organizationAppScreen_main {
    display: block;
    flex: 1;
    min-height: 0;
    padding: $spacing-24 $spacing-20 calc(#{$spacing-24} + #{$phone-home-indicator-room});
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .organizationAppScreen_column {
    gap: $spacing-20;
    width: auto;
  }

  .organizationAppScreen_headline {
    font-size: $font-size-phone-heading;
    letter-spacing: -0.4px;
  }

  .organizationAppScreen_lead,
  .organizationAppScreen_stepLead {
    font-size: $font-size-xl;
  }

  .organizationAppScreen_steps {
    padding-top: $spacing-4;
  }

  .organizationAppScreen_footnote {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    font-size: $font-size-lg;
  }

  .organizationAppScreen_wide {
    width: 100%;
  }

  // "How it works" on a line of its own, 36px tall.
  .organizationAppScreen_howItWorks {
    min-height: 36px;
    margin-left: 0;
    font-size: $font-size-lg;
  }
}
</style>
