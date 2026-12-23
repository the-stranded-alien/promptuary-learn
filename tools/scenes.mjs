// Reads content/scenes*.txt, the drawings you can step through, and turns them into the SCENES that site/diagram.js draws.
//   @name                                         one drawing
//   key col row Title | small text | kind         a box. kind: v m c a t (colours), you, q (a question), store
//   ~ a>b a-b a~b:label                           lines without a step of their own (the others are drawn by themselves)
//   # Title                                       a panel that collects lines
//   - a>b "says" @x,y x=ok +{line;line} ={line} :: What happens.
//       a>b moves a label · @ lights boxes · x=ok bad wait off (or - to clear) marks a box · + adds to the panel, = starts it again · fresh clears all marks
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const PX = 184, PY = 126, BX = 138, BY = 74
/** Does the straight line between two boxes run through a third one? */
function blocked(a, b, others) {
  const p = [a[0] * PX, a[1] * PY], q = [b[0] * PX, b[1] * PY]
  return others.some(([c, r]) => { for (let t = 0.02; t < 1; t += 0.02) if (Math.abs(p[0] + (q[0] - p[0]) * t - c * PX) < BX / 2 - 4 && Math.abs(p[1] + (q[1] - p[1]) * t - r * PY) < BY / 2 - 4) return true; return false })
}

export function readScenes(folder, bad) {
  const scenes = {}
  for (const file of readdirSync(folder).filter((f) => /^scenes.*\.txt$/.test(f)).sort()) for (const block of readFileSync(join(folder, file), 'utf8').split(/^@/m).slice(1)) {
    const [name, ...rows] = block.trim().split('\n').map((l) => l.trim()).filter(Boolean), say = (text) => bad(`scene ${name}`, text)
    const scene = { boxes: {}, lines: [], steps: [] }, extra = []
    if (scenes[name]) say('is there twice')
    for (const row of rows) {
      let m
      if ((m = row.match(/^# (.*)$/))) scene.panel = m[1]
      else if ((m = row.match(/^~ (.*)$/))) extra.push(...m[1].split(/\s+(?=\w+[>~-])/))
      else if ((m = row.match(/^- (.*?) ?:: (.*)$/))) {
        const step = { text: m[2] }
        for (const [token] of m[1].matchAll(/"[^"]*"|[+=]\{[^}]*\}|\S+/g)) {
          let t
          if (token[0] === '"') step.say = token.slice(1, -1)
          else if ((t = token.match(/^([+=])\{(.*)\}$/))) step[t[1] === '+' ? 'add' : 'set'] = t[2].split(';').map((s) => s.trim())
          else if (token[0] === '@') step.on = token.slice(1).split(',')
          else if (token === 'fresh') step.fresh = true
          else if ((t = token.match(/^(\w+)>(\w+)$/))) step.go = token
          else if ((t = token.match(/^([\w,]+)=(ok|bad|wait|off|-)$/))) for (const k of t[1].split(',')) (step.mark ||= {})[k] = t[2] === '-' ? '' : t[2]
          else say(`cannot read ${token}`)
        }
        scene.steps.push(step)
      } else if ((m = row.match(/^(\w+) (\d) (\d) (.*)$/))) { const [title, small = '', kind = ''] = m[4].split('|').map((s) => s.trim()); scene.boxes[m[1]] = [+m[2], +m[3], title, small, ...(kind ? [kind] : [])] }
      else say(`cannot read “${row}”`)
    }
    const { boxes, steps } = scene, places = Object.values(boxes).map(([x, y]) => `${x},${y}`)
    if (new Set(places).size !== places.length) say('two boxes in the same place')
    for (const [k, b] of Object.entries(boxes)) if (b[2].length > 18 || b[3].length > 30) say(`${k}: the text is too long for the box`)
    const given = new Set(extra.map((l) => l.replace(/:.*/, '')))
    const ways = new Set(steps.map((s) => s.go).filter(Boolean)), done = new Set()
    for (const way of ways) {
      const [a, b] = way.split('>')
      if (!boxes[a] || !boxes[b]) { say(`${way}: no such box`); continue }
      if ([`${a}>${b}`, `${a}~${b}`, `${a}-${b}`, `${b}-${a}`].some((l) => given.has(l)) || done.has(way)) continue
      const back = ways.has(`${b}>${a}`), others = Object.entries(boxes).filter(([k]) => k !== a && k !== b).map(([, v]) => v)
      if (blocked(boxes[a], boxes[b], others)) scene.lines.push(`${a}~${b}`)
      else { scene.lines.push(back ? `${a}-${b}` : way); if (back) done.add(`${b}>${a}`) }
    }
    scene.lines.push(...extra)
    for (const l of extra) { const m = l.match(/^(\w+)[>~-](\w+)/); if (!m || !boxes[m[1]] || !boxes[m[2]]) say(`line ${l}`) }
    if (steps.length < 2) say('needs steps')
    if (new Set(steps.map((s) => s.text)).size !== steps.length) say('two steps say the same')
    for (const s of steps) {
      if (!s.go && !s.on) say(`lights no box: ${s.text}`)
      for (const k of [...(s.on || []), ...Object.keys(s.mark || {})]) if (!boxes[k]) say(`no box ${k}`)
      if ((s.add || s.set) && !scene.panel) say('writes into a panel it does not have')
    }
    if (scene.panel && !steps.some((s) => s.add || s.set)) say('has an empty panel')
    scenes[name] = scene
  }
  return scenes
}
