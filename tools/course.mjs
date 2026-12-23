// What the tools in tools/kit/ need to know about this course.
import { highlight } from './highlight.mjs'
import { readScenes } from './scenes.mjs'
export default {
  id: 'learn', site: 'site', port: 8700,
  run: 'python3 tools/run.py', // records what the examples print
  curly: true, // straight quotes in the text become curly ones
  highlight, scenes: readScenes, scenesFile: true,
  page: { // what search engines and shared links say
    description: "A free course on software engineering, from the first line of code to designing large systems. Lessons with drawings, charts you can move, code that was really run, and quizzes.",
    share: "Promptuary Learn: a free course on software engineering",
  },
  check: { // which lessons the browser check tries
    done: 'functions', next: ['arrays', 'linked-lists'], find: 'write-ahead', drawing: 'hash-tables', offline: 'raft',
    pictures: [['welcome', 1280], ['paths', 1280], ['map', 1280], ['hash-tables', 1280], ['design-payments', 1280], ['scheduling', 1280], ['words', 1280], ['welcome', 390], ['hash-tables', 390], ['big-o', 390]],
  },
}
