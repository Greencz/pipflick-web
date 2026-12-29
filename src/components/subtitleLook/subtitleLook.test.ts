import { describe, expect, it } from 'vitest';

import { cleanLook, findReadyLook, fromJellyfin, getTextStyle, isSameLook, READY_LOOKS, STANDARD_LOOK, toJellyfin } from './subtitleLook';

describe('The look of subtitles', () => {
    it('is the standard one when nothing was kept', () => {
        for (const kept of [ undefined, null, 'large', 7, [], {} ]) expect(cleanLook(kept)).toEqual(STANDARD_LOOK);
    });

    it('keeps what is right and mends what is not', () => {
        expect(cleanLook({ size: 5000, background: -3, outline: 'thick', color: 'red;}body{display:none', outlineColor: '#ABCDEF', font: 'wingdings', isBold: 'yes' })).toEqual({
            ...STANDARD_LOOK, size: 300, outlineColor: '#abcdef'
        });
    });

    it('knows the ready-made ones, whatever happens to styled subtitles', () => {
        expect(findReadyLook(STANDARD_LOOK)).toBe('Standard');
        expect(findReadyLook({ ...STANDARD_LOOK, ...READY_LOOKS.Yellow, isForStyled: true })).toBe('Yellow');
        expect(findReadyLook({ ...STANDARD_LOOK, size: 110 })).toBeUndefined();
    });

    it('takes over what was chosen in Jellyfin', () => {
        expect(fromJellyfin({ verticalPosition: -3, textSize: '', dropShadow: '', textColor: '#ffffff', textWeight: 'normal', font: '' })).toEqual(STANDARD_LOOK);
        expect(fromJellyfin({ verticalPosition: '0', textSize: 'extralarge', dropShadow: 'none', textColor: '#ffff00', textWeight: 'bold', font: 'print' })).toEqual({
            ...STANDARD_LOOK, size: 160, outline: 0, color: '#ffff00', isBold: true, font: 'print', height: 100
        });
    });

    it('goes to the television in words it knows', () => {
        expect(toJellyfin(STANDARD_LOOK)).toMatchObject({ textSize: '', dropShadow: 'uniform', textBackground: 'transparent', verticalPosition: -3 });
        expect(toJellyfin({ ...STANDARD_LOOK, size: 300, background: 50, height: 100 })).toMatchObject({ textSize: 'extralarge', textBackground: 'rgba(0, 0, 0, 0.5)', verticalPosition: 0 });
    });

    it('comes back from there as it was', () => {
        const look = { ...STANDARD_LOOK, size: 130, isBold: true, font: 'casual' as const, height: 21 };
        expect(isSameLook(fromJellyfin(toJellyfin(look)), look)).toBe(true);
    });

    it('is drawn around the letters', () => {
        expect(getTextStyle({ ...STANDARD_LOOK, outline: 0 }).textShadow).toBe('none');
        expect(getTextStyle({ ...STANDARD_LOOK, outlineColor: '#123456' }).textShadow.match(/#123456/g)).toHaveLength(16);
        expect(getTextStyle({ ...STANDARD_LOOK, size: 200 }).fontSize).toBe('2.720em');
    });
});
