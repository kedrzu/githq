/**
 * Sets up the data of the App Review demo account, `githq-review` (mobile D12): two small public repositories of a
 * backyard weather station with labels, milestones, issues and pull requests, and a project tracking them with a
 * Status, a Priority and a Sprint field and a Board view. Apple's reviewers sign in to the iPhone app with this
 * account's token, so the app has something to show them.
 *
 * Run it with `bun --cwd packages/app app-review-demo`; it reads `APP_REVIEW_GITHUB_TOKEN` from the secret store itself
 * (the `secrets` skill). It is idempotent: everything is found by its name or title first and created only when
 * missing, so a second run creates nothing and a run that stopped half-way finishes the job. It never deletes or
 * rewrites what exists, so a change to the data below reaches only what is still missing.
 *
 * GraphQL wherever GitHub has the mutation; REST for what it lacks: creating a repository with a first commit,
 * milestones and commit statuses. The token cannot write workflows (no `workflow` scope), so the pull requests' checks
 * are commit statuses rather than Actions runs. GitHub forbids requesting a review from, or approving, your own pull
 * request, so the one review is a comment.
 */
import { setTimeout as sleep } from 'node:timers/promises';

import { GithqSecretStore } from '@githq/secrets/GithqSecretStore.js';
import { APP_REVIEW_GITHUB_TOKEN } from '@githq/secrets/secrets.js';
import { createContainer } from '@nzyme/ioc/Container.js';
import { loadSecretsConfig } from '@nzyme/secrets/loadSecretsConfig.js';
import { assert } from '@nzyme/utils/assert.js';
import { assertNever } from '@nzyme/utils/assertNever.js';

import { capitalize } from '@/utils/capitalize.js';

const API = 'https://api.github.com';
// GitHub's secondary rate limit counts content-creating requests; a fresh account is flagged quickly when it bursts.
const MUTATION_PAUSE_MS = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const PROJECT_TITLE = 'Weather station';
const BOARD_VIEW = 'Board';
// GitHub names a new project's first view "View 1"; the script renames it.
const DEFAULT_VIEW = 'View 1';
const TABLE_VIEW = 'All items';
const PRIORITY_FIELD = 'Priority';
const SPRINT_FIELD = 'Sprint';
const SPRINTS = ['Sprint 1', 'Sprint 2', 'Sprint 3'];
const SPRINT_DAYS = 14;

type Priority = 'high' | 'medium' | 'low';
type ItemStatus = 'Todo' | 'In Progress' | 'Done';

interface DemoRepo {
    name: string;
    description: string;
    /** Committed to `main` in one commit after the repository is created. */
    files: Record<string, string>;
    milestones: DemoMilestone[];
    issues: DemoIssue[];
    pulls: DemoPull[];
}

interface DemoMilestone {
    title: string;
    description: string;
    dueInDays: number;
}

interface DemoIssue {
    /** How other issues' and pull requests' bodies refer to it: `{{key}}` becomes `#<number>`. */
    key: string;
    title: string;
    body: string;
    labels: string[];
    priority: Priority;
    status: ItemStatus;
    milestone?: string;
    assigned?: boolean;
    comments?: string[];
}

interface DemoPull {
    branch: string;
    title: string;
    body: string;
    /** The whole new content of each file the branch's one commit changes or adds. */
    files: Record<string, string>;
    state: 'ready' | 'draft' | 'merged';
    priority: Priority;
    status: ItemStatus;
    /** The commit status on the branch's head, as an outside CI would report it. */
    check: 'success' | 'pending';
    review?: DemoReview;
}

interface DemoReview {
    body: string;
    path: string;
    /** The line the inline comment sits on, found by its text in the new file. */
    lineText: string;
    comment: string;
}

interface RepoState {
    id: string;
    url: string;
    mainOid: string;
    labels: Map<string, string>;
    milestones: Map<string, string>;
    issues: Map<string, IssueState>;
    pulls: Map<string, PullState>;
}

interface IssueState {
    id: string;
    number: number;
    state: 'OPEN' | 'CLOSED';
    commentCount: number;
}

interface PullState {
    id: string;
    number: number;
    state: 'OPEN' | 'CLOSED' | 'MERGED';
    reviewCount: number;
    assigneeCount: number;
    headOid: string;
}

/** An issue or a pull request to put on the project, with the field values it gets there. */
interface ProjectEntry {
    contentId: string;
    priority: Priority;
    status: ItemStatus;
}

interface Viewer {
    id: string;
    login: string;
}

interface Project {
    id: string;
    url: string;
    public: boolean;
    shortDescription: string | null;
    fields: Map<string, ProjectField>;
    views: Map<string, string>;
}

interface ProjectField {
    id: string;
    /** Option ids of a single select field, iteration ids of an iteration field, by name or title. */
    options: Map<string, string>;
}

const LABELS: Record<string, { color: string; description: string }> = {
    bug: { color: 'd73a4a', description: "Something isn't working" },
    feature: { color: 'a2eeef', description: 'New capability' },
    docs: { color: '0075ca', description: 'Documentation' },
    'priority: high': { color: 'b60205', description: 'Fix or ship this first' },
    'priority: medium': { color: 'fbca04', description: 'Next in line' },
    'priority: low': { color: '0e8a16', description: 'When there is time' },
};

const SENSORS_H = `#pragma once

#include <stdint.h>

typedef struct {
    float temperature_c;
    float humidity_pct;
    float pressure_hpa;
    float wind_speed_ms;
    float rain_mm;
} reading_t;

void sensors_init(void);
reading_t sensors_read(void);
`;

