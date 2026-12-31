/* eslint-disable compat/compat -- this runs on a computer */
/*
 * Packs the apps for TVs into tv/out/<name>. See README.md here.
 *
 *     node tv/build.mjs lg            the folder that LG's tool packs
 *     node tv/build.mjs samsung       the web client itself goes into it, so build that first: npm run build:production
 *     node tv/build.mjs vega xbox     the first screen for the small apps around it
 *     node tv/build.mjs cast          the page for Google Cast, for any https address
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);
const DIST = process.env.WEB_DIST ?? join(ROOT, 'dist');
const OUT = process.env.TV_OUT ?? join(HERE, 'out');

/** TVs from 2020 on. */
const OLDEST = 'chrome68';
const LANGUAGES = [ 'en-us', 'cs' ];

/** An app for Samsung may only talk to itself unless it says otherwise, and the PipFlick can be at any address. */
const ALLOW_ALL = '<meta http-equiv="Content-Security-Policy" content="default-src * file: data: blob: ws: wss: \'unsafe-inline\' \'unsafe-eval\'">';

const readJson = async path => JSON.parse(await readFile(path, 'utf8'));

/** Only the words that these files say, out of the translations of the web client. */
const getTexts = async (...files) => {
    const code = (await Promise.all(files.map(file => readFile(join(ROOT, file), 'utf8')))).join('\n');
    const keys = [ ...new Set([ ...code.matchAll(/'(Cast[A-Z]\w+)'|say\('(\w+)'/g) ].map(match => match[1] ?? match[2])) ];
    const all = await Promise.all(LANGUAGES.map(language => readJson(join(ROOT, `src/strings/${language}.json`))));
    return Object.fromEntries(LANGUAGES.map((language, i) => [ language, Object.fromEntries(keys.map(key => {
        if (!all[i][key]) throw new Error(`${language} has no ${key}`);
        return [ key, all[i][key] ];
    })) ]));
};

const FONTS = [ [ 'latin-ext', 'outfit-ext' ], [ 'latin', 'outfit' ] ].map(([ from, name ]) => (
    [ join(ROOT, `node_modules/@fontsource-variable/outfit/files/outfit-${from}-wght-normal.woff2`), `${name}.woff2` ]
));
const ROBIN = [ join(ROOT, 'src/branding/images/icon-transparent.png'), 'robin.png' ];

const copyAll = (files, to) => Promise.all(files.map(([ from, name ]) => cp(from, join(to, name))));

const packStart = async (kind, to) => {
    await mkdir(to, { recursive: true });
    await build({
        entryPoints: [ join(ROOT, 'src/tvShell/start/index.ts') ],
        outfile: join(to, 'start.js'),
        bundle: true,
        minify: true,
        target: OLDEST,
        define: { __TV_KIND__: JSON.stringify(kind), __TV_TEXTS__: JSON.stringify(await getTexts('src/tvShell/start/index.ts')) }
    });
    await copyAll([
        [ join(HERE, 'start.html'), 'index.html' ],
        [ join(HERE, 'start.css'), 'start.css' ],
        [ join(ROOT, 'src/branding/images/icon-together.png'), 'robins.png' ],
        ROBIN,
        ...FONTS
    ], to);
};

const packs = {
    /** The app and its little program are two folders for ares-package. */
    async lg(to) {
        await cp(join(HERE, 'lg'), to, { recursive: true });
        await packStart('lg', join(to, 'app'));
        for (const file of [ 'appinfo.json', 'icon.png', 'largeIcon.png', 'splash.png' ]) {
            await cp(join(HERE, 'lg', file), join(to, 'app', file));
            await rm(join(to, file));
        }
    },

    async samsung(to) {
        await cp(DIST, to, { recursive: true });
        // Whoever has the app without a certificate of Samsung cannot use what is only for its partners
        await cp(join(HERE, 'samsung'), to, { recursive: true });
        const config = await readJson(join(to, 'config.json'));
        await writeFile(join(to, 'config.json'), JSON.stringify({ ...config, multiserver: true }));
        const page = await readFile(join(to, 'index.html'), 'utf8');
        const start = page.indexOf('<head>') + '<head>'.length;
        await writeFile(join(to, 'index.html'), `${page.slice(0, start)}${ALLOW_ALL}<script src="$WEBAPIS/webapis/webapis.js"></script><script src="samsung.js"></script>${page.slice(start)}`);
        // Only for a browser
        await Promise.all([ 'serviceworker.js', 'manifest.json' ].map(file => rm(join(to, file), { force: true })));
    },

    async cast(to) {
        await mkdir(to, { recursive: true });
        await build({
            entryPoints: [ join(HERE, 'cast/src/index.ts') ],
            outfile: join(to, 'cast.js'),
            bundle: true,
            minify: true,
            target: OLDEST,
            tsconfig: join(ROOT, 'tsconfig.json'),
            define: { __CAST_TEXTS__: JSON.stringify(await getTexts('tv/cast/src/screen.ts')) }
        });
        await copyAll([ 'index.html', 'cast.css' ].map(name => [ join(HERE, 'cast', name), name ]).concat([ ROBIN ], FONTS), to);
    },

    vega: to => packStart('vega', to),
    xbox: to => packStart('xbox', to)
};

const names = process.argv.slice(2);
if (!names.length || names.some(name => !packs[name])) {
    console.error(`Which one? ${Object.keys(packs).join(', ')}`);
    process.exit(1);
}
for (const name of names) {
    const to = join(OUT, name);
    await rm(to, { recursive: true, force: true });
    await packs[name](to);
    console.log(`${name} -> ${to}`);
}
/* eslint-enable compat/compat */
