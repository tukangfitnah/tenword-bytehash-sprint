// Top-10 word frequency, byte-level, standard library only.
//
// Grading mode: every /input/<id>.in is counted and answered in
// /output/<id>.out. With no case files present (sample check), the
// program reads stdin and writes stdout instead.
//
// Counting never allocates a string per token. The input stays one
// Buffer; an open-addressing hash table (Int32Array of entry ids)
// points into a packed entry arena [offset, length, count, hash]
// per distinct word, and probes compare raw bytes in the buffer.
// Only the <=10 winning words are decoded. Selection is a bounded
// top-10 insertion scan: most entries are rejected by one integer
// compare against the current 10th count, so distinct words are
// never fully sorted.
import fs from 'node:fs';

// Lexicographic compare of two words inside buf: <0, 0, >0.
function lexCmp(buf, aOff, aLen, bOff, bLen) {
  const m = aLen < bLen ? aLen : bLen;
  for (let k = 0; k < m; k++) {
    const d = buf[aOff + k] - buf[bOff + k];
    if (d !== 0) return d;
  }
  return aLen - bLen;
}

function solve(buf) {
  const n = buf.length;
  if (n === 0) return '';

  // Table sized from input length but capped; it doubles (rehashing
  // from stored hashes) only if distinct words actually demand it,
  // so a huge file with a tiny vocabulary stays cache-resident.
  let cap = 64;
  while (cap < 262144 && cap * 16 < n) cap <<= 1;
  let mask = cap - 1;
  let growAt = (cap * 7) / 10 | 0;
  let table = new Int32Array(cap); // entry id + 1, 0 = empty

  let eCap = cap < 65536 ? cap : 65536;
  let ent = new Int32Array(eCap * 4); // offset, length, count, hash
  let distinct = 0;

  let i = 0;
  while (i < n) {
    while (i < n && buf[i] <= 32) i++;
    if (i >= n) break;
    const start = i;
    let h = 2166136261 | 0;
    while (i < n && buf[i] > 32) {
      h = Math.imul(h ^ buf[i], 16777619);
      i++;
    }
    const len = i - start;
    h ^= len;

    if (distinct >= growAt) {
      const nCap = cap << 1;
      const nMask = nCap - 1;
      const nTable = new Int32Array(nCap);
      for (let id = 0; id < distinct; id++) {
        let idx = ent[id * 4 + 3] & nMask;
        while (nTable[idx] !== 0) idx = (idx + 1) & nMask;
        nTable[idx] = id + 1;
      }
      table = nTable;
      cap = nCap;
      mask = nMask;
      growAt = (cap * 7) / 10 | 0;
    }

    let idx = h & mask;
    for (;;) {
      const id1 = table[idx];
      if (id1 === 0) {
        if (distinct === eCap) {
          const bigger = new Int32Array(eCap * 8);
          bigger.set(ent);
          ent = bigger;
          eCap <<= 1;
        }
        const e = distinct * 4;
        ent[e] = start;
        ent[e + 1] = len;
        ent[e + 2] = 1;
        ent[e + 3] = h;
        table[idx] = distinct + 1;
        distinct++;
        break;
      }
      const e = (id1 - 1) * 4;
      if (ent[e + 3] === h && ent[e + 1] === len) {
        const off = ent[e];
        let k = 0;
        while (k < len && buf[off + k] === buf[start + k]) k++;
        if (k === len) {
          ent[e + 2]++;
          break;
        }
      }
      idx = (idx + 1) & mask;
    }
  }

  if (distinct === 0) return '';

  // Bounded top-10, kept sorted by count desc then word asc.
  // top holds entry ids; worst* caches the current 10th place so a
  // losing candidate costs a single integer compare.
  const top = [];
  let worstCnt = -1;
  let worstOff = 0;
  let worstLen = 0;
  for (let id = 0; id < distinct; id++) {
    const e = id * 4;
    const cnt = ent[e + 2];
    if (top.length === 10) {
      if (cnt < worstCnt) continue;
      if (cnt === worstCnt &&
          lexCmp(buf, ent[e], ent[e + 1], worstOff, worstLen) >= 0) continue;
    }
    // Insert id at its ranked position.
    let pos = top.length;
    while (pos > 0) {
      const pe = top[pos - 1] * 4;
      const pc = ent[pe + 2];
      if (pc > cnt) break;
      if (pc === cnt &&
          lexCmp(buf, ent[pe], ent[pe + 1], ent[e], ent[e + 1]) < 0) break;
      pos--;
    }
    top.splice(pos, 0, id);
    if (top.length > 10) top.length = 10;
    if (top.length === 10) {
      const we = top[9] * 4;
      worstCnt = ent[we + 2];
      worstOff = ent[we];
      worstLen = ent[we + 1];
    }
  }

  let out = '';
  for (let t = 0; t < top.length; t++) {
    const e = top[t] * 4;
    out += buf.toString('latin1', ent[e], ent[e] + ent[e + 1]) +
      ' ' + ent[e + 2] + '\n';
  }
  return out;
}

let cases = null;
try {
  const names = fs.readdirSync('/input');
  cases = names.filter((name) => name.endsWith('.in'));
} catch {
  cases = null;
}

if (cases !== null && cases.length > 0) {
  for (const name of cases) {
    const answer = solve(fs.readFileSync('/input/' + name));
    const dest = '/output/' + name.slice(0, -3) + '.out';
    try {
      fs.writeFileSync(dest, answer);
    } catch {
      fs.mkdirSync('/output', { recursive: true });
      fs.writeFileSync(dest, answer);
    }
  }
} else {
  fs.writeSync(1, solve(fs.readFileSync(0)));
}
process.exit(0);
