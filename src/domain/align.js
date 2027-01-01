// Adapted from original-peek 1.2.1. Input is sanitized by parallel.js.
// Pairs lines of a translation with lines of its original. Works on the stored texts, not on the
// rendered page, so display regexes cannot disturb it. Pure functions, no DOM.

// [translated count, original count, penalty]
const MOVES = [
    [1, 1, 0],
    [1, 2, 0.4], [2, 1, 0.4],
    [1, 3, 0.8], [3, 1, 0.8],
    [2, 2, 1.0],
    [0, 1, 1.6], [1, 0, 1.6],
];
const SMOOTHING = 12; // keeps very short lines from dominating
const BAND = 15;      // how far from the diagonal pairs are looked for
const MIN_LIKENESS = 0.6; // below this a rendered text is not taken for a stored line
const QUOTE = /["“”«»「」『』＂]/;

/** Letters and digits only: the same for a stored line and its rendered form. */
export const keyOf = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

const total = (list) => list.reduce((sum, l) => sum + l.text.length, 0);

function groupCost(translated, original, ratio) {
    const lengthGap = Math.abs(Math.log(
        (total(translated) + SMOOTHING) / (total(original) * ratio + SMOOTHING)));
    const quoteGap = translated.some(l => QUOTE.test(l.text)) !== original.some(l => QUOTE.test(l.text));
    return lengthGap + (quoteGap ? 0.5 : 0);
}

/** For each translated item, the indexes of its original items ([] when it has none). */
function alignList(translated, original) {
    const n = translated.length;
    const m = original.length;
    if (!n || !m) return translated.map(() => []);
    if (n === 1) return [original.map((_, j) => j)];
    const ratio = total(translated) / Math.max(1, total(original));

    // Usual case: the translator kept the structure.
    if (n === m) {
        const mean = translated.reduce((sum, l, i) => sum + groupCost([l], [original[i]], ratio), 0) / n;
        if (mean < 0.8) return translated.map((_, i) => [i]);
    }

    if ((n + 1) * (m + 1) > 16000) return null;
    const band = BAND + Math.abs(n - m);
    const best = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity));
    const step = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
    best[0][0] = 0;
    for (let i = 0; i <= n; i++) {
        const middle = Math.round(i * m / n);
        for (let j = Math.max(0, middle - band); j <= Math.min(m, middle + band); j++) {
            for (const [di, dj, penalty] of MOVES) {
                const pi = i - di;
                const pj = j - dj;
                if (pi < 0 || pj < 0 || best[pi][pj] === Infinity) continue;
                const cost = best[pi][pj] + penalty + (di && dj
                    ? groupCost(translated.slice(pi, i), original.slice(pj, j), ratio) : 0);
                if (cost < best[i][j]) {
                    best[i][j] = cost;
                    step[i][j] = [pi, pj];
                }
            }
        }
    }
    const result = translated.map(() => []);
    for (let i = n, j = m; step[i][j];) {
        const [pi, pj] = step[i][j];
        for (let t = pi; t < i; t++) for (let o = pj; o < j; o++) result[t].push(o);
        [i, j] = [pi, pj];
    }
    return result;
}

/**
 * Lines left untranslated (status data, choices) are the same on both sides. They are paired with
 * each other first, so the story around them cannot take them.
 */
function splitAtSameLines(mine, theirs) {
    const once = (list) => {
        const places = new Map();
        list.forEach(({ key }, i) => places.set(key, places.has(key) ? -1 : i));
        return places;
    };
    const [here, there] = [once(mine), once(theirs)];
    const blocks = [];
    let i = 0;
    let j = 0;
    mine.forEach(({ key }, at) => {
        const other = there.get(key) ?? -1;
        if (here.get(key) < 0 || other < j) return;
        blocks.push([mine.slice(i, at), theirs.slice(j, other)], [[mine[at]], [theirs[other]]]);
        [i, j] = [at + 1, other + 1];
    });
    blocks.push([mine.slice(i), theirs.slice(j)]);
    return blocks;
}

function groups(lines) {
    const parts = [];
    for (const line of lines) {
        if (!parts.length || parts.at(-1)[0].group !== line.group) parts.push([]);
        parts.at(-1).push(line);
    }
    return parts;
}

export function pairLine(translated, lines, line) {
    const left = groups(translated), right = groups(lines);
    if (!lines.length) return [];

    // Equal paragraph counts: pair paragraphs first, so a slip stays inside one paragraph.
    const joined = (parts) => parts.map(part => ({ text: part.map(l => l.text).join(' ') }));
    const [a, b] = [joined(left), joined(right)];
    const straight = left.length === right.length
        && alignList(a, b)?.every((list, i) => list.length === 1 && list[0] === i);
    const blocks = straight ? left.map((part, i) => [part, right[i]]) : splitAtSameLines(left.flat(), lines);

    const [mine, theirs] = blocks.find(([part]) => part.includes(line));
    const map = alignList(mine, theirs);
    if (!map) return null;
    const ids = map[mine.indexOf(line)];
    if (!ids.length) {
        const pos = (translated.indexOf(line) + 0.5) / translated.length;
        return { lines: [lines[Math.floor(pos * lines.length)]], guess: true };
    }
    if (ids.length === lines.length && lines.length > 1) return null;
    return { lines: ids.map(i => theirs[i]), guess: ids.length > 1 ||
        map.some(other => other !== ids && other.some(i => ids.includes(i))) };
}

/** Share of letter pairs two keys have in common, 0 to 1. */
function likeness(a, b) {
    if (Math.min(a.length, b.length) < 2) return 0;
    const pairs = new Map();
    for (let i = 1; i < a.length; i++) {
        const pair = a.slice(i - 1, i + 1);
        pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
    }
    let common = 0;
    for (let i = 1; i < b.length; i++) {
        const pair = b.slice(i - 1, i + 1);
        const left = pairs.get(pair) ?? 0;
        if (!left) continue;
        common++;
        pairs.set(pair, left - 1);
    }
    return 2 * common / (a.length + b.length - 2);
}

// Reject ties, including repeated identical dialogue.
export function selectedLine(lines, selected) {
    const key = keyOf(selected);
    if (!key) return null;
    const same = lines.filter(line => line.key === key);
    if (same.length) return same.length === 1 ? { line: same[0], guess: false } : null;
    let best = MIN_LIKENESS, found = null;
    for (const line of lines) {
        if (Math.max(key.length, line.key.length) > 3 * Math.min(key.length, line.key.length)) continue;
        const score = likeness(key, line.key);
        if (score > best) {
            best = score;
            found = line;
        } else if (score === best) found = null;
    }
    return found && { line: found, guess: true };
}