const SENSORS_C = `#include "sensors.h"

#include "bme280.h"
#include "driver/gpio.h"

#define RAIN_GAUGE_PIN GPIO_NUM_27
#define ANEMOMETER_PIN GPIO_NUM_26
#define MM_PER_TIP 0.2794f
#define MS_PER_PULSE_HZ 0.667f

static volatile uint32_t rain_tips;
static volatile uint32_t wind_pulses;

static void IRAM_ATTR on_rain_tip(void *arg) {
    rain_tips++;
}

static void IRAM_ATTR on_wind_pulse(void *arg) {
    wind_pulses++;
}

void sensors_init(void) {
    bme280_init();
    gpio_set_intr_type(RAIN_GAUGE_PIN, GPIO_INTR_NEGEDGE);
    gpio_set_intr_type(ANEMOMETER_PIN, GPIO_INTR_NEGEDGE);
    gpio_install_isr_service(0);
    gpio_isr_handler_add(RAIN_GAUGE_PIN, on_rain_tip, NULL);
    gpio_isr_handler_add(ANEMOMETER_PIN, on_wind_pulse, NULL);
}

reading_t sensors_read(void) {
    bme280_sample_t sample = bme280_sample();
    reading_t reading = {
        .temperature_c = sample.temperature,
        .humidity_pct = sample.humidity,
        .pressure_hpa = sample.pressure / 100.0f,
        .wind_speed_ms = wind_pulses * MS_PER_PULSE_HZ / 60.0f,
        .rain_mm = rain_tips * MM_PER_TIP,
    };
    wind_pulses = 0;
    rain_tips = 0;
    return reading;
}
`;

const SENSORS_C_DEBOUNCED = SENSORS_C.replace(
    '#define MS_PER_PULSE_HZ 0.667f\n',
    '#define MS_PER_PULSE_HZ 0.667f\n// The reed switch bounces for a few milliseconds on every tip.\n#define RAIN_DEBOUNCE_US 50000\n',
)
    .replace(
        'static volatile uint32_t wind_pulses;\n',
        'static volatile uint32_t wind_pulses;\nstatic volatile int64_t last_tip_us;\n',
    )
    .replace(
        '    rain_tips++;\n',
        '    int64_t now = esp_timer_get_time();\n    if (now - last_tip_us < RAIN_DEBOUNCE_US) {\n        return;\n    }\n    last_tip_us = now;\n    rain_tips++;\n',
    )
    .replace('#include "driver/gpio.h"\n', '#include "driver/gpio.h"\n#include "esp_timer.h"\n');

const MAIN_C = `#include <stdio.h>

#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "sensors.h"
#include "uplink.h"

#define READING_INTERVAL_MS (5 * 60 * 1000)

void app_main(void) {
    sensors_init();
    uplink_connect();

    while (true) {
        reading_t reading = sensors_read();
        uplink_send(&reading);
        vTaskDelay(pdMS_TO_TICKS(READING_INTERVAL_MS));
    }
}
`;

const MAIN_C_DEEP_SLEEP = `#include <stdio.h>

#include "esp_sleep.h"
#include "sensors.h"
#include "uplink.h"

#define READING_INTERVAL_US (5ULL * 60 * 1000 * 1000)

// Wakes up, sends one reading and goes back to sleep: the radio is off between readings.
void app_main(void) {
    sensors_init();
    uplink_connect();

    reading_t reading = sensors_read();
    uplink_send(&reading);
    uplink_disconnect();

    // TODO: keep counting rain tips while asleep (ULP coprocessor).
    esp_sleep_enable_timer_wakeup(READING_INTERVAL_US);
    esp_deep_sleep_start();
}
`;

const DASHBOARD_INDEX = `import { fetchReadings } from './readings.js';

const station = new URLSearchParams(location.search).get('station') ?? 'backyard';

const latest = (await fetchReadings(station, { hours: 1 })).at(-1);
if (latest) {
    document.querySelector('#temperature')!.textContent = \`\${latest.temperatureC.toFixed(1)} °C\`;
    document.querySelector('#humidity')!.textContent = \`\${latest.humidityPct.toFixed(0)} %\`;
    document.querySelector('#wind')!.textContent = \`\${latest.windSpeedMs.toFixed(1)} m/s\`;
}
`;

const DASHBOARD_INDEX_CHART = DASHBOARD_INDEX.replace(
    "import { fetchReadings } from './readings.js';\n",
    "import { drawTemperatureChart } from './charts.js';\nimport { fetchReadings } from './readings.js';\n",
).concat(`
drawTemperatureChart(document.querySelector('#chart')!, await fetchReadings(station, { hours: 24 }));
`);

const DASHBOARD_CHARTS = `import type { Reading } from './readings.js';

const WIDTH = 640;
const HEIGHT = 200;

/** Draws the readings' temperature as a line, oldest on the left. */
export function drawTemperatureChart(canvas: HTMLCanvasElement, readings: Reading[]) {
    const context = canvas.getContext('2d');
    if (!context || readings.length < 2) {
        return;
    }
    const temperatures = readings.map(reading => reading.temperatureC);
    const min = Math.min(...temperatures);
    const max = Math.max(...temperatures);
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.beginPath();
    temperatures.forEach((temperature, index) => {
        const x = (index / (temperatures.length - 1)) * WIDTH;
        const y = HEIGHT - ((temperature - min) / (max - min || 1)) * HEIGHT;
        context.lineTo(x, y);
    });
    context.stroke();
}
`;

const DASHBOARD_READINGS = `export interface Reading {
    time: string;
    temperatureC: number;
    humidityPct: number;
    pressureHpa: number;
    windSpeedMs: number;
    rainMm: number;
}

export interface ReadingsQuery {
    hours: number;
}

/** The station's readings of the last hours, oldest first. */
export async function fetchReadings(station: string, query: ReadingsQuery): Promise<Reading[]> {
    const response = await fetch(\`/api/stations/\${station}/readings?hours=\${query.hours}\`);
    if (!response.ok) {
        throw new Error(\`Readings answered \${response.status}\`);
    }
    return response.json();
}
`;

