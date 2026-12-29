/** How somebody wants subtitles to look. Sizes and strengths are in percent. */
export interface SubtitleLook {
    size: number
    color: string
    /** How strong the background is, 0 is none. */
    background: number
    backgroundColor: string
    /** How thick, from 0 (none) to MAX_OUTLINE. */
    outline: number
    outlineColor: string
    isBold: boolean
    font: SubtitleFont
    /** 0 is the bottom of the picture, 100 the top. */
    height: number
    /** Subtitles that bring a look of their own get this one instead. */
    isForStyled: boolean
}

export const SUBTITLE_FONTS = [ 'plain', 'print', 'typewriter', 'console', 'casual', 'cursive', 'smallcaps' ] as const;
export type SubtitleFont = typeof SUBTITLE_FONTS[number];

export const MIN_SIZE = 50;
export const MAX_SIZE = 300;
export const MAX_OUTLINE = 5;

export const STANDARD_LOOK: SubtitleLook = {
    size: 100,
    color: '#ffffff',
    background: 0,
    backgroundColor: '#000000',
    outline: 2,
    outlineColor: '#000000',
    isBold: false,
    font: 'plain',
    height: 0,
    isForStyled: false
};

/** For whoever does not want to move sliders. Each stands on the standard look. */
export const READY_LOOKS = {
    Standard: {},
    Large: { size: 160, outline: 3, isBold: true },
    OnBlack: { size: 120, background: 85, outline: 0 },
    Yellow: { size: 130, color: '#ffe94a', background: 60, outline: 1, isBold: true }
} as const satisfies Record<string, Partial<SubtitleLook>>;
export type ReadyLook = keyof typeof READY_LOOKS;

const SYSTEM_FONTS = 'system-ui,-apple-system,BlinkMacSystemFont,sans-serif';
const FONT_FAMILIES: Record<SubtitleFont, string> = {
    plain: '-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol',
    print: 'Georgia,Times New Roman,serif',
    typewriter: '"Courier New",monospace',
    console: 'Consolas,Lucida Console,Menlo,Monaco,monospace',
    casual: `Gabriola,Segoe Print,Comic Sans MS,Chalkboard,Short Stack,${SYSTEM_FONTS}`,
    cursive: `Lucida Handwriting,Brush Script MT,Segoe Script,cursive,Quintessential,${SYSTEM_FONTS}`,
    smallcaps: `Copperplate Gothic,Copperplate Gothic Bold,Copperplate,${SYSTEM_FONTS}`
};

/** The size of 100 %, in the letters of the player. */
const STANDARD_EM = 1.36;
const OUTLINE_STEP = 0.018;
const OUTLINE_POINTS = 16;

const toNumber = (value: unknown, min: number, max: number, otherwise: number) => {
    const number = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : otherwise;
    return Math.min(max, Math.max(min, number));
};
const toColor = (value: unknown, otherwise: string) => (
    typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : otherwise
);

/** What was kept may be from another version, or not be a look at all. */
export const cleanLook = (kept: unknown): SubtitleLook => {
    const look = (typeof kept === 'object' && kept ? kept : {}) as Partial<Record<keyof SubtitleLook, unknown>>;
    return {
        size: toNumber(look.size, MIN_SIZE, MAX_SIZE, STANDARD_LOOK.size),
        color: toColor(look.color, STANDARD_LOOK.color),
        background: toNumber(look.background, 0, 100, STANDARD_LOOK.background),
        backgroundColor: toColor(look.backgroundColor, STANDARD_LOOK.backgroundColor),
        outline: toNumber(look.outline, 0, MAX_OUTLINE, STANDARD_LOOK.outline),
        outlineColor: toColor(look.outlineColor, STANDARD_LOOK.outlineColor),
        isBold: look.isBold === true,
        font: SUBTITLE_FONTS.find(i => i === look.font) ?? STANDARD_LOOK.font,
        height: toNumber(look.height, 0, 100, STANDARD_LOOK.height),
        isForStyled: look.isForStyled === true
    };
};

