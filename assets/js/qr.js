// qr.js
//
// A small QR code encoder (byte mode, versions 1–10, which fits links up to ~200 characters).
// Used for the RSVP code on response cards. No outside library, so nothing to load.
//
//   qrMatrix("https://simchatations.com/rsvp/oratz")  -> boolean[][] (true = dark), or null if too long
//   qrPath(matrix, x, y, size)                         -> SVG path "d" drawing the dark squares
//
// Error correction "M" by default: the code still scans with ~15% of it scratched or covered.

const EC = { L: 0, M: 1, Q: 2, H: 3 };
const FORMAT_BITS = [1, 0, 3, 2];   // L, M, Q, H as written in the format info

// Per version 1–10 (index 0 unused): error-correction codewords per block, and number of blocks.
const ECC_PER_BLOCK = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28]
];
const NUM_BLOCKS = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8]
];
const MAX_VERSION = 10;

// Modules available for data and error correction in a version.
function rawModules(ver) {
    let n = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
        const align = Math.floor(ver / 7) + 2;
        n -= (25 * align - 10) * align - 55;
        if (ver >= 7) n -= 36;
    }
    return n;
}

const dataCodewords = (ver, ec) =>
    Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[ec][ver] * NUM_BLOCKS[ec][ver];

// ---------------------------------------------------------------------------
// Reed–Solomon over GF(256), polynomial 0x11D
// ---------------------------------------------------------------------------

function gfMul(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
        z = (z << 1) ^ ((z >>> 7) * 0x11d);
        z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xff;
}

function rsDivisor(degree) {
    const result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
        for (let j = 0; j < degree; j++) {
            result[j] = gfMul(result[j], root);
            if (j + 1 < degree) result[j] ^= result[j + 1];
        }
        root = gfMul(root, 0x02);
    }
    return result;
}

function rsRemainder(data, divisor) {
    const result = new Array(divisor.length).fill(0);
    for (const b of data) {
        const factor = b ^ result.shift();
        result.push(0);
        divisor.forEach((coef, i) => { result[i] ^= gfMul(coef, factor); });
    }
    return result;
}

// ---------------------------------------------------------------------------
// Encoding
// ---------------------------------------------------------------------------

function utf8(text) {
    return [...new TextEncoder().encode(String(text))];
}

