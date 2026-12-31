# 2027 Training System

A standalone training planner and log. The initial schedule is a working draft, not a finalized routine. Edit it as goals, equipment, recovery, and availability become clearer.

## Start

1. Open `index.html` in a modern browser on your laptop.
2. In **Week**, select the training week and session. Read the planned work, then record what actually happened. Drag an unlogged session to rearrange this week's calendar; on a phone or with keyboard navigation, use its move control instead. Logged or completed sessions retain their original date.
3. In **Plan**, adjust exercise names, prescriptions, and the weekly structure. Save changes to the selected week. Set a new future template only when the change should carry forward.
4. In **Progress**, review completed sessions and training trends. Do not treat missing data as zero performance.
5. In **Weekly review**, record observations, copy the review, and create the next week's plan.
6. In **Settings**, export JSON backups and import existing data.

The app does not require an account, installation, subscription, or internet connection.

## Initial plan assumptions

The starting week includes three gym strength sessions, two morning swim sessions scheduled around remote-work days, handstand practice, dedicated knee work, and weekend flexibility. The gym draft retains leg press and includes Hackenschmidt squats in addition rather than substituting them. Weekdays and detailed sets, repetitions, loads, and progressions are provisional and editable.

### Annual goals

These are the editable planning targets discussed in the original shared squat-goals conversation, plus the updated 5 km swim goal:

| Goal | Starting point | 2027 target |
| --- | --- | --- |
| Dragon squat | 5–6 pistol squats per leg | 3 controlled reps per leg |
| Bar muscle-up | 5 strict pull-ups | 1 clean bar muscle-up |
| Toes-to-bar | 1 lying leg raise with difficulty | 5 consecutive strict reps |
| Handstand | Establish actual baseline | 15-second freestanding hold |
| Swimming | 1,000 m in about 40 minutes (rests included) | 5,000 m in one session |
| Knee capacity | Establish actual baseline and follow applicable PT guidance | Support sustainable training |

The suggested skill milestones and gym prescriptions are planning references, not a finalized program or guaranteed progression.

### Full-body workout draft

The proposed workouts are now loaded into the tracker so you can review and edit them in Plan. Exercise selection, sets, rep ranges, substitutions, and knee tolerances remain subject to review; the Hackenschmidt squat is included with its prescription left open.

A previously untouched starter template upgrades automatically. Customized recurring templates and dated plans are preserved rather than overwritten. Use **Plan → Load proposed gym routine** to load the draft into the selected week's existing unlogged gym sessions, without moving them or changing other sessions. Completed or logged gym sessions are left intact.

| Gym day | Candidate exercises |
| --- | --- |
| Monday | Wall handstand; assisted dragon squat; strict pull-ups; Bulgarian split squat; dumbbell bench press; seated cable row; reverse crunch |
| Wednesday | Explosive pull-ups; assisted straight-bar dip; Romanian deadlift; dumbbell overhead press; leg press and Hackenschmidt squat; hanging knee raise |
| Friday | Wall handstand / balance; assisted dragon squat; pull-ups; dips; hip thrust; chest-supported row; bent-knee leg lowers |

Source: the original Dragon squat timeline planning conversation. The later discussion favored morning swimming on remote-work days and weekend flexibility over the earlier draft's evening or weekend swim arrangements.

## Training records

- **Strength:** record actual sets, reps and load. Identify equipment or variation changes when they affect comparability. Leave unused fields blank.
- **Swimming:** record actual distance and time, consistently using the same timing convention (e.g., elapsed time including rests).
- **Handstand, flexibility and knee work:** log duration, repetitions or holds, plus relevant qualitative notes.
- **Session notes:** note substitutions, missed exercises, fatigue, discomfort, technique issues and other context that numbers do not capture.

Separate planned prescriptions from actual results. The exercise names should remain stable across weeks when comparing trends. Keep an exercise identifier or name consistent when the movement is comparable; treat a meaningful variation change as a separate exercise.

## Weekly operating cycle

| When | Action |
| --- | --- |
| Before the week | Review schedule and edit the week's plan to match actual availability. |
| During training | Record each session's actual results, including substitutions and notes. |
| End of week | Review completion, trends, fatigue, technique, knee symptoms and constraints. |
| Before next week | Create a new plan based on the current week, then make explicit adjustments. |
| After review | Export a dated JSON backup. |

Use `weekly-review.md` for the AI-assisted review workflow. The app can copy or download its weekly summary, and a complete JSON backup can be used to prepare an importable, approved next-week update. This is an optional human-in-the-loop process, not automatic coaching. The app remains useful without it.

## Phone, laptop and backups

### GitHub Pages: hosted access

The app can be published as a static GitHub Pages project and opened from a phone or laptop without running the local launcher. Connect it to the same separate private GitHub data repository on both devices to synchronize training history. See `PAGES.md` for setup, credentials, privacy, and migrating browser data.

### Optional local web server

For more reliable handling of the HTML and browser storage across devices, use the included Python launcher from this directory:

- Laptop only: run "python serve.py", then open the local address it prints.
- Phone on the same Wi-Fi: run "python serve.py --lan" on your laptop, then open the printed LAN address in the phone's browser. Keep the laptop awake and the server running. Use this only on a trusted local network. Stop the server with Ctrl+C when finished.

The server serves the application, not a shared database or an AI service. Local records are scoped to the browser and address; the localhost URL, LAN URL, and direct HTML file may have different stored datasets. GitHub sync can connect those copies to one private dataset. Export before switching addresses or configuring sync.

### Data transfer

Data is stored locally by the current browser using localStorage. The HTML file contains the application, not the live training records.

- Keep a primary copy of the HTML and JSON backups. Opening the same HTML in another browser, browser profile, or device does not automatically transfer training history.
- A phone may open a transferred HTML file in a browser, but mobile preview and file URL behavior vary. Some viewers do not support persistent browser storage. Test by entering a temporary record, closing the page, reopening it, and confirming that the record remains.
- To transfer your training history, export JSON on your current device, move the JSON and HTML files to the other device, then import the JSON into the app. Verify the dates and several records.
- If GitHub sync is not configured, data is not automatically synchronized. Treat one device as the source of truth, or transfer the latest backup before logging on another device. Do not assume an import merges edits from two independently modified copies.
- Export before importing, moving the HTML, clearing browser data, changing browsers, or replacing the app with a newer version. Keep multiple dated backups because browser storage can be cleared.
- If the browser blocks local storage for a local HTML file, use a regular browser rather than an embedded file preview. Persistent local storage behavior for file URLs is browser-dependent.

With GitHub sync enabled, use the same private dataset on both devices and export periodic backups for recovery or sharing with an AI assistant. Exported training records may contain personal health-related notes; inspect the file before sharing it.

## Scope

This is a tracker and planning workspace, not a clinical assessment, guaranteed progression algorithm, or medical rehabilitation prescription. Review the initial knee work against any existing physical therapist instructions. A new or worsening symptom should not trigger automated loading progression.

