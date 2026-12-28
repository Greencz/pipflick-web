import { describe, expect, it, vi } from 'vitest';

vi.mock('./browser', () => ({ default: {} }));
vi.mock('./inputManager', () => ({ default: {} }));
vi.mock('./settings/appSettings', () => ({ default: { enableGamepad: () => false } }));
vi.mock('../components/layoutManager', () => ({ default: {} }));

import { isTextField } from './keyboardNavigation';

const element = (tagName: string, type?: string) => ({ tagName, type, isContentEditable: false }) as unknown as Element;

describe('isTextField', () => {
    it('knows where somebody types', () => {
        expect(isTextField(element('INPUT', 'text'))).toBe(true);
        expect(isTextField(element('INPUT', 'search'))).toBe(true);
        expect(isTextField(element('TEXTAREA'))).toBe(true);
    });

    it('leaves the keys to the player on buttons and sliders', () => {
        expect(isTextField(element('INPUT', 'range'))).toBe(false);
        expect(isTextField(element('INPUT', 'checkbox'))).toBe(false);
        expect(isTextField(element('BUTTON'))).toBe(false);
        expect(isTextField(null as unknown as Element)).toBe(false);
    });
});