export const isSameLook = (a: SubtitleLook, b: SubtitleLook) => (
    (Object.keys(STANDARD_LOOK) as (keyof SubtitleLook)[]).every(key => a[key] === b[key])
);

/** The ready-made look this is, if it is one. What to do with styled subtitles is not a part of them. */
export const findReadyLook = (look: SubtitleLook) => (
    (Object.keys(READY_LOOKS) as ReadyLook[]).find(name => isSameLook(look, { ...STANDARD_LOOK, ...READY_LOOKS[name], isForStyled: look.isForStyled }))
);

/** The settings that Jellyfin has, and that its Chromecast receiver understands. */
interface JellyfinAppearance {
    textSize?: string
    textWeight?: string
    dropShadow?: string
    font?: string
    textColor?: string
    textBackground?: string
    verticalPosition?: string | number
}

/** The normal one has no name. */
const JELLYFIN_SIZES = new Map([ [ 'smaller', 60 ], [ 'small', 70 ], [ '', 100 ], [ 'large', 130 ], [ 'larger', 150 ], [ 'extralarge', 160 ] ]);
/** Jellyfin counts lines, from 0 at the top down, or from -1 at the bottom up. */
const PERCENT_A_LINE = 7;
const LOWEST_LINE = 3;

/** What somebody chose on this device before there was a look for the account. */
export const fromJellyfin = (old: JellyfinAppearance): SubtitleLook => {
    const line = Number.parseInt(String(old.verticalPosition ?? -LOWEST_LINE), 10);
    return cleanLook({
        size: JELLYFIN_SIZES.get(old.textSize ?? ''),
        color: old.textColor,
        outline: old.dropShadow === 'none' ? 0 : STANDARD_LOOK.outline,
        isBold: old.textWeight === 'bold',
        font: old.font,
        height: line < 0 ? (-line - LOWEST_LINE) * PERCENT_A_LINE : 100 - line * PERCENT_A_LINE
    });
};

const withStrength = (color: string, percent: number) => {
    const [ red, green, blue ] = [ 1, 3, 5 ].map(i => Number.parseInt(color.slice(i, i + 2), 16));
    return `rgba(${red}, ${green}, ${blue}, ${percent / 100})`;
};

/** As close as Jellyfin's settings come to a look. */
export const toJellyfin = (look: SubtitleLook): JellyfinAppearance => {
    const getDistance = (size: [string, number]) => Math.abs(size[1] - look.size);
    const [ [ textSize ] ] = [ ...JELLYFIN_SIZES ].sort((a, b) => getDistance(a) - getDistance(b));
    return {
        textSize,
        textWeight: look.isBold ? 'bold' : 'normal',
        dropShadow: look.outline ? 'uniform' : 'none',
        font: look.font === 'plain' ? '' : look.font,
        textColor: look.color,
        textBackground: look.background ? withStrength(look.backgroundColor, look.background) : 'transparent',
        verticalPosition: look.height > 50 ? Math.round((100 - look.height) / PERCENT_A_LINE) : -LOWEST_LINE - Math.round(look.height / PERCENT_A_LINE)
    };
};

const getOutline = ({ outline, outlineColor }: SubtitleLook) => {
    if (!outline) return 'none';
    const radius = outline * OUTLINE_STEP;
    return Array.from({ length: OUTLINE_POINTS }, (_, i) => {
        const angle = i * 2 * Math.PI / OUTLINE_POINTS;
        return `${(Math.cos(angle) * radius).toFixed(3)}em ${(Math.sin(angle) * radius).toFixed(3)}em 0 ${outlineColor}`;
    }).join(', ');
};

/** The styles of the text, for an element and for React. */
export const getTextStyle = (look: SubtitleLook) => ({
    fontSize: `${(STANDARD_EM * look.size / 100).toFixed(3)}em`,
    fontWeight: look.isBold ? 'bold' : 'normal',
    fontFamily: FONT_FAMILIES[look.font],
    fontVariant: look.font === 'smallcaps' ? 'small-caps' : 'normal',
    color: look.color,
    backgroundColor: withStrength(look.backgroundColor, look.background),
    textShadow: getOutline(look)
});
