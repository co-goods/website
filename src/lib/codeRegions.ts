// Find code regions the way Markdown (CommonMark) does, so text inside code is
// left alone by link processing and content scans:
//
// - A fenced block opens with a line of three or more backticks or tildes and
//   closes at the first later line made only of the same character, at least as
//   many as opened it. So a four-backtick block can show a three-backtick block
//   inside it. An unclosed fence runs to the end of the text.
// - Outside fences, an inline code span is a run of backticks closed by a run
//   of the same length on the same line.
//
// `replace` receives each code region and returns what to put in its place.
// scripts/check-content.mjs carries a copy of this function (it runs as plain
// JavaScript before the build); keep the two in step.

const OPEN = /^ {0,3}(`{3,}|~{3,})/;
const INLINE = /(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g;

export function maskCode(text: string, replace: (code: string) => string): string {
  const out: string[] = [];
  let prose: string[] = [];
  let block: string[] = [];
  let fence: { ch: string; len: number } | null = null;

  const flushProse = () => {
    if (prose.length) out.push(prose.join('\n').replace(INLINE, m => replace(m)));
    prose = [];
  };

  for (const line of text.split('\n')) {
    if (!fence) {
      const m = OPEN.exec(line);
      // A backtick fence's info string may not contain a backtick.
      if (m && !(m[1][0] === '`' && line.slice(m[0].length).includes('`'))) {
        flushProse();
        fence = { ch: m[1][0], len: m[1].length };
        block = [line];
      } else {
        prose.push(line);
      }
      continue;
    }
    block.push(line);
    const t = line.trim();
    if (t.length >= fence.len && [...t].every(c => c === fence!.ch)) {
      out.push(replace(block.join('\n')));
      fence = null;
      block = [];
    }
  }
  if (fence) out.push(replace(block.join('\n')));
  flushProse();
  return out.join('\n');
}