// The data codewords (with padding) for the bytes, in the smallest version that fits.
function encodeData(bytes, ec) {
    for (let ver = 1; ver <= MAX_VERSION; ver++) {
        const countBits = ver <= 9 ? 8 : 16;
        const capacityBits = dataCodewords(ver, ec) * 8;
        const needed = 4 + countBits + bytes.length * 8;
        if (needed > capacityBits) continue;

        const bits = [];
        const put = (value, len) => { for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
        put(0b0100, 4);                    // byte mode
        put(bytes.length, countBits);
        bytes.forEach((b) => put(b, 8));
        put(0, Math.min(4, capacityBits - bits.length));   // terminator
        put(0, (8 - (bits.length % 8)) % 8);                // to a whole byte
        for (let pad = 0xec; bits.length < capacityBits; pad ^= 0xec ^ 0x11) put(pad, 8);

        const words = [];
        for (let i = 0; i < bits.length; i += 8) {
            words.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
        }
        return { ver, words };
    }
    return null;
}

// Splits into blocks, adds error correction and interleaves.
function addEcc(words, ver, ec) {
    const numBlocks = NUM_BLOCKS[ec][ver];
    const eccLen = ECC_PER_BLOCK[ec][ver];
    const rawWords = Math.floor(rawModules(ver) / 8);
    const numShort = numBlocks - (rawWords % numBlocks);
    const shortLen = Math.floor(rawWords / numBlocks);
    const divisor = rsDivisor(eccLen);

    const blocks = [];
    for (let i = 0, k = 0; i < numBlocks; i++) {
        const len = shortLen - eccLen + (i < numShort ? 0 : 1);
        const dat = words.slice(k, k + len);
        k += len;
        const ecc = rsRemainder(dat, divisor);
        if (i < numShort) dat.push(0);
        blocks.push(dat.concat(ecc));
    }

    const out = [];
    for (let i = 0; i < blocks[0].length; i++) {
        blocks.forEach((block, j) => {
            if (i !== shortLen - eccLen || j >= numShort) out.push(block[i]);
        });
    }
    return out;
}

// ---------------------------------------------------------------------------
// Drawing the matrix
// ---------------------------------------------------------------------------

function alignmentPositions(ver) {
    if (ver === 1) return [];
    const num = Math.floor(ver / 7) + 2;
    const size = ver * 4 + 17;
    const step = Math.ceil((ver * 4 + 4) / (num * 2 - 2)) * 2;
    const result = [6];
    for (let pos = size - 7; result.length < num; pos -= step) result.splice(1, 0, pos);
    return result;
}

function buildMatrix(ver, ec, codewords, mask) {
    const size = ver * 4 + 17;
    const mod = Array.from({ length: size }, () => new Array(size).fill(false));
    const fn = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, dark) => { mod[y][x] = dark; fn[y][x] = true; };
    const bit = (v, i) => ((v >>> i) & 1) !== 0;

    // Timing patterns
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }

    // Finder patterns with their separators
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(([cx, cy]) => {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
            const x = cx + dx, y = cy + dy;
            if (x < 0 || y < 0 || x >= size || y >= size) continue;
            const d = Math.max(Math.abs(dx), Math.abs(dy));
            set(x, y, d !== 2 && d !== 4);
        }
    });

    // Alignment patterns
    const align = alignmentPositions(ver);
    const n = align.length;
    align.forEach((ay, i) => align.forEach((ax, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
    }));

    // Format information (also reserves those modules before the data goes in)
    const formatData = (FORMAT_BITS[ec] << 3) | mask;
    let rem = formatData;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const format = ((formatData << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) set(8, i, bit(format, i));
    set(8, 7, bit(format, 6));
    set(8, 8, bit(format, 7));
    set(7, 8, bit(format, 8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(format, i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(format, i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(format, i));
    set(8, size - 8, true);   // always dark

    // Version information (version 7 and up)
    if (ver >= 7) {
        let r = ver;
        for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
        const v = (ver << 12) | r;
        for (let i = 0; i < 18; i++) {
            const a = size - 11 + (i % 3), b = Math.floor(i / 3);
            set(a, b, bit(v, i));
            set(b, a, bit(v, i));
        }
    }

    // Data, in the zig-zag order
    let i = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vert = 0; vert < size; vert++) {
            for (let j = 0; j < 2; j++) {
                const x = right - j;
                const upward = ((right + 1) & 2) === 0;
                const y = upward ? size - 1 - vert : vert;
                if (!fn[y][x] && i < codewords.length * 8) {
                    mod[y][x] = bit(codewords[i >>> 3], 7 - (i & 7));
                    i++;
                }
            }
        }
    }

    // Mask
    const masks = [
        (x, y) => (x + y) % 2 === 0,
        (x, y) => y % 2 === 0,
        (x) => x % 3 === 0,
        (x, y) => (x + y) % 3 === 0,
        (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
        (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
        (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
        (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
    ];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        if (!fn[y][x] && masks[mask](x, y)) mod[y][x] = !mod[y][x];
    }
    return mod;
}

// Lower is easier to scan (the standard's runs, blocks and balance rules; good enough to pick a mask).
function penalty(mod) {
    const size = mod.length;
    let score = 0;
    const runs = (get) => {
        for (let a = 0; a < size; a++) {
            let run = 1;
            for (let b = 1; b <= size; b++) {
                if (b < size && get(a, b) === get(a, b - 1)) run++;
                else { if (run >= 5) score += run - 2; run = 1; }
            }
        }
    };
    runs((y, x) => mod[y][x]);
    runs((x, y) => mod[y][x]);
    let dark = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        if (mod[y][x]) dark++;
        if (x < size - 1 && y < size - 1) {
            const c = mod[y][x];
            if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) score += 3;
        }
    }
    score += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
    return score;
}

// boolean[][] (true = dark), or null if the text doesn't fit in version 10.
export function qrMatrix(text, level = "M") {
    const ec = EC[level] ?? EC.M;
    const data = encodeData(utf8(text), ec);
    if (!data) return null;
    const codewords = addEcc(data.words, data.ver, ec);
    let best = null, bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
        const m = buildMatrix(data.ver, ec, codewords, mask);
        const s = penalty(m);
        if (s < bestScore) { best = m; bestScore = s; }
    }
    return best;
}

// SVG path data for the dark modules, scaled into a size × size square at (x, y).
// quiet = blank modules kept around the code (4 is the standard; 2 is usually fine on a card).
export function qrPath(matrix, x = 0, y = 0, size = 100, quiet = 2) {
    const n = matrix.length + quiet * 2;
    const m = size / n;
    const r = (v) => Math.round(v * 1000) / 1000;
    let d = "";
    matrix.forEach((row, j) => {
        let i = 0;
        while (i < row.length) {
            if (!row[i]) { i++; continue; }
            let k = i;
            while (k < row.length && row[k]) k++;   // one rectangle per run of dark modules
            d += `M${r(x + (i + quiet) * m)} ${r(y + (j + quiet) * m)}h${r((k - i) * m)}v${r(m)}h${r(-(k - i) * m)}z`;
            i = k;
        }
    });
    return d;
}
