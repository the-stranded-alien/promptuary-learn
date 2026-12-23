// Colours code when the page is built. One pattern for each language: comments, strings, decorators or tags, keywords, numbers.
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const words = (list) => list.trim().split(/\s+/).join('|')
const NUMBER = String.raw`\b0x[\da-f]+\b|\b\d+(?:[._]\d+)*\b`, STRING = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'`, TICKS = '`(?:\\\\.|[^`\\\\])*`', NEVER = '(?!)'
const rule = (comment, string, mark, keywords, flags = 'gm') => new RegExp(`(${comment})|(${string})|(${mark})|\\b(${words(keywords)})\\b|(${NUMBER})`, flags)
const HASH = '#.*', SPACE_HASH = String.raw`(?:^|\s)#.*`, SLASH = String.raw`\/\/.*|\/\*[\s\S]*?\*\/`, AT = String.raw`^\s*@[\w.]+`
const JS = 'as async await break case catch class const continue default delete do else export extends false finally for from function get if implements import in instanceof interface keyof let new null of private protected public readonly return satisfies set static super switch this throw true try type typeof undefined var void while yield enum never unknown'
const RULES = {
  py: rule(String.raw`"""[\s\S]*?"""|'''[\s\S]*?'''|#.*`, String.raw`[bfr]{0,2}"(?:\\.|[^"\\\n])*"|[bfr]{0,2}'(?:\\.|[^'\\\n])*'`, AT, 'and as async await break class continue def del elif else except False finally for from if import in is lambda match case None not or pass raise return True try while with yield nonlocal global'),
  js: rule(SLASH, `${STRING}|${TICKS}`, NEVER, JS),
  jsx: rule(SLASH, `${STRING}|${TICKS}`, String.raw`<\/?[A-Za-z][\w.]*(?=[\s>\/])|\/>`, JS),
  sql: rule('--.*', String.raw`'(?:''|[^'\n])*'`, NEVER, 'select from where join left right inner outer full cross on group by order having limit offset insert into values update set delete create table index unique primary key references foreign not null default check and or in is as distinct union all exists between like case when then else end with recursive over partition rows range preceding following current row begin commit rollback transaction isolation level explain analyze alter add column drop view materialized using returning for share conflict do nothing asc desc integer int bigint text varchar timestamptz numeric boolean jsonb serial constraint if concurrently lateral filter savepoint truncate grant to', 'gmi'),
  c: rule(SLASH, STRING, String.raw`^\s*#\w+.*`, 'auto break case char const continue default do double else enum extern float for goto if int long return short signed sizeof static struct switch typedef union unsigned void volatile while NULL size_t'),
  go: rule(SLASH, `${STRING}|${TICKS}`, NEVER, 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false error string int bool'),
  java: rule(SLASH, STRING, AT, 'abstract boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long new null package private protected public record return sealed permits short static super switch synchronized this throw throws true false try void volatile while var'),
  sh: rule(SPACE_HASH, STRING, NEVER, 'if then else elif fi for in do done while case esac function return exit export local set'),
  yaml: rule(SPACE_HASH, STRING, String.raw`^[\s-]*[\w./-]+(?=:)`, 'true false null'),
  json: rule(NEVER, STRING, NEVER, 'true false null'),
  css: rule(String.raw`\/\*[\s\S]*?\*\/`, STRING, String.raw`@[\w-]+|--[\w-]+`, 'var calc clamp min max minmax repeat auto grid flex inherit'),
  html: rule(String.raw`<!--[\s\S]*?-->`, STRING, String.raw`<\/?[\w!-]+|\/?>`, 'zzz'),
  dockerfile: rule('^#.*', STRING, NEVER, 'FROM RUN COPY WORKDIR CMD ENTRYPOINT ENV EXPOSE USER ARG AS HEALTHCHECK'),
  hcl: rule(HASH, STRING, NEVER, 'resource variable output module provider data terraform backend true false'),
  proto: rule(SLASH, STRING, NEVER, 'syntax package service rpc returns message repeated string int32 int64 bool stream optional enum import'),
  graphql: rule(HASH, STRING, NEVER, 'type query mutation subscription input enum interface union schema fragment on ID String Int Float Boolean'),
  nginx: rule(HASH, STRING, NEVER, 'http server location upstream listen proxy_pass proxy_set_header limit_req limit_req_zone least_conn'),
  asm: rule('[;#].*', STRING, String.raw`^\w+:`, 'mov add sub cmp jmp je jne jg jl jle jge call ret push pop imul xor lea ldr str bl cbz'),
}
RULES.ts = RULES.js; RULES.tsx = RULES.jsx
const KINDS = ['m', 's', 'd', 'k', 'n']
export function highlight(lang, source) {
  if (!RULES[lang]) return esc(source)
  let out = '', at = 0
  for (const m of source.matchAll(RULES[lang])) {
    if (!m[0]) continue
    out += esc(source.slice(at, m.index)) + `<span class="${KINDS[m.slice(1).findIndex((x) => x !== undefined)]}">${esc(m[0])}</span>`
    at = m.index + m[0].length
  }
  return out + esc(source.slice(at))
}
