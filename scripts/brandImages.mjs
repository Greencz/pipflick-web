/**
 * Draws every logo and icon of this fork from the drawings in `src/branding/art`.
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
const dir = mkdtempSync(join(tmpdir(), 'brand-'));

/** Draws one drawing at one size and returns the PNG. */
const draw = (art, width, height = width) => {
    const page = join(dir, 'page.html');
    const image = join(dir, 'page.png');
    const svg = readFileSync(join(SRC, 'art', `${art}.svg`), 'utf8');
    writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>body{margin:0}body>svg{display:block;width:${width}px;height:${height}px}</style><body>${svg}`);
    execFileSync(chrome, [
        '--headless', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
        `--user-data-dir=${join(dir, 'profile')}`, `--window-size=${width},${height}`, `--screenshot=${image}`, `file://${page}`
    ], { stdio: 'ignore' });
    return readFileSync(image);
};

const save = (file, png) => writeFileSync(join(OUT, file), png);

/** An .ico file may simply wrap PNGs. */
const wrapIco = images => {
    const head = Buffer.alloc(6 + images.length * 16);
    head.writeUInt16LE(1, 2);
    head.writeUInt16LE(images.length, 4);
    let position = head.length;
    images.forEach(({ size, png }, i) => {
        const entry = 6 + i * 16;
        head.writeUInt8(size, entry);
        head.writeUInt8(size, entry + 1);
        head.writeUInt16LE(1, entry + 4);
        head.writeUInt16LE(32, entry + 6);
        head.writeUInt32LE(png.length, entry + 8);
        head.writeUInt32LE(position, entry + 12);
        position += png.length;
    });
    return Buffer.concat([ head, ...images.map(({ png }) => png) ]);
};

// Alone: one robin. With others: two robins.
save('icon-transparent.png', draw('robin', 512));
save('icon-together.png', draw('robins', 512));

const [ , bannerWidth, bannerHeight ] = readFileSync(join(SRC, 'art/banner-light.svg'), 'utf8').match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
for (const banner of [ 'banner-light', 'banner-dark' ]) {
    save(`${banner}.png`, draw(banner, Math.round(200 * bannerWidth / bannerHeight), 200));
}

save('favicons/touchicon.png', draw('app-icon', 180));
for (const size of [ 72, 114, 144, 512 ]) save(`favicons/touchicon${size}.png`, draw('app-icon', size));
save('favicons/touchicon-maskable512.png', draw('app-icon-maskable', 512));

save('favicons/favicon.png', draw('tab-robin', 64));
save('favicons/favicon-together.png', draw('tab-robins', 64));
save('favicons/favicon.ico', wrapIco([ 16, 32, 48 ].map(size => ({ size, png: draw('tab-robin', size) }))));

// Android takes only the shape of it, for the line at the top of the screen
writeFileSync(join(SRC, '../assets/img/notice-badge.png'), draw('notice-badge', 96));

rmSync(dir, { recursive: true });
