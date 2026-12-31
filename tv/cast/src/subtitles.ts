/**
 * Subtitles, drawn by this page. Google's player knows only a few looks for them, and this way they look the same as in PipFlick
 * on every other screen.
 */
import { cleanLook, fromJellyfin, getTextStyle, type SubtitleLook } from 'components/subtitleLook/subtitleLook';

export interface Line {
    Text: string
    StartPositionTicks: number
    EndPositionTicks: number
}

/** The whole look when the sender knows it, else as close as Jellyfin's settings come to it. */
export const readLook = (look: unknown, appearance: unknown): SubtitleLook => (
    look ? cleanLook(look) : fromJellyfin((appearance ?? {}) as Parameters<typeof fromJellyfin>[0])
);

/** Everything that is said at this moment. `later` is how many milliseconds somebody moved the track. */
export const getLinesAt = (lines: Line[], seconds: number, later = 0) => {
    const ticks = (seconds - later / 1000) * 1e7;
    return lines.filter(i => i.StartPositionTicks <= ticks && i.EndPositionTicks > ticks);
};

/** Text of files from anywhere: only slanted, bold and underlined survive, everything else is plain text. */
export const makeNodes = (text: string): Node[] => {
    const root = document.createElement('span');
    let at: HTMLElement = root;
    /* eslint-disable sonarjs/slow-regex -- one bracket cannot be inside of another, so it never looks twice */
    const parts = text.replace(/\{\\[^{}]*\}/g, '')
        .replace(/\\N|<br\s*\/?>/gi, '\n')
        .replace(/\r/g, '')
        .split(/(<\/?[a-z][^<>]*>)/i);
    /* eslint-enable sonarjs/slow-regex */
    parts.forEach((part, i) => {
        // Every second one is a tag
        if (i % 2 === 0) {
            at.append(part);
            return;
        }
        const isEnd = part[1] === '/';
        const [ name ] = /[a-z]+/i.exec(part.toLowerCase())!;
        if (![ 'i', 'b', 'u' ].includes(name)) return;
        if (!isEnd) at = at.appendChild(document.createElement(name));
        else if (at !== root && at.tagName.toLowerCase() === name) at = at.parentElement!;
    });
    return Array.from(root.childNodes);
};

export const makeSubtitles = (box: HTMLElement, getTime: () => number) => {
    let lines: Line[] = [];
    let later = 0;
    let shown = '';
    let timer: ReturnType<typeof setInterval> | undefined;

    const draw = () => {
        const now = getLinesAt(lines, getTime(), later);
        const text = now.map(i => i.Text).join('\n');
        if (text === shown) return;
        shown = text;
        const line = box.firstElementChild as HTMLElement;
        line.textContent = '';
        line.append(...makeNodes(text));
        line.hidden = !text.trim();
    };

    return {
        setLook(look: SubtitleLook) {
            Object.assign((box.firstElementChild as HTMLElement).style, getTextStyle(look));
            box.style.setProperty('--height', String(look.height));
        },
        set(newLines: Line[], newLater = 0) {
            clearInterval(timer);
            lines = newLines;
            later = newLater;
            draw();
            if (lines.length) timer = setInterval(draw, 100);
        }
    };
};
