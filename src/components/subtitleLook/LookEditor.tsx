import Check from '@mui/icons-material/Check';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Collapse from '@mui/material/Collapse';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type MouseEvent, type PropsWithChildren, useCallback, useId, useState, useSyncExternalStore } from 'react';

import globalize from 'lib/globalize';

import { findReadyLook, getTextStyle, MAX_OUTLINE, MAX_SIZE, MIN_SIZE, READY_LOOKS, type ReadyLook, STANDARD_LOOK, SUBTITLE_FONTS, type SubtitleFont, type SubtitleLook } from './subtitleLook';
import { type SaveState, type SubtitleLookStore, subtitleLookStore } from './subtitleLookStore';

import './lookEditor.scss';

/** What the subtitles that are on can do: take the look, bring their own, or be pictures that nothing can change. */
export type SubtitleKind = 'text' | 'styled' | 'picture';

/** The color, and the text that names it. */
type ColorChoice = [color: string, name: string];

const TEXT_COLORS: ColorChoice[] = [ [ '#ffffff', 'SubtitleWhite' ], [ '#ffe94a', 'SubtitleYellow' ], [ '#7fe8ff', 'SubtitleLookLightBlue' ], [ '#9cf29c', 'SubtitleGreen' ], [ '#ffb3d1', 'SubtitleLookPink' ], [ '#000000', 'SubtitleBlack' ] ];
const OTHER_COLORS: ColorChoice[] = [ [ '#000000', 'SubtitleBlack' ], [ '#5a5a5a', 'SubtitleGray' ], [ '#1d2b6b', 'SubtitleLookDarkBlue' ], [ '#ffffff', 'SubtitleWhite' ] ];
const OUTLINES = [ 'None', 'SubtitleLookThin', 'Normal', 'SubtitleLookThick', 'SubtitleLookThicker', 'SubtitleLookThickest' ];
const READY_NAMES: Record<ReadyLook, string> = { Standard: 'SubtitleLookStandard', Large: 'SubtitleLookLarge', OnBlack: 'SubtitleLookOnBlack', Yellow: 'SubtitleYellow' };
const FONT_NAMES: Record<SubtitleFont, string> = {
    plain: 'SubtitleLookPlain',
    print: 'SubtitleLookBook',
    typewriter: 'Typewriter',
    console: 'Console',
    casual: 'Casual',
    cursive: 'Cursive',
    smallcaps: 'SmallCaps'
};

const asPercent = (value: number) => `${value} %`;

const Row: FC<PropsWithChildren> = ({ children }) => <Box className='lookEditor-row'>{children}</Box>;

type NumberKey = 'size' | 'background' | 'outline' | 'height';

interface AmountProps {
    name: NumberKey
    label: string
    value: number
    text: string
    min?: number
    max?: number
    step?: number
    onChange: (change: Partial<SubtitleLook>) => void
}

const Amount: FC<AmountProps> = ({ name, label, value, text, min = 0, max = 100, step = 5, onChange }) => {
    const id = useId();
    const onSlide = useCallback((_: Event, next: number | number[]) => {
        onChange({ [name]: next as number });
    }, [ name, onChange ]);
    const getText = useCallback(() => text, [ text ]);
    return (
        <>
            <Stack direction='row' sx={{ justifyContent: 'space-between' }}>
                <Typography id={id} className='lookEditor-label'>{label}</Typography>
                <Typography color='textSecondary' aria-hidden>{text}</Typography>
            </Stack>
            <Box sx={{ px: 1.25 }}>
                <Slider data-look={name} aria-labelledby={id} value={value} min={min} max={max} step={step} getAriaValueText={getText} onChange={onSlide} />
            </Box>
        </>
    );
};

type ColorKey = 'color' | 'backgroundColor' | 'outlineColor';

interface ColorsProps {
    name: ColorKey
    label: string
    value: string
    choices: ColorChoice[]
    onChange: (change: Partial<SubtitleLook>) => void
}