const REPOS: DemoRepo[] = [
    {
        name: 'weather-station',
        description:
            'Firmware for a solar-powered backyard weather station (ESP32): temperature, humidity, pressure, wind and rain.',
        files: {
            'README.md': `# weather-station

Firmware for a small solar-powered weather station on an ESP32. Every five minutes it reads a BME280 (temperature,
humidity, pressure), an anemometer and a tipping-bucket rain gauge, and sends the reading over Wi-Fi to the
[dashboard](../weather-dashboard).

## Hardware

- ESP32 DevKitC, 6 V solar panel, 18650 cell with a TP4056 charger
- BME280 on I²C (SDA 21, SCL 22)
- Anemometer on GPIO 26, rain gauge on GPIO 27 (both reed switches to ground)

Wiring details: [docs/wiring.md](docs/wiring.md).

## Building

\`\`\`sh
cd firmware
pio run -t upload
\`\`\`
`,
            'docs/wiring.md': `# Wiring

| Part | Pin | ESP32 |
| --- | --- | --- |
| BME280 SDA | SDA | GPIO 21 |
| BME280 SCL | SCL | GPIO 22 |
| Anemometer | reed switch | GPIO 26 |
| Rain gauge | reed switch | GPIO 27 |

Both reed switches use the internal pull-up; keep their cables under 10 m.
`,
            'firmware/platformio.ini': `[env:esp32dev]
platform = espressif32
board = esp32dev
framework = espidf
monitor_speed = 115200
`,
            'firmware/src/main.c': MAIN_C,
            'firmware/src/sensors.c': SENSORS_C,
            'firmware/src/sensors.h': SENSORS_H,
            '.gitignore': '.pio/\n.vscode/\n',
        },
        milestones: [
            {
                title: 'v1.0 First outdoor install',
                description: 'Everything the station needs to run on the fence post for a month unattended.',
                dueInDays: 21,
            },
            {
                title: 'v1.1 Battery life',
                description: 'A week without sun on one charge.',
                dueInDays: 60,
            },
        ],
        issues: [
            {
                key: 'rain',
                title: 'Rain gauge double-counts tips in heavy rain',
                body: 'During the storm on Saturday the station reported 41 mm while the manual gauge next to it showed 23 mm.\n\nThe reed switch bounces when the bucket tips, and every bounce is counted as a tip. We need a debounce in the interrupt handler.',
                labels: ['bug', 'priority: high'],
                priority: 'high',
                status: 'In Progress',
                milestone: 'v1.0 First outdoor install',
                assigned: true,
                comments: [
                    'Confirmed on the bench: one tip produces 2–3 falling edges within ~5 ms on the scope.',
                    '50 ms should be safe: even in a downpour the bucket tips at most a few times a second.',
                ],
            },
            {
                key: 'wind-direction',
                title: 'Add wind direction from the wind vane',
                body: 'The vane is a resistor ladder: each of its 16 positions gives a different voltage on the ADC.\n\n- [x] Measure the voltage of each position\n- [ ] Map the voltages to compass points\n- [ ] Average the direction over the reading interval\n- [ ] Send it with each reading',
                labels: ['feature', 'priority: medium'],
                priority: 'medium',
                status: 'In Progress',
                milestone: 'v1.0 First outdoor install',
                assigned: true,
            },
            {
                key: 'wiring',
                title: 'Document the wiring of the BME280 and the anemometer',
                body: 'Which pin goes where, and the pull-ups. A photo of the board would help too.',
                labels: ['docs', 'priority: low'],
                priority: 'low',
                status: 'Done',
                milestone: 'v1.0 First outdoor install',
                assigned: true,
            },
            {
                key: 'wifi',
                title: 'Wi-Fi reconnect loop after the router restarts',
                body: 'After the router rebooted overnight the station kept reconnecting every few seconds and sent nothing until it was power-cycled.',
                labels: ['bug', 'priority: high'],
                priority: 'high',
                status: 'Done',
                milestone: 'v1.0 First outdoor install',
                assigned: true,
                comments: [
                    'Fixed by backing off between reconnect attempts; it has survived three router restarts since.',
                ],
            },
            {
                key: 'pressure',
                title: 'Pressure readings drift after a few hours',
                body: 'Pressure creeps up by about 2 hPa over six hours while the reference station nearby stays flat. Possibly self-heating: the BME280 sits right next to the ESP32.',
                labels: ['bug', 'priority: medium'],
                priority: 'medium',
                status: 'Todo',
                milestone: 'v1.0 First outdoor install',
                assigned: true,
                comments: [
                    'Moving the sensor 5 cm away on a short cable halved the drift. Forced mode instead of normal mode might do the rest.',
                ],
            },
            {
                key: 'humidity',
                title: 'Humidity reads 5% high next to the reference hygrometer',
                body: 'Consistently about 5 percentage points above the reference, at every humidity level. An offset in the config should be enough.',
                labels: ['bug', 'priority: low'],
                priority: 'low',
                status: 'Todo',
            },
            {
                key: 'sleep',
                title: 'Deep sleep between readings',
                body: 'The station draws ~80 mA all the time; with deep sleep between readings it should last a week without sun.\n\n- [x] Measure the current draw today\n- [ ] Sleep between readings\n- [ ] Keep counting rain tips while asleep (ULP coprocessor)\n- [ ] Measure again\n\nRain counting while asleep has to keep the debounce from {{rain}}.',
                labels: ['feature', 'priority: high'],
                priority: 'high',
                status: 'In Progress',
                milestone: 'v1.1 Battery life',
                assigned: true,
            },
            {
                key: 'battery',
                title: 'Report the battery voltage with each reading',
                body: 'So the dashboard can warn before the cell runs flat. The divider on GPIO 35 is already soldered.',
                labels: ['feature', 'priority: medium'],
                priority: 'medium',
                status: 'Todo',
                milestone: 'v1.1 Battery life',
                assigned: true,
            },
            {
                key: 'ota',
                title: 'Over-the-air firmware updates',
                body: 'Climbing the fence post with a laptop for every update is getting old.',
                labels: ['feature', 'priority: low'],
                priority: 'low',
                status: 'Todo',
                milestone: 'v1.1 Battery life',
            },
        ],
        pulls: [
            {
                branch: 'fix/rain-gauge-debounce',
                title: 'Debounce the rain gauge',
                body: 'Ignores falling edges within 50 ms of the last counted tip, so one tip of the bucket counts once.\n\nFixes {{rain}}',
                files: { 'firmware/src/sensors.c': SENSORS_C_DEBOUNCED },
                state: 'ready',
                priority: 'high',
                status: 'In Progress',
                check: 'success',
                review: {
                    body: 'Tested on the bench with the scope: one count per tip now.',
                    path: 'firmware/src/sensors.c',
                    lineText: '#define RAIN_DEBOUNCE_US 50000',
                    comment: 'Could this be a Kconfig option? A bigger bucket tips more slowly.',
                },
            },
            {
                branch: 'feat/deep-sleep',
                title: 'Sleep between readings',
                body: 'Sends one reading per wake-up and sleeps in between. Rain tips are not counted while asleep yet.\n\nPart of {{sleep}}',
                files: { 'firmware/src/main.c': MAIN_C_DEEP_SLEEP },
                state: 'draft',
                priority: 'high',
                status: 'In Progress',
                check: 'pending',
            },
        ],
    },
    {
        name: 'weather-dashboard',
        description: "Web dashboard for the backyard weather station's readings.",
        files: {
            'README.md': `# weather-dashboard

A small web page showing what the [weather station](../weather-station) measures: the latest reading and the last
24 hours.

\`\`\`sh
npm install
npm run dev
\`\`\`

Open \`http://localhost:5173/?station=backyard\`.
`,
            'package.json': `{
    "name": "weather-dashboard",
    "private": true,
    "type": "module",
    "scripts": {
        "dev": "vite",
        "build": "vite build"
    },
    "devDependencies": {
        "typescript": "^5.9.0",
        "vite": "^7.1.0"
    }
}
`,
            'index.html': `<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8" />
        <title>Weather</title>
    </head>
    <body>
        <p>Temperature <strong id="temperature">–</strong></p>
        <p>Humidity <strong id="humidity">–</strong></p>
        <p>Wind <strong id="wind">–</strong></p>
        <canvas id="chart" width="640" height="200"></canvas>
        <script type="module" src="/src/index.ts"></script>
    </body>
</html>
`,
            'src/index.ts': DASHBOARD_INDEX,
            'src/readings.ts': DASHBOARD_READINGS,
        },
        milestones: [],
        issues: [
            {
                key: 'chart',
                title: 'Show the last 24 hours of temperature as a line chart',
                body: 'The latest reading alone says little; a day of temperature shows the trend.',
                labels: ['feature', 'priority: medium'],
                priority: 'medium',
                status: 'Done',
                assigned: true,
            },
            {
                key: 'units',
                title: 'Wind speed shown in m/s even when km/h is selected',
                body: 'Switching the units to metric (km/h) changes the temperature but the wind stays in m/s.',
                labels: ['bug', 'priority: medium'],
                priority: 'medium',
                status: 'Todo',
                assigned: true,
            },
            {
                key: 'dark',
                title: 'Dark mode',
                body: 'The dashboard lives on a tablet in the hallway; at night it is far too bright.',
                labels: ['feature', 'priority: low'],
                priority: 'low',
                status: 'Todo',
            },
            {
                key: 'setup-docs',
                title: 'Explain how to point the dashboard at a station',
                body: 'The README says nothing about the `station` parameter or where the readings come from.',
                labels: ['docs', 'priority: low'],
                priority: 'low',
                status: 'Todo',
            },
        ],
        pulls: [
            {
                branch: 'feat/temperature-chart',
                title: 'Add a 24-hour temperature chart',
                body: 'Draws the last 24 hours of temperature on a canvas under the latest reading.\n\nCloses {{chart}}',
                files: { 'src/charts.ts': DASHBOARD_CHARTS, 'src/index.ts': DASHBOARD_INDEX_CHART },
                state: 'merged',
                priority: 'medium',
                status: 'Done',
                check: 'success',
            },
        ],
    },
];

