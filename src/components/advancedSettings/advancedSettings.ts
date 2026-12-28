import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';

import './advancedSettings.scss';

/**
 * Puts settings that only few people understand behind one line at the end of the form.
 * The templates stay as they are in Jellyfin, so its changes can still be merged.
 * @param form The form with the settings.
 * @param selectors The fields, or whole sections.
 */
export const foldAdvancedSettings = (form: HTMLElement, selectors: string[]) => {
    const details = document.createElement('details');
    details.className = 'advancedSettings';
    // A remote control does not reach the line itself
    details.open = layoutManager.tv;

    const summary = document.createElement('summary');
    summary.textContent = globalize.translate('SettingsAdvanced');
    const help = document.createElement('p');
    help.className = 'fieldDescription';
    help.textContent = globalize.translate('SettingsAdvancedHelp');
    details.append(summary, help);

    for (const selector of selectors) {
        const found = form.querySelector(selector);
        const field = found?.closest('.verticalSection, .selectContainer, .inputContainer, .checkboxContainer');
        // A field stands in a section, so the nearest of them is the field itself
        if (field) details.append(field);
    }

    form.querySelector('.btnSave')?.before(details);
};
