/**
 * Draws every logo and icon of this fork from the shapes below.
 * Usage: CHROME=/path/to/chrome-headless-shell node scripts/brandImages.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const chrome = process.env.CHROME;
if (!chrome) throw new Error('Set CHROME to a Chrome or chrome-headless-shell binary');

const SRC = resolve(import.meta.dirname, '../src/branding');
const OUT = join(SRC, 'images/');
const NAME = readFileSync(join(SRC, 'brand.ts'), 'utf8').match(/BRAND_NAME = '([^']+)'/)[1];

// A projector lens throwing a beam of light onto a screen
const mark = `
    <defs><linearGradient id="b" x1="0" x2="1"><stop stop-color="#ffb054"/><stop offset="1" stop-color="#ffb054" stop-opacity=".25"/></linearGradient></defs>
    <path d="M34 50 L86 18 V82 Z" fill="url(#b)"/>
    <rect x="84" y="14" width="7" height="72" rx="3.5" fill="#fff"/>
    <circle cx="27" cy="50" r="18" fill="#ffb054"/><circle cx="27" cy="50" r="7.5" fill="#17191f"/>`;
const icon = size => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${mark}</svg>`;
const tile = size => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><rect width="100" height="100" fill="#17191f"/><g transform="translate(17 17) scale(.66)">${mark}</g></svg>`;
const banner = color => `<div style="display:flex;align-items:center;gap:28px;height:200px;white-space:nowrap;color:${color};font:800 104px 'Helvetica Neue',Arial,sans-serif">${icon(190)}<span>${NAME}</span></div>`;

const dir = mkdtempSync(join(tmpdir(), 'brand-'));
const draw = (file, html, width, height) => {
    const page = join(dir, 'page.html');
    // The dark mark on a light banner needs a visible screen
    writeFileSync(page, `<!doctype html><meta charset="utf-8"><body style="margin:0">${html}`);
    execFileSync(chrome, [
        '--headless', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
        `--window-size=${width},${height}`, `--screenshot=${join(OUT, file)}`, `file://${page}`
    ], { stdio: 'ignore' });
};

const bannerWidth = 230 + NAME.length * 62;
draw('icon-transparent.png', icon(512), 512, 512);
draw('banner-light.png', banner('#fff'), bannerWidth, 200);
draw('banner-dark.png', banner('#111').replace('fill="#fff"', 'fill="#111"'), bannerWidth, 200);
draw('favicons/touchicon.png', tile(180), 180, 180);
for (const size of [ 72, 114, 144, 512 ]) draw(`favicons/touchicon${size}.png`, tile(size), size, size);
draw('favicons/favicon.png', icon(64), 64, 64);

// An .ico file may simply wrap a PNG
const png = readFileSync(join(OUT, 'favicons/favicon.png'));
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head.writeUInt8(64, 6);
head.writeUInt8(64, 7);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(png.length, 14);
head.writeUInt32LE(22, 18);
writeFileSync(join(OUT, 'favicons/favicon.ico'), Buffer.concat([ head, png ]));
rmSync(dir, { recursive: true });