const container = createContainer();
await loadSecretsConfig(container, [container.resolve(GithqSecretStore)]);
const token = container.resolve(APP_REVIEW_GITHUB_TOKEN);

const viewer = await readViewer();
console.log(`Signed in as ${viewer.login}`);

const entries: ProjectEntry[] = [];
const repoIds: string[] = [];
for (const repo of REPOS) {
    const state = await setUpRepo(repo);
    repoIds.push(state.id);
    for (const issue of repo.issues) {
        const issueState = state.issues.get(issue.title);
        assert(issueState);
        entries.push({ contentId: issueState.id, priority: issue.priority, status: issue.status });
    }
    for (const pull of repo.pulls) {
        const pullState = state.pulls.get(pull.branch);
        assert(pullState);
        entries.push({ contentId: pullState.id, priority: pull.priority, status: pull.status });
    }
    console.log(
        `${state.url}: ${state.issues.size} issues, ${state.pulls.size} pull requests, ${state.milestones.size} milestones`,
    );
}

const demoProject = await setUpProject(repoIds, entries);
console.log(`${demoProject.url}: ${entries.length} items, views ${[...demoProject.views.keys()].join(', ')}`);

/** Creates the repository with its files, labels, milestones, issues and pull requests, whichever are missing. */
async function setUpRepo(repo: DemoRepo) {
    let state = await readRepo(repo.name);
    if (!state) {
        await rest('/user/repos', { name: repo.name, description: repo.description, auto_init: true });
        state = await waitForRepo(repo.name);
    }

    // The first commit of `auto_init` has only a README, so another file tells whether the files were committed.
    const probe = Object.keys(repo.files).find(path => path !== 'README.md');
    assert(probe);
    if (!(await readFileExists(repo.name, `main:${probe}`))) {
        state.mainOid = await commitFiles({
            repo: repo.name,
            branch: 'main',
            headOid: state.mainOid,
            message: 'Initial version',
            files: repo.files,
        });
    }

    for (const [name, label] of Object.entries(LABELS)) {
        if (!state.labels.has(name)) {
            const created = await graphql<{ createLabel: { label: { id: string } } }>({
                query: `
                    mutation ($input: CreateLabelInput!) {
                        createLabel(input: $input) {
                            label {
                                id
                            }
                        }
                    }
                `,
                variables: {
                    input: { repositoryId: state.id, name, color: label.color, description: label.description },
                },
            });
            state.labels.set(name, created.createLabel.label.id);
        }
    }

    for (const milestone of repo.milestones) {
        if (!state.milestones.has(milestone.title)) {
            await rest(`/repos/${viewer.login}/${repo.name}/milestones`, {
                title: milestone.title,
                description: milestone.description,
                due_on: new Date(Date.now() + milestone.dueInDays * DAY_MS).toISOString(),
            });
        }
    }
    state = await readRepo(repo.name);
    assert(state);

    const numbers = new Map<string, number>();
    for (const issue of repo.issues) {
        const issueState = await setUpIssue({ issue, repo: state, numbers });
        numbers.set(issue.key, issueState.number);
    }
    for (const pull of repo.pulls) {
        await setUpPull({ pull, repoName: repo.name, repo: state, numbers });
    }
    return state;
}