const Colors: FC<ColorsProps> = ({ name, label, value, choices, onChange }) => {
    const onPick = useCallback((e: MouseEvent<HTMLButtonElement>) => {
        onChange({ [name]: e.currentTarget.value });
    }, [ name, onChange ]);
    const onOther = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        onChange({ [name]: e.target.value });
    }, [ name, onChange ]);
    const isOther = !choices.some(([ color ]) => color === value);
    const other = globalize.translate('SubtitleLookOtherColor');

    return (
        <Stack direction='row' role='group' aria-label={label} sx={{ flexWrap: 'wrap', ml: -0.75 }}>
            {choices.map(([ color, colorName ]) => {
                const text = globalize.translate(colorName);
                return (
                    <ButtonBase key={color} type='button' className='lookEditor-color' value={color} title={text} aria-label={text} aria-pressed={color === value} onClick={onPick}>
                        <span style={{ backgroundColor: color }} />
                    </ButtonBase>
                );
            })}
            <label className='lookEditor-color lookEditor-color-other' title={other} data-on={isOther || undefined}>
                <span style={isOther ? { background: value } : undefined} />
                <input type='color' aria-label={`${label}: ${other}`} value={value} onChange={onOther} />
            </label>
        </Stack>
    );
};

const ReadyLooks: FC<{ look: SubtitleLook, onChange: (change: Partial<SubtitleLook>) => void }> = ({ look, onChange }) => {
    const chosen = findReadyLook(look);
    const onPick = useCallback((e: MouseEvent<HTMLButtonElement>) => {
        onChange({ ...STANDARD_LOOK, ...READY_LOOKS[e.currentTarget.value as ReadyLook], isForStyled: look.isForStyled });
    }, [ look.isForStyled, onChange ]);
    const label = globalize.translate('SubtitleLookReady');
    return (
        <>
            <Typography className='lookEditor-label' sx={{ mb: 0.75 }}>{label}</Typography>
            <Box role='group' aria-label={label} className='lookEditor-ready'>
                {(Object.keys(READY_LOOKS) as ReadyLook[]).map(name => (
                    <ButtonBase key={name} type='button' value={name} aria-pressed={name === chosen} onClick={onPick}>
                        <span aria-hidden style={getTextStyle({ ...STANDARD_LOOK, ...READY_LOOKS[name] })}>Aa</span>
                        {globalize.translate(READY_NAMES[name])}
                    </ButtonBase>
                ))}
            </Box>
        </>
    );
};

const SAVE_TEXTS: Record<Exclude<SaveState, 'none'>, string> = {
    saving: 'SubtitleLookSaving',
    saved: 'SubtitleLookSaved',
    failed: 'SubtitleLookNotSaved'
};

const Saved: FC<{ save: SaveState, isDevice: boolean }> = ({ save, isDevice }) => {
    const key = save === 'saved' && isDevice ? 'SubtitleLookSavedDevice' : save !== 'none' && SAVE_TEXTS[save];
    return (
        <Typography role='status' variant='body2' className={`lookEditor-save lookEditor-save-${save}`}>
            {save === 'saved' && <Check fontSize='inherit' />}
            {key && globalize.translate(key)}
        </Typography>
    );
};

interface LookEditorProps {
    store?: SubtitleLookStore
    /** Of the subtitles that are on, while a film plays. */
    kind?: SubtitleKind
}

