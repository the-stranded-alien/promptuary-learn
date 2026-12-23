# Promptuary Learn

A free course on software engineering, from the first line of code to the design of large systems: <https://learn.promptuary.in>.

Programming, computer science, frontend, backend, databases, cloud, distributed systems, low-level design and system design. Lessons have drawings to step through, charts with sliders, code with the output it really printed, questions and sources. It runs in your browser, works offline, and uploads nothing.

## Run it

```sh
npm ci
npm start          # http://localhost:8700, builds again when content/ changes
```

| Command | What it does |
|---|---|
| `python3 tools/run.py` | runs new or changed examples and stores what they print (Python 3.14, Node 24 or newer) |
| `npm run build` | checks the content and writes the pages in `site/` |
| `npm run check` | opens every lesson in Chrome: four looks, ten widths, drawings, charts, quiz, backup, offline |
| `npm run links` | opens every outside link |

The lessons are in `content/`, the page is in `site/`. How to write a lesson is in [CLAUDE.md](CLAUDE.md). Pushing to `main` checks and publishes `site/`.
