// Adapted from the project's original-peek/align.js. No runtime dependency.
// Pairs translated paragraphs with original paragraphs. Pure functions, no DOM.
// A paragraph is { text, kind }, kind being 'p', 'h', 'li' or 'quote'.

// [translated count, original count, penalty]
const MOVES = [
    [1, 1, 0],
    [1, 2, 0.4], [2, 1, 0.4],
    [1, 3, 0.8], [3, 1, 0.8],
    [2, 2, 1.0],
    [0, 1, 1.6], [1, 0, 1.6],
];
const SHARPNESS = 3;        // how strongly cost differences count towards confidence
const MIN_CONFIDENCE = 0.6; // below this the whole original is shown instead
const SMOOTHING = 12;       // keeps very short paragraphs from dominating
const BAND = 12;            // search either side of the expected position in long messages
const MAX_CELLS = 16000;    // bound work and storage on the UI thread
const QUOTE = /["“”«»「」『』＂]/;

const logAdd = (a, b) => {
    const hi = Math.max(a, b);
    return hi === -Infinity ? hi : hi + Math.log1p(Math.exp(Math.min(a, b) - hi));
};

// Prefix sums let every move score a group without slicing or rescanning text.
function summarize(list) {
    const lengths = new Float64Array(list.length + 1);
    const quotes = new Uint32Array(list.length + 1);
    for (let i = 0; i < list.length; i++) {
        lengths[i + 1] = lengths[i] + list[i].text.length;
        quotes[i + 1] = quotes[i] + Number(QUOTE.test(list[i].text));
    }
    return { list, lengths, quotes };
}

function groupCost(t, o, ratio, pi, i, pj, j) {
    const lengthGap = Math.abs(Math.log(
        (t.lengths[i] - t.lengths[pi] + SMOOTHING) / ((o.lengths[j] - o.lengths[pj]) * ratio + SMOOTHING)));
    const quoteGap = (t.quotes[i] !== t.quotes[pi]) !== (o.quotes[j] !== o.quotes[pj]);
    const kindGap = t.list[pi].kind !== o.list[pj].kind;
    return lengthGap + (quoteGap ? 0.5 : 0) + (kindGap ? 0.7 : 0);
}

/**
 * @returns {(number[]|null)[]} For each translated paragraph, the indexes of its original
 * paragraphs, or null when the match is uncertain.
 */
export function alignParagraphs(translated, original) {
    const n = translated.length;
    const m = original.length;
    if (!n || !m) return translated.map(() => null);
    if (n === 1) return [original.map((_, j) => j)];

    const result = new Array(n).fill(null);
    const full = (n + 1) * (m + 1) <= 4096;
    const width = full ? m + 1 : Math.min(m + 1, 2 * BAND + 1);
    const cells = (n + 1) * width;
    const overBudget = cells > MAX_CELLS || (!full && Math.max(n, m) > 3 * Math.min(n, m));
    if (overBudget && n !== m) return result;
    const t = summarize(translated);
    const o = summarize(original);
    const ratio = t.lengths[n] / Math.max(1, o.lengths[m]);

    // Usual case: the translator kept the paragraph structure.
    if (n === m) {
        let sum = 0;
        let max = 0;
        for (let i = 0; i < n; i++) {
            const cost = groupCost(t, o, ratio, i, i + 1, i, i + 1);
            sum += cost;
            max = Math.max(max, cost);
        }
        if (sum / n < 0.6 && max < 1.3) return translated.map((_, i) => [i]);
    }
    if (overBudget) return result;

    // Each row stores only its band. Keep the first and last cells in range.
    const start = new Int32Array(n + 1);
    for (let i = 0; i <= n; i++) {
        start[i] = Math.max(0, Math.min(m + 1 - width, Math.round(i * m / n) - BAND));
    }
    const best = new Float64Array(cells).fill(Infinity);
    const forward = new Float64Array(cells).fill(-Infinity);
    const backward = new Float64Array(cells).fill(-Infinity);
    const step = new Int8Array(cells).fill(-1);
    const costs = new Float64Array(cells * MOVES.length);
    const prev = new Int32Array(costs.length).fill(-1);
    best[0] = forward[0] = backward[cells - 1] = 0;

    for (let i = 0; i <= n; i++) {
        for (let col = 0; col < width; col++) {
            const j = start[i] + col;
            const cell = i * width + col;
            for (let k = 0; k < MOVES.length; k++) {
                const move = MOVES[k];
                const pi = i - move[0];
                const pj = j - move[1];
                if (pi < 0 || pj < start[pi] || pj >= start[pi] + width) continue;
                const from = pi * width + pj - start[pi];
                const cost = move[2] + (move[0] && move[1] ? groupCost(t, o, ratio, pi, i, pj, j) : 0);
                const edge = cell * MOVES.length + k;
                prev[edge] = from;
                costs[edge] = cost;
                forward[cell] = logAdd(forward[cell], forward[from] - SHARPNESS * cost);
                if (best[from] + cost < best[cell]) {
                    best[cell] = best[from] + cost;
                    step[cell] = k;
                }
            }
        }
    }
    for (let edge = prev.length - 1; edge >= 0; edge--) {
        const from = prev[edge];
        if (from < 0) continue;
        const cell = Math.floor(edge / MOVES.length);
        backward[from] = logAdd(backward[from], backward[cell] - SHARPNESS * costs[edge]);
    }

    let cell = cells - 1;
    let i = n;
    let j = m;
    while (step[cell] >= 0) {
        const [di, dj] = MOVES[step[cell]];
        const edge = cell * MOVES.length + step[cell];
        const from = prev[edge];
        const confidence = Math.exp(forward[from] - SHARPNESS * costs[edge] + backward[cell] - forward[cells - 1]);
        if (di && dj && confidence >= MIN_CONFIDENCE) {
            const indexes = Array.from({ length: dj }, (_, k) => j - dj + k);
            result.fill(indexes, i - di, i);
        }
        cell = from;
        i -= di;
        j -= dj;
    }
    return result;
}