/** Everything about how subtitles look. A change shows and is kept at once. */
const LookEditor: FC<LookEditorProps> = ({ store = subtitleLookStore, kind }) => {
    const { look, isDevice, save } = useSyncExternalStore(store.subscribe, store.getState);
    const [ isMoreOpen, setIsMoreOpen ] = useState(false);
    const moreId = useId();
    const { change, setDevice } = store;

    const onScope = useCallback((_: unknown, value: boolean | null) => {
        if (value !== null) setDevice(value);
    }, [ setDevice ]);
    const onFollow = useCallback(() => setDevice(false), [ setDevice ]);
    const onMore = useCallback(() => setIsMoreOpen(i => !i), []);
    const onBold = useCallback((_: unknown, isBold: boolean | null) => {
        if (isBold !== null) change({ isBold });
    }, [ change ]);
    const onFont = useCallback((e: ChangeEvent<HTMLInputElement>) => change({ font: e.target.value as SubtitleFont }), [ change ]);
    const onStyled = useCallback((e: ChangeEvent<HTMLInputElement>) => change({ isForStyled: e.target.checked }), [ change ]);
    const onStandard = useCallback(() => change(STANDARD_LOOK), [ change ]);

    const styled = (
        <>
            <FormControlLabel
                control={<Switch checked={look.isForStyled} onChange={onStyled} />}
                label={globalize.translate('SubtitleLookStyled')}
                sx={{ minHeight: 44 }}
            />
            <Typography variant='body2' color='textSecondary'>{globalize.translate('SubtitleLookStyledHint')}</Typography>
        </>
    );

    return (
        <Box className='lookEditor'>
            {kind === 'picture' && <Row><Typography variant='body2'>{globalize.translate('SubtitleLookPicture')}</Typography></Row>}
            {kind === 'styled' && <Row>{styled}</Row>}

            {store.canHaveDevice && (
                <Row>
                    <ToggleButtonGroup exclusive fullWidth color='primary' value={isDevice} onChange={onScope} aria-label={globalize.translate('SubtitleLookScope')}>
                        <ToggleButton value={false}>{globalize.translate('SubtitleLookAllDevices')}</ToggleButton>
                        <ToggleButton value>{globalize.translate('SubtitleLookThisDevice')}</ToggleButton>
                    </ToggleButtonGroup>
                    <Typography variant='body2' color='textSecondary' sx={{ mt: 0.75 }}>
                        {globalize.translate(isDevice ? 'SubtitleLookThisDeviceHint' : 'SubtitleLookAllDevicesHint')}
                    </Typography>
                    {isDevice && <Button variant='text' onClick={onFollow} className='lookEditor-link'>{globalize.translate('SubtitleLookFollow')}</Button>}
                </Row>
            )}

            <Row><ReadyLooks look={look} onChange={change} /></Row>
            <Row>
                <Amount name='size' label={globalize.translate('SubtitleLookSize')} value={look.size} text={asPercent(look.size)} min={MIN_SIZE} max={MAX_SIZE} step={10} onChange={change} />
            </Row>
            <Row>
                <Typography className='lookEditor-label'>{globalize.translate('SubtitleLookColor')}</Typography>
                <Colors name='color' label={globalize.translate('SubtitleLookColor')} value={look.color} choices={TEXT_COLORS} onChange={change} />
            </Row>
            <Row>
                <Amount name='background' label={globalize.translate('SubtitleLookBackground')} value={look.background} text={look.background ? asPercent(look.background) : globalize.translate('SubtitleLookNone')} onChange={change} />
                <Colors name='backgroundColor' label={globalize.translate('SubtitleLookBackground')} value={look.backgroundColor} choices={OTHER_COLORS} onChange={change} />
            </Row>
            <Row>
                <Amount name='outline' label={globalize.translate('SubtitleLookOutline')} value={look.outline} text={globalize.translate(look.outline ? OUTLINES[look.outline] : 'SubtitleLookNone')} max={MAX_OUTLINE} step={1} onChange={change} />
                <Colors name='outlineColor' label={globalize.translate('SubtitleLookOutline')} value={look.outlineColor} choices={OTHER_COLORS} onChange={change} />
            </Row>

            <Row>
                <Button fullWidth color='inherit' endIcon={<ExpandMore sx={{ transform: isMoreOpen ? 'rotate(180deg)' : undefined }} />} onClick={onMore} aria-expanded={isMoreOpen} aria-controls={moreId} className='lookEditor-more'>
                    {globalize.translate('SubtitleLookMore')}
                </Button>
                <Collapse in={isMoreOpen} id={moreId} unmountOnExit>
                    <Typography className='lookEditor-label' sx={{ mb: 0.75 }}>{globalize.translate('SubtitleLookWeight')}</Typography>
                    <ToggleButtonGroup exclusive fullWidth color='primary' value={look.isBold} onChange={onBold} aria-label={globalize.translate('SubtitleLookWeight')}>
                        <ToggleButton value={false}>{globalize.translate('Normal')}</ToggleButton>
                        <ToggleButton value>{globalize.translate('Bold')}</ToggleButton>
                    </ToggleButtonGroup>
                    <TextField select fullWidth size='small' label={globalize.translate('SubtitleLookFont')} value={look.font} onChange={onFont} sx={{ mt: 2.5, mb: 1.5 }}>
                        {SUBTITLE_FONTS.map(font => <MenuItem key={font} value={font} sx={{ minHeight: 44 }}>{globalize.translate(FONT_NAMES[font])}</MenuItem>)}
                    </TextField>
                    <Amount name='height' label={globalize.translate('SubtitleLookHeight')} value={look.height} text={look.height ? asPercent(look.height) : globalize.translate('SubtitleLookBottom')} onChange={change} />
                    {kind !== 'styled' && styled}
                </Collapse>
            </Row>

            <Row>
                <Button variant='text' onClick={onStandard} className='lookEditor-link'>{globalize.translate('SubtitleLookBack')}</Button>
            </Row>
            <Saved save={save} isDevice={isDevice} />
        </Box>
    );
};

export default LookEditor;