interface SetUpIssueParams {
    issue: DemoIssue;
    repo: RepoState;
    numbers: Map<string, number>;
}

async function setUpIssue({ issue, repo, numbers }: SetUpIssueParams) {
    let state = repo.issues.get(issue.title);
    if (!state) {
        const milestoneId = issue.milestone === undefined ? undefined : repo.milestones.get(issue.milestone);
        const created = await graphql<{ createIssue: { issue: { id: string; number: number } } }>({
            query: `
                mutation ($input: CreateIssueInput!) {
                    createIssue(input: $input) {
                        issue {
                            id
                            number
                        }
                    }
                }
            `,
            variables: {
                input: {
                    repositoryId: repo.id,
                    title: issue.title,
                    body: fillReferences(issue.body, numbers),
                    labelIds: issue.labels.map(name => repo.labels.get(name)),
                    assigneeIds: issue.assigned ? [viewer.id] : [],
                    milestoneId,
                },
            },
        });
        state = { ...created.createIssue.issue, state: 'OPEN', commentCount: 0 };
        repo.issues.set(issue.title, state);
    }

    // Comments are added in order, so the ones already on GitHub are the first `commentCount` of the list.
    for (const body of (issue.comments ?? []).slice(state.commentCount)) {
        await graphql({
            query: `
                mutation ($input: AddCommentInput!) {
                    addComment(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: {
                input: { subjectId: state.id, body },
            },
        });
    }

    if (issue.status === 'Done' && state.state === 'OPEN' && !isClosedByPull(issue.key)) {
        await graphql({
            query: `
                mutation ($input: CloseIssueInput!) {
                    closeIssue(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: {
                input: { issueId: state.id, stateReason: 'COMPLETED' },
            },
        });
        state.state = 'CLOSED';
    }
    return state;
}

interface SetUpPullParams {
    pull: DemoPull;
    repoName: string;
    repo: RepoState;
    numbers: Map<string, number>;
}

async function setUpPull({ pull, repoName, repo, numbers }: SetUpPullParams) {
    let headOid = await readBranchOid(repoName, pull.branch);
    if (headOid === null) {
        await graphql({
            query: `
                mutation ($input: CreateRefInput!) {
                    createRef(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: {
                input: { repositoryId: repo.id, name: `refs/heads/${pull.branch}`, oid: repo.mainOid },
            },
        });
        headOid = repo.mainOid;
    }
    if (headOid === repo.mainOid) {
        headOid = await commitFiles({
            repo: repoName,
            branch: pull.branch,
            headOid,
            message: pull.title,
            files: pull.files,
        });
    }

    let state = repo.pulls.get(pull.branch);
    if (!state) {
        const created = await graphql<{ createPullRequest: { pullRequest: { id: string; number: number } } }>({
            query: `
                mutation ($input: CreatePullRequestInput!) {
                    createPullRequest(input: $input) {
                        pullRequest {
                            id
                            number
                        }
                    }
                }
            `,
            variables: {
                input: {
                    repositoryId: repo.id,
                    baseRefName: 'main',
                    headRefName: pull.branch,
                    title: pull.title,
                    body: fillReferences(pull.body, numbers),
                    draft: pull.state === 'draft',
                },
            },
        });
        state = { ...created.createPullRequest.pullRequest, state: 'OPEN', reviewCount: 0, assigneeCount: 0, headOid };
        repo.pulls.set(pull.branch, state);
    }
    if (state.assigneeCount === 0) {
        await graphql({
            query: `
                mutation ($input: AddAssigneesToAssignableInput!) {
                    addAssigneesToAssignable(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: { input: { assignableId: state.id, assigneeIds: [viewer.id] } },
        });
    }

    await setCheck({ repoName, oid: state.headOid, state: pull.check });

    if (pull.review && state.reviewCount === 0) {
        const line = pull.files[pull.review.path]?.split('\n').indexOf(pull.review.lineText);
        assert(line !== undefined && line >= 0, `"${pull.review.lineText}" is not in ${pull.review.path}`);
        await graphql({
            query: `
                mutation ($input: AddPullRequestReviewInput!) {
                    addPullRequestReview(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: {
                input: {
                    pullRequestId: state.id,
                    event: 'COMMENT',
                    body: pull.review.body,
                    threads: [{ path: pull.review.path, line: line + 1, side: 'RIGHT', body: pull.review.comment }],
                },
            },
        });
        state.reviewCount = 1;
    }

    if (pull.state === 'merged' && state.state === 'OPEN') {
        await graphql({
            query: `
                mutation ($input: MergePullRequestInput!) {
                    mergePullRequest(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: {
                input: { pullRequestId: state.id, mergeMethod: 'SQUASH' },
            },
        });
        state.state = 'MERGED';
    }
}

interface SetCheckParams {
    repoName: string;
    oid: string;
    state: DemoPull['check'];
}

/** Reports the commit's build as an outside CI would, unless it already has a `ci/build` status. */
async function setCheck({ repoName, oid, state }: SetCheckParams) {
    const path = `/repos/${viewer.login}/${repoName}/commits/${oid}/status`;
    const combined = (await rest(path)) as { statuses: { context: string }[] };
    if (combined.statuses.some(status => status.context === 'ci/build')) {
        return;
    }
    await rest(`/repos/${viewer.login}/${repoName}/statuses/${oid}`, {
        state,
        context: 'ci/build',
        description: state === 'success' ? 'Build and unit tests passed' : 'Waiting for a runner',
    });
}

/** Creates the user's project with its fields and Board view, links the repositories and sets every item's fields. */
async function setUpProject(repositoryIds: string[], projectEntries: ProjectEntry[]) {
    let project = await readProject();
    if (!project) {
        await graphql({
            query: `
                mutation ($input: CreateProjectV2Input!) {
                    createProjectV2(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: {
                input: { ownerId: viewer.id, title: PROJECT_TITLE },
            },
        });
        project = await readProject();
        assert(project);
    }
    if (!project.public || !project.shortDescription) {
        await graphql({
            query: `
                mutation ($input: UpdateProjectV2Input!) {
                    updateProjectV2(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: {
                input: {
                    projectId: project.id,
                    public: true,
                    shortDescription: 'Firmware and dashboard of the backyard weather station',
                },
            },
        });
    }

    if (!project.fields.has(PRIORITY_FIELD)) {
        await graphql({
            query: `
                mutation ($input: CreateProjectV2FieldInput!) {
                    createProjectV2Field(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: {
                input: {
                    projectId: project.id,
                    dataType: 'SINGLE_SELECT',
                    name: PRIORITY_FIELD,
                    singleSelectOptions: [
                        { name: 'High', color: 'RED', description: 'Fix or ship this first' },
                        { name: 'Medium', color: 'YELLOW', description: 'Next in line' },
                        { name: 'Low', color: 'GREEN', description: 'When there is time' },
                    ],
                },
            },
        });
    }
    if (!project.fields.has(SPRINT_FIELD)) {
        const start = startOfWeek(Date.now() - SPRINT_DAYS * DAY_MS);
        await graphql({
            query: `
                mutation ($input: CreateProjectV2FieldInput!) {
                    createProjectV2Field(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: {
                input: {
                    projectId: project.id,
                    dataType: 'ITERATION',
                    name: SPRINT_FIELD,
                    iterationConfiguration: {
                        startDate: toDate(start),
                        duration: SPRINT_DAYS,
                        iterations: SPRINTS.map((title, index) => ({
                            title,
                            startDate: toDate(start + index * SPRINT_DAYS * DAY_MS),
                            duration: SPRINT_DAYS,
                        })),
                    },
                },
            },
        });
    }
    if (!project.views.has(BOARD_VIEW)) {
        await graphql({
            query: `
                mutation ($input: CreateProjectV2ViewInput!) {
                    createProjectV2View(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: { input: { projectId: project.id, name: BOARD_VIEW, layout: 'BOARD_LAYOUT' } },
        });
    }
    const defaultViewId = project.views.get(DEFAULT_VIEW);
    if (defaultViewId !== undefined && !project.views.has(TABLE_VIEW)) {
        await graphql({
            query: `
                mutation ($input: UpdateProjectV2ViewInput!) {
                    updateProjectV2View(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: { input: { viewId: defaultViewId, name: TABLE_VIEW } },
        });
    }
    project = await readProject();
    assert(project);

    for (const repositoryId of repositoryIds) {
        await graphql({
            query: `
                mutation ($input: LinkProjectV2ToRepositoryInput!) {
                    linkProjectV2ToRepository(input: $input) {
                        clientMutationId
                    }
                }
            `,
            variables: { input: { projectId: project.id, repositoryId } },
        });
    }

    const values = await readProjectItemValues(project.id);
    for (const entry of projectEntries) {
        let item = values.get(entry.contentId);
        if (!item) {
            const added = await graphql<{ addProjectV2ItemById: { item: { id: string } } }>({
                query: `
                    mutation ($input: AddProjectV2ItemByIdInput!) {
                        addProjectV2ItemById(input: $input) {
                            item {
                                id
                            }
                        }
                    }
                `,
                variables: { input: { projectId: project.id, contentId: entry.contentId } },
            });
            item = { id: added.addProjectV2ItemById.item.id, fields: new Set() };
        }
        const wanted: [string, string][] = [
            ['Status', entry.status],
            [PRIORITY_FIELD, capitalize(entry.priority)],
            [SPRINT_FIELD, sprintOf(entry.status)],
        ];
        for (const [fieldName, optionName] of wanted) {
            if (item.fields.has(fieldName)) {
                continue;
            }
            const field = project.fields.get(fieldName);
            const optionId = field?.options.get(optionName);
            assert(field && optionId, `The project has no ${fieldName} "${optionName}"`);
            const value = fieldName === SPRINT_FIELD ? { iterationId: optionId } : { singleSelectOptionId: optionId };
            await graphql({
                query: `
                    mutation ($input: UpdateProjectV2ItemFieldValueInput!) {
                        updateProjectV2ItemFieldValue(input: $input) {
                            clientMutationId
                        }
                    }
                `,
                variables: { input: { projectId: project.id, itemId: item.id, fieldId: field.id, value } },
            });
        }
    }
    return project;
}

/** Done items sit in the sprint that has ended, items in progress in the current one, the rest in the next. */
function sprintOf(status: ItemStatus) {
    switch (status) {
        case 'Done':
            return SPRINTS[0] ?? '';
        case 'In Progress':
            return SPRINTS[1] ?? '';
        case 'Todo':
            return SPRINTS[2] ?? '';
        default:
            return assertNever(status);
    }
}

/** Whether a merged pull request of the data closes the issue, so closing it by hand would race GitHub. */
function isClosedByPull(issueKey: string) {
    return REPOS.some(repo =>
        repo.pulls.some(pull => pull.state === 'merged' && pull.body.includes(`Closes {{${issueKey}}}`)),
    );
}

async function readViewer() {
    const data = await graphql<{ viewer: Viewer }>({
        query: `
        query {
            viewer {
                id
                login
            }
        }
    `,
    });
    return data.viewer;
}

async function readRepo(name: string): Promise<RepoState | null> {
    interface Data {
        repository: {
            id: string;
            url: string;
            defaultBranchRef: { target: { oid: string } } | null;
            labels: { nodes: { id: string; name: string }[] };
            milestones: { nodes: { id: string; title: string }[] };
            issues: { nodes: (IssueState & { title: string; comments: { totalCount: number } })[] };
            pullRequests: {
                nodes: (Omit<PullState, 'reviewCount' | 'assigneeCount'> & {
                    headRefName: string;
                    reviews: { totalCount: number };
                    assignees: { totalCount: number };
                })[];
            };
        } | null;
    }
    const data = await graphql<Data>({
        query: `
            query ($owner: String!, $name: String!) {
                repository(owner: $owner, name: $name) {
                    id
                    url
                    defaultBranchRef {
                        target {
                            oid
                        }
                    }
                    labels(first: 100) {
                        nodes {
                            id
                            name
                        }
                    }
                    milestones(first: 50, states: [OPEN, CLOSED]) {
                        nodes {
                            id
                            title
                        }
                    }
                    issues(first: 100, states: [OPEN, CLOSED]) {
                        nodes {
                            id
                            number
                            title
                            state
                            comments {
                                totalCount
                            }
                        }
                    }
                    pullRequests(first: 50, states: [OPEN, CLOSED, MERGED]) {
                        nodes {
                            id
                            number
                            state
                            headRefName
                            headOid: headRefOid
                            reviews {
                                totalCount
                            }
                            assignees {
                                totalCount
                            }
                        }
                    }
                }
            }
        `,
        variables: { owner: viewer.login, name },
        allowNotFound: true,
    });
    const repository = data.repository;
    if (!repository?.defaultBranchRef) {
        return null;
    }
    return {
        id: repository.id,
        url: repository.url,
        mainOid: repository.defaultBranchRef.target.oid,
        labels: new Map(repository.labels.nodes.map(label => [label.name, label.id])),
        milestones: new Map(repository.milestones.nodes.map(milestone => [milestone.title, milestone.id])),
        issues: new Map(
            repository.issues.nodes.map(issue => [
                issue.title,
                { id: issue.id, number: issue.number, state: issue.state, commentCount: issue.comments.totalCount },
            ]),
        ),
        pulls: new Map(
            repository.pullRequests.nodes.map(pull => [
                pull.headRefName,
                {
                    id: pull.id,
                    number: pull.number,
                    state: pull.state,
                    headOid: pull.headOid,
                    reviewCount: pull.reviews.totalCount,
                    assigneeCount: pull.assignees.totalCount,
                },
            ]),
        ),
    };
}

/**
 * A repository created with `auto_init` gets its first commit and GitHub's default labels a moment after the REST call
 * answers; creating a label before the defaults land fails on a taken name (`bug`).
 */
async function waitForRepo(name: string) {
    for (let attempt = 0; attempt < 20; attempt++) {
        const state = await readRepo(name);
        if (state && state.labels.size > 0) {
            return state;
        }
        await sleep(1000);
    }
    throw new Error(`${name} has no default branch or labels 20 s after it was created`);
}

/** Whether the object exists, given as `<branch>:<path>`. */
async function readFileExists(repo: string, expression: string) {
    const data = await graphql<{ repository: { object: { id: string } | null } }>({
        query: `
            query ($owner: String!, $name: String!, $expression: String!) {
                repository(owner: $owner, name: $name) {
                    object(expression: $expression) {
                        id
                    }
                }
            }
        `,
        variables: { owner: viewer.login, name: repo, expression },
    });
    return data.repository.object !== null;
}

async function readBranchOid(repo: string, branch: string) {
    const data = await graphql<{ repository: { ref: { target: { oid: string } } | null } }>({
        query: `
            query ($owner: String!, $name: String!, $ref: String!) {
                repository(owner: $owner, name: $name) {
                    ref(qualifiedName: $ref) {
                        target {
                            oid
                        }
                    }
                }
            }
        `,
        variables: { owner: viewer.login, name: repo, ref: `refs/heads/${branch}` },
    });
    return data.repository.ref?.target.oid ?? null;
}

interface CommitFilesParams {
    repo: string;
    branch: string;
    headOid: string;
    message: string;
    files: Record<string, string>;
}

/** Commits the files to the branch in one commit and returns the commit's oid. */
async function commitFiles({ repo, branch, headOid, message, files }: CommitFilesParams) {
    const data = await graphql<{ createCommitOnBranch: { commit: { oid: string } } }>({
        query: `
            mutation ($input: CreateCommitOnBranchInput!) {
                createCommitOnBranch(input: $input) {
                    commit {
                        oid
                    }
                }
            }
        `,
        variables: {
            input: {
                branch: { repositoryNameWithOwner: `${viewer.login}/${repo}`, branchName: branch },
                expectedHeadOid: headOid,
                message: { headline: message },
                fileChanges: {
                    additions: Object.entries(files).map(([path, contents]) => ({
                        path,
                        contents: Buffer.from(contents).toString('base64'),
                    })),
                },
            },
        },
    });
    return data.createCommitOnBranch.commit.oid;
}

async function readProject(): Promise<Project | null> {
    interface Field {
        id?: string;
        name?: string;
        options?: { id: string; name: string }[];
        configuration?: {
            iterations: { id: string; title: string }[];
            completedIterations: { id: string; title: string }[];
        };
    }
    interface Data {
        viewer: {
            projectsV2: {
                nodes: {
                    id: string;
                    title: string;
                    url: string;
                    public: boolean;
                    shortDescription: string | null;
                    fields: { nodes: Field[] };
                    views: { nodes: { id: string; name: string }[] };
                }[];
            };
        };
    }
    const data = await graphql<Data>({
        query: `
        query {
            viewer {
                projectsV2(first: 20) {
                    nodes {
                        id
                        title
                        url
                        public
                        shortDescription
                        fields(first: 50) {
                            nodes {
                                ... on ProjectV2FieldCommon {
                                    id
                                    name
                                }
                                ... on ProjectV2SingleSelectField {
                                    options {
                                        id
                                        name
                                    }
                                }
                                ... on ProjectV2IterationField {
                                    configuration {
                                        iterations {
                                            id
                                            title
                                        }
                                        completedIterations {
                                            id
                                            title
                                        }
                                    }
                                }
                            }
                        }
                        views(first: 20) {
                            nodes {
                                id
                                name
                            }
                        }
                    }
                }
            }
        }
    `,
    });
    const node = data.viewer.projectsV2.nodes.find(project => project.title === PROJECT_TITLE);
    if (!node) {
        return null;
    }
    const fields = new Map<string, ProjectField>();
    for (const field of node.fields.nodes) {
        if (field.id === undefined || field.name === undefined) {
            continue;
        }
        const options = [
            ...(field.options ?? []).map(option => [option.name, option.id] as const),
            ...[...(field.configuration?.iterations ?? []), ...(field.configuration?.completedIterations ?? [])].map(
                iteration => [iteration.title, iteration.id] as const,
            ),
        ];
        fields.set(field.name, { id: field.id, options: new Map(options) });
    }
    return {
        id: node.id,
        url: node.url,
        public: node.public,
        shortDescription: node.shortDescription,
        fields,
        views: new Map(node.views.nodes.map(view => [view.name, view.id])),
    };
}

/** The project's items by their issue's or pull request's id, with the names of the fields each already has a value in. */
async function readProjectItemValues(projectId: string) {
    interface Data {
        node: {
            items: {
                nodes: {
                    id: string;
                    content: { id?: string } | null;
                    fieldValues: { nodes: { field?: { name: string } }[] };
                }[];
            };
        };
    }
    const data = await graphql<Data>({
        query: `
            query ($id: ID!) {
                node(id: $id) {
                    ... on ProjectV2 {
                        items(first: 100) {
                            nodes {
                                id
                                content {
                                    ... on Issue {
                                        id
                                    }
                                    ... on PullRequest {
                                        id
                                    }
                                }
                                fieldValues(first: 20) {
                                    nodes {
                                        ... on ProjectV2ItemFieldSingleSelectValue {
                                            field {
                                                ... on ProjectV2FieldCommon {
                                                    name
                                                }
                                            }
                                        }
                                        ... on ProjectV2ItemFieldIterationValue {
                                            field {
                                                ... on ProjectV2FieldCommon {
                                                    name
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        `,
        variables: { id: projectId },
    });
    const items = new Map<string, { id: string; fields: Set<string> }>();
    for (const item of data.node.items.nodes) {
        if (item.content?.id === undefined) {
            continue;
        }
        const names = item.fieldValues.nodes.flatMap(value => (value.field ? [value.field.name] : []));
        items.set(item.content.id, { id: item.id, fields: new Set(names) });
    }
    return items;
}

/** Replaces each `{{key}}` with `#<number>` of the issue of that key created earlier in the run. */
function fillReferences(text: string, numbers: Map<string, number>) {
    return text.replace(/\{\{([\w-]+)\}\}/g, (_match, key: string) => {
        const number = numbers.get(key);
        assert(number !== undefined, `No issue "${key}" before the text that refers to it`);
        return `#${number}`;
    });
}

function startOfWeek(time: number) {
    const date = new Date(time);
    const daysSinceMonday = (date.getUTCDay() + 6) % 7;
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysSinceMonday);
}

function toDate(time: number) {
    return new Date(time).toISOString().slice(0, 10);
}

export interface GraphqlParams {
    query: string;
    variables?: object;
    /** Answers a `NOT_FOUND` error with the partial data instead of throwing, for a lookup that may find nothing. */
    allowNotFound?: boolean;
}

/** Runs a GraphQL operation as the demo account; a mutation is followed by a pause (`MUTATION_PAUSE_MS`). */
async function graphql<T>({ query, variables = {}, allowNotFound = false }: GraphqlParams): Promise<T> {
    const response = await fetch(`${API}/graphql`, {
        method: 'POST',
        headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }),
    });
    if (!response.ok) {
        throw new Error(`GitHub's GraphQL API answered ${response.status}`);
    }
    const result = (await response.json()) as { data: T; errors?: { type?: string; message: string }[] };
    const errors = (result.errors ?? []).filter(error => !(allowNotFound && error.type === 'NOT_FOUND'));
    if (errors.length > 0) {
        throw new Error(`GitHub's GraphQL API refused it: ${errors.map(error => error.message).join('; ')}`);
    }
    if (query.trimStart().startsWith('mutation')) {
        await sleep(MUTATION_PAUSE_MS);
    }
    return result.data;
}

/**
 * Runs a REST request as the demo account, for what GraphQL cannot do: a POST of the body when there is one, followed
 * by a pause (`MUTATION_PAUSE_MS`), a GET otherwise.
 */
async function rest(path: string, body?: object): Promise<unknown> {
    const headers = {
        Authorization: `bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
    };
    const response = await fetch(
        `${API}${path}`,
        body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers },
    );
    if (!response.ok) {
        throw new Error(`${body ? 'POST' : 'GET'} ${path} answered ${response.status}: ${await response.text()}`);
    }
    if (body) {
        await sleep(MUTATION_PAUSE_MS);
    }
    return response.json();
}
