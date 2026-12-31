/*
 * The first screen of the app on a TV: which PipFlick to open. It asks once, and from then on the same one opens by itself.
 * Without a framework, because it lies in the app and has to be there at once.
 */

import { MESSAGE_START } from '../page';
import { getShortAddress } from './addresses';
import { canFind, exit, findNearby, isOnePage, KIND, showApp } from './platform';
import { findAt, forget, forgetLast, getKnown, getLast, probe, remember, type Server } from './servers';

declare const __TV_TEXTS__: Record<string, Record<string, string>>;

/** How often to look whether a server is back. */
const LOOK_AGAIN = 5000;
/** A page that says nothing for so long does not know that it is in an app, or does not want to be shown inside another page. */
const SILENT_AFTER = 25000;
/** Back on the remote control: LG, Samsung, Escape of a keyboard, the Fire TVs, B on an Xbox. */
const BACK_KEYS = [ 461, 10009, 27, 8, 196 ];
const DIRECTIONS: Record<number, number> = { 37: -1, 38: -1, 39: 1, 40: 1 };
/** An Xbox can say A, the cross and the stick in its own way, see src/scripts/keyboardNavigation.js */
const GAMEPAD_A = 195;
const GAMEPAD_KEYS: Record<number, number> = { 203: 38, 204: 40, 205: 37, 206: 39, 211: 38, 212: 40, 214: 37, 213: 39 };

const texts = __TV_TEXTS__[/^cs\b/i.test(navigator.language) ? 'cs' : 'en-us'];
const say = (key: string, value = '') => texts[key].replace('{0}', value);

const root = document.getElementById('start')!;
let onBack = exit;
let timer: ReturnType<typeof setInterval> | undefined;
let page: HTMLIFrameElement | undefined;
let silence: ReturnType<typeof setTimeout> | undefined;

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') => {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
};

const makeChoice = (title: string, help: string, onClick: () => unknown) => {
    const button = make('button', 'choice');
    button.append(make('b', '', title));
    if (help) button.append(make('span', '', help));
    button.addEventListener('click', onClick);
    return button;
};

/** Words on the left, what can be done on the right. */
const show = (title: string, help: string, isAlone: boolean, choices: HTMLElement[]) => {
    clearInterval(timer);
    const words = make('div', 'words');
    words.append(make('div', isAlone ? 'robin' : 'robins'), make('h1', '', title), make('p', '', help));
    const list = make('div', 'list');
    list.append(...choices);
    root.textContent = '';
    root.append(words, list);
    root.hidden = false;
    list.querySelector<HTMLElement>('button, input')?.focus();
    showApp();
    return list;
};

const closePage = () => {
    clearTimeout(silence);
    page?.remove();
    page = undefined;
};

const open = (server: Server) => {
    remember(server);
    clearInterval(timer);
    closePage();
    const address = `${server.Address}/web/index.html?tvapp=${KIND}`;
    if (isOnePage) {
        root.hidden = true;
        window.location.replace(address);
        return;
    }
    page = make('iframe');
    page.allow = 'autoplay; fullscreen; encrypted-media';
    page.src = address;
    page.addEventListener('load', () => page?.contentWindow?.focus());
    document.body.append(page);
    root.hidden = true;
    silence = setTimeout(() => window.location.assign(address), SILENT_AFTER);
};

const showGone = (server: Server) => {
    onBack = exit;
    const look = () => probe(server.Address).then(answer => {
        if (answer && !root.hidden && onBack === exit) open(server);
    });
    show(say('TvStartGone'), say('TvStartGoneHelp', getShortAddress(server.Address)), true, [
        makeChoice(say('TryAgain'), getShortAddress(server.Address), look),
        makeChoice(say('TvStartOther'), '', showServers)
    ]);
    timer = setInterval(look, LOOK_AGAIN);
};

const openOrWait = (server: Server) => probe(server.Address).then(answer => (answer ? open({ ...answer, Address: server.Address }) : showGone(server)));

