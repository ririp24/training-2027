# Weekly review workflow

Run this at the end of every training week and before constructing the next week. Review changes with the training plan owner; make the final plan edits only after they have been agreed.

## Inputs

- The app's **Weekly review** summary, copied from the interface.
- An exported JSON backup, when a more detailed review is needed.
- Availability, equipment, travel, and other constraints for the upcoming week.
- Relevant notes on technique, discomfort, sleep, recovery and any existing clinical guidance.

## Review rules

1. Distinguish what was planned from what was recorded. Missing records mean unknown or unlogged, not necessarily missed or zero.
2. Review adherence first; determine whether any missed or shortened sessions reflect scheduling conflicts, recovery, pain, or other reasons. Do not infer reasons that were not recorded.
3. Compare comparable performance across weeks: same movement and variation, same equipment/load convention, similar effort, same swimming time convention. Do not fabricate data or derive precise capacity from one attempt.
4. Keep changes small and intentional. Do not raise multiple training variables simultaneously just because a target was met. Where appropriate, change one of load, repetitions, sets, distance, duration, frequency, or exercise difficulty.
5. Keep weeks manageable across strength, swimming, handstand practice, flexibility and knee work. Account for overlapping training demands and missed sessions rather than automatically making them up.
6. Evaluate knee discomfort and technique notes before deciding whether changing training demands makes sense. Follow any existing PT instructions. Do not automatically progress an exercise when there is new/worsening pain, instability, swelling, unusual symptoms, or unresolved technique problems. Flag the issue for the user and leave room for appropriate professional assessment. Do not diagnose or prescribe clinical treatment.
7. Keep the routine provisional where it is not settled. Identify decisions that still require the user's input rather than silently turning assumptions into permanent prescriptions.
8. Preserve historical plans and logs. Changes belong to the next week's plan. Only alter the recurring template if the user intends the change to persist.

## Copy-and-paste AI prompt

```text
You are helping me review my 2027 training log and update the plan for next
week. Review the data below and maintain continuity with last week's goals.

Treat the current exercise selection and routine as provisional. Do not
rewrite the entire schedule or assume that unlogged sessions were skipped.
Do not fabricate missing results. Distinguish completed work, partial work,
missed work, and unknown records. Use actual results and notes as evidence.

Compare comparable exercises and swim sessions only. Preserve a stable
exercise identity and timing/load conventions where possible.

Prioritize sustainable progression, technique, recovery and the knee
constraints I report. Follow any existing physical therapist guidance.
Do not automatically increase knee loading when symptoms are new, worsening,
or unassessed. Identify uncertainties instead of diagnosing symptoms.

Output:
1. Weekly recap: plan vs. actual, including unknown records.
2. Goal-specific progress: dragon squat, bar muscle-up, strict toes-to-bar,
   freestanding handstand, 5 km swimming, flexibility and knee work.
3. Recovery and technique observations supported by the notes.
4. Proposed next-week schedule, retaining the existing design unless
   a clear reason for change is documented.
5. A short change table: what stays, what changes, why, and what I should
   monitor. Include precise prescriptions only for changes supported by
   the evidence and by the context I provide.
6. Decisions I need to make or information I should supply.
7. A concise review note to save in the app.

Where possible, make one adjustment at a time. Do not turn a missed workout
into an automatic extra session. Do not silently modify historical logs,
plans or the permanent template.

WEEKLY REVIEW / EXPORTED DATA:
[Paste the review summary or attach the JSON backup.]

NEXT-WEEK CONSTRAINTS:
[Availability, equipment, travel, recovery, symptoms and relevant guidance.]
```

## Apply the review

1. Read the proposed changes. Correct any misunderstood results or assumptions.
2. Record the agreed review note in the app.
3. Create or open next week's plan, then update the applicable sessions, exercises and prescriptions.
4. Confirm the next week's plan still fits the actual calendar.
5. If a change should recur, update the future template deliberately. Otherwise leave the general template intact.
6. Export a new backup containing both the completed week and the next week's plan.

## Apply an approved plan through a JSON backup

The app does not call an AI service. For a faster assisted update, export the complete JSON backup, attach it in this project, and ask the assistant to perform the weekly review above. After agreeing on changes, request an updated importable JSON backup rather than re-entering every prescription.

Version 1 exports use these top-level fields:

- `version`: format version (currently 1).
- `template`: seven arrays of sessions, Monday through Sunday.
- `plans`: saved seven-day schedules keyed by the Monday date (`YYYY-MM-DD`).
- `logs`: actual results keyed by `YYYY-MM-DD|sessionId`.
- `reviews`: review notes keyed by the Monday date.
- `goals` and `settings`: longer-term targets and preferences.

For an approved next-week update, copy the selected week's saved plan (or its template if there is no snapshot) to the next Monday's date and edit that copy. Do not replace an existing future plan without explicit approval. Preserve the original backup, past plans, all logs, and recurring template unless the owner has separately approved changes. Retain comparable exercise IDs and session IDs; use new IDs for new entries. Never copy results into next week. Validate that the revised JSON matches the application's version 1 structure before importing. Export again before replacing the current browser data, and verify the old week and new week after import.
