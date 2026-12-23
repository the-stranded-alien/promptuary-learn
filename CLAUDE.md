# Promptuary Learn

A static course on software engineering at learn.promptuary.in. Part of the Promptuary family: the rules in `../CLAUDE.md` and `../brand/` apply. Facet: amber. Two looks, for every theme: **Calm** (the default, `kit/calm.css`: thin lines, no shadows, made for long reading) and **Bold** (`kit/kit.css`: ink lines, flat fills, hard shadows), chosen in Settings, Appearance. Check both after a change. Sepia works with both. How the three courses share their engine, and how to add a lesson, a path or a feature, is in the `promptuary-learn` skill (`../.claude/skills/promptuary-learn/SKILL.md`).

## How it works

`content/*.md` + `content/scenes-*.txt` → `node tools/kit/build.mjs` → `site/` (committed and published as it is). Never edit these by hand: `site/chapters/`, `course.js`, `scenes.js`, `search.json`, `questions.json`, `words.json`, `sw.js`.

- `site/kit/`, `tools/kit/` and `tests/kit/` are copies of `../learn-kit`, shared by the three courses. Never edit them here: change `../learn-kit`, then run `../scripts/sync-learn-kit.sh --write`.
- `site/config.js`: name, words, version, release notes and the `learn-*` storage names (never rename them). `site/style.css`: only what this course needs beyond `kit/kit.css`. `chart-list.js`: the charts. `tools/course.mjs`: what the tools need to know.
- `npm test` reads what earlier versions stored (`tests/saved-data.json`: never change it), `npm run lint` finds mistakes.
- `tools/run.py` runs every example marked `run` and keeps its output in `content/outputs.json`. The build stops if one is missing.
- After changing a lesson: `python3 tools/run.py && npm run build && npm run check`. For a deploy: a minor version and at most four notes in `site/config.js`, with the same version in `package.json`.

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

## Addresses

Every lesson is a real page, such as `/raft/`, written by the build from `tools/kit/page.template.html`. Never edit `<lesson>/index.html`, `index.html`, `404.html`, `sitemap.xml`, `robots.txt`, `built.js` or `sw.js` by hand: run `npm run build`. In the lessons a link is still `#id` or `#id/section`; the build and the page turn it into an address. Old links such as `/#id/section` must work for ever. A lesson that gets a new id loses its links, so don't rename one.