const showField = () => {
    onBack = showServers;
    const field = make('input');
    field.type = 'url';
    field.placeholder = say('TvServersExample');
    field.setAttribute('aria-label', say('TvStartField'));
    const problem = make('p', 'problem');
    problem.setAttribute('role', 'alert');
    let isBusy = false;
    const onGo = async () => {
        if (isBusy || !field.value.trim()) return;
        isBusy = true;
        problem.textContent = '';
        field.blur();
        const server = await findAt(field.value);
        isBusy = false;
        if (!field.isConnected) return;
        if (server) {
            open(server);
            return;
        }
        problem.textContent = say('TvStartWrong');
        // The keyboard of Vega would come with the field and cover what stands there
        (KIND === 'vega' ? go : field).focus();
    };
    const go = makeChoice(say('WatchTogetherContinue'), '', onGo);
    field.addEventListener('keydown', e => {
        if (e.keyCode === 13) void onGo();
    });
    const list = show(say('TvServersTitle'), say('TvServersHelp'), false, [
        make('h2', '', say('TvStartField')), field, problem, go, makeChoice(say('ButtonBack'), '', () => onBack())
    ]);
    list.querySelector('input')?.focus();
};

function showServers() {
    onBack = exit;
    forgetLast();
    const known = getKnown();
    const nearby = make('div');
    const status = make('p', '', say('TvStartFinding'));
    const type = makeChoice(say('TvServersAddress'), say('TvServersExample'), showField);
    const rows = known.map(server => {
        const row = make('div', 'row');
        const remove = make('button', 'forget', say('TvServersForget'));
        remove.addEventListener('click', () => {
            forget(server);
            showServers();
        });
        row.append(makeChoice(server.Name, getShortAddress(server.Address), () => openOrWait(server)), remove);
        return row;
    });
    nearby.append(make('h2', '', say('TvServersFound')), status);
    show(say('TvServersTitle'), say('TvServersHelp'), false, [
        ...(rows.length ? [ make('h2', '', say('TvServersKnown')), ...rows ] : []),
        ...(canFind ? [ nearby ] : []),
        ...(canFind || rows.length ? [ make('h2', '', say('TvServersElsewhere')) ] : []),
        type
    ]);
    if (!canFind) return;

    const seen = new Set(known.map(({ Id }) => Id));
    findNearby(({ Id, Addresses }) => {
        if (seen.has(Id)) return;
        seen.add(Id);
        // The first that can be reached from here, in the order they are given
        void Addresses.reduce<Promise<Server | undefined>>(async (before, address) => await before ?? probe(address), Promise.resolve(undefined)).then(server => {
            if (!server || !nearby.isConnected) return;
            const choice = makeChoice(server.Name, getShortAddress(server.Address), () => open(server));
            status.remove();
            nearby.append(choice);
            // Nobody has moved yet, and this is what most people want
            if (document.activeElement === type) choice.focus();
        });
    }).then(() => {
        if (status.isConnected) status.textContent = say('TvStartNothing');
    }).catch(() => {
        status.textContent = say('TvStartNothing');
    });
}

/** The next one in this direction. Everything stands in one column, only the button to forget is beside. */
const move = (keyCode: number) => {
    const all = Array.from(root.querySelectorAll<HTMLElement>('button, input'));
    const isSideways = keyCode === 37 || keyCode === 39;
    const active = document.activeElement as HTMLElement;
    const row = active.closest('.row');
    const others = all.filter(i => (isSideways ? !!row && row.contains(i) : i === active || !i.classList.contains('forget')));
    const from = others.indexOf(active);
    others[from < 0 ? 0 : from + DIRECTIONS[keyCode]]?.focus();
};

document.addEventListener('keydown', e => {
    const isField = e.target instanceof HTMLInputElement;
    const keyCode = GAMEPAD_KEYS[e.keyCode] ?? e.keyCode;
    // In a field it brings the keyboard of the Xbox
    if (keyCode === GAMEPAD_A && !isField) {
        e.preventDefault();
        (document.activeElement as HTMLElement).click();
    } else if (BACK_KEYS.includes(e.keyCode) && !(isField && e.keyCode === 8)) {
        e.preventDefault();
        onBack();
    } else if (DIRECTIONS[keyCode] && !(isField && (keyCode === 37 || keyCode === 39))) {
        e.preventDefault();
        move(keyCode);
    }
});

window.addEventListener('message', ({ data, source }) => {
    if (!page || source !== page.contentWindow || typeof data !== 'string' || !data.startsWith(MESSAGE_START)) return;
    clearTimeout(silence);
    const wish = data.slice(MESSAGE_START.length);
    if (wish === 'exit') {
        exit();
    } else if (wish === 'servers') {
        closePage();
        showServers();
    }
});

// The TV gives the keys back to this page after its own menus
window.addEventListener('focus', () => page?.contentWindow?.focus());

// The apps for Xbox and Vega come back to this page with a word behind the #: somebody wants to choose, or the page did not open
const last = getLast();
if (last && window.location.hash === '#gone') showGone(last);
else if (last && window.location.hash !== '#servers') void openOrWait(last);
else showServers();
