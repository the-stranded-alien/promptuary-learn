# Promptuary Learn

A static course on software engineering at learn.promptuary.in. Part of the Promptuary family: the rules in `../CLAUDE.md` and `../brand/` apply. Facet: amber. Look: the hub's Brutal style (ink lines, flat fills, hard shadows), as in `../ai-frame` and `../ai`, whose engine this shares.

## How it works

`content/*.md` + `content/scenes-*.txt` → `node tools/build.mjs` → `site/` (committed and published as it is). Never edit these by hand: `site/chapters/`, `course.js`, `scenes.js`, `search.json`, `questions.json`, `words.json`, `sw.js`.

- `site/app.js` pages and menu, `shell.js` Settings, Help and search, `practice.js` quiz and cards, `diagram.js` drawings, `charts.js` + `chart-list.js` charts, `saved.js` everything in localStorage (`learn-*` keys: never rename them) and the release notes.
- `tools/run.py` runs every example marked `run` and keeps its output in `content/outputs.json`. The build stops if one is missing.
- After changing a lesson: `python3 tools/run.py && npm run build && npm run check`. For a deploy: a minor version and at most four notes in `saved.js`.

## Writing a lesson

```
%% Module | Part | colour | One line about it                 first line of NN-id.md
=== lesson-id | Name | 1 | needed-id, other-id                level 0 none, 1 Beginner, 2 Intermediate, 3 Advanced
The first paragraph is the lead.
## Heading                                                    unique within the lesson
```py run Title      py, js, ts, sql with "run" are executed. Without it, or in other languages, code is only shown
@diagram scene-name | Heading        @chart chart-name | Heading
$x^2$ and $$x^2$$                                             money: \$5
!!! The one thing to remember
?? Question                                                   then + right answer, - wrong answers, >> why
@src Title | https://…                                        every lesson has at least one
```

- 600 to 900 words, plain English, short sentences, a table where things are compared, one to four small examples whose output is the same every time (fixed seeds, no clocks).
- **Compare the text with the recorded output.** A number in the text must be the number the code prints.
- Links to lessons: `[text](#lesson-id)`. SQL that should fail has `-- fails` in it.
- Drawings: the format is at the top of `tools/scenes.mjs`. Every step lights a box, titles stay under 18 letters.
- Say what is simplified. No hype, nothing claimed without a source or a calculation. AI belongs to the AI course.
