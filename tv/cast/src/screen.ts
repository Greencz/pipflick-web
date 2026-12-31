/** What is on the TV. Everything stands in index.html already, this only fills it and shows it. */
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import { formatTime, getBackdrop, getPicture, getTitles } from './stream';
import { say } from './texts';

type View = 'ready' | 'about' | 'loading' | 'film' | 'end' | 'failed';

const CONTROLS_STAY = 5000;
const BUSY_AFTER = 700;
/** So long before the end, the TV says what comes next. */
const NEXT_BEFORE = 30;
const END_STAYS = 60 * 1000;
const FAILURE_STAYS = 3 * 60 * 1000;

const find = (id: string) => document.getElementById(id)!;
const write = (id: string, text = '') => {
    const element = find(id);
    if (element.textContent !== text) element.textContent = text;
    element.hidden = !text;
};
const setPicture = (id: string, url?: string) => {
    find(id).style.backgroundImage = url ? `url("${url}")` : '';
    find(id).hidden = !url;
};

let hideTimer: ReturnType<typeof setTimeout>;
let busyTimer: ReturnType<typeof setTimeout>;
let viewTimer: ReturnType<typeof setTimeout>;

const show = (view: View) => {
    clearTimeout(viewTimer);
    document.body.dataset.view = view;
    if (view !== 'film') find('next').hidden = true;
};

const showMessage = (view: View, title: string, help: string, detail = '') => {
    setPicture('backdrop');
    write('message-title', title);
    write('message-help', help);
    write('message-detail', detail);
    show(view);
};

const setItem = (item: BaseItemDto, address: string) => {
    const [ title, line ] = getTitles(item);
    write('title', title);
    write('line', line);
    write('film-title', title);
    write('film-line', line);
    setPicture('backdrop', getBackdrop(item, address));
    setPicture('cover', getPicture(item, address, 900));
    document.body.classList.toggle('is-audio', item.MediaType === 'Audio');
};

export const screen = {
    showReady() {
        showMessage('ready', say('CastReady'), say('CastReadyHelp'));
    },

    /** While nothing plays, the TV can show what somebody looks at. */
    showAbout(item: BaseItemDto, address: string) {
        setItem(item, address);
        write('about-status', '');
        write('about-text', item.Overview ?? '');
        show('about');
    },

    showLoading(item: BaseItemDto, address: string, isNext: boolean) {
        setItem(item, address);
        write('about-text', '');
        write('about-status', say(isNext ? 'CastLoadingNext' : 'CastLoading'));
        show('loading');
    },

    showFilm() {
        show('film');
        this.setBusy(false);
        this.wake();
    },

    showEnd(item: BaseItemDto) {
        showMessage('end', say('CastEnd'), say('CastEndHelp', getTitles(item)[0]));
        viewTimer = setTimeout(() => this.showReady(), END_STAYS);
    },

    showFailed(code: string, address: string) {
        let texts = [ say('CastFailed'), say('CastFailedHelp') ];
        let detail = '';
        if (code === 'unreachable') {
            texts = [ say('CastUnreachable'), say('CastUnreachableHelp') ];
            detail = address;
        } else if (code === 'refused' || code === 'NotAllowed') {
            texts = [ say('CastRefused'), say('CastRefusedHelp') ];
        } else if (code === 'RateLimitExceeded') {
            texts = [ say('CastTooMany'), say('CastTooManyHelp') ];
        }
        showMessage('failed', texts[0], texts[1], detail);
        viewTimer = setTimeout(() => this.showReady(), FAILURE_STAYS);
    },

    /** The title and the time come up for a while. While the film is paused, they stay. */
    wake() {
        clearTimeout(hideTimer);
        document.body.classList.add('is-awake');
        hideTimer = setTimeout(() => document.body.classList.remove('is-awake'), CONTROLS_STAY);
    },

    setPaused(isPaused: boolean) {
        document.body.classList.toggle('is-paused', isPaused);
        write('state', isPaused ? say('CastPaused') : '');
        this.wake();
    },

    setBusy(isBusy: boolean) {
        clearTimeout(busyTimer);
        if (isBusy) busyTimer = setTimeout(() => document.body.classList.add('is-busy'), BUSY_AFTER);
        else document.body.classList.remove('is-busy');
    },

    setTime(seconds: number, duration: number, next: BaseItemDto | undefined, address: string) {
        const left = duration - seconds;
        write('time', formatTime(seconds));
        write('left', duration ? say('CastLeft', formatTime(left)) : '');
        find('done').style.transform = `scaleX(${duration ? Math.min(1, seconds / duration) : 0})`;
        const isNextShown = !!next && duration > 0 && left <= NEXT_BEFORE && seconds > duration / 2;
        if (isNextShown && find('next').hidden) {
            const [ title, line ] = getTitles(next);
            write('next-title', line || title);
            setPicture('next-picture', getPicture(next, address));
        }
        find('next').hidden = !isNextShown;
        if (isNextShown) write('next-when', say('CastNextIn', String(Math.max(0, Math.ceil(left)))));
    }
};

export type Screen = typeof screen;
