import globalize from 'lib/globalize';
import { nameLanguages } from 'utils/languageNames';

/**
 * Helper for handling settings.
 * @module components/settingsHelper
 */

export function populateLanguages(select, languages) {
    let html = '';

    html += "<option value=''>" + globalize.translate('AnyLanguage') + '</option>';
    for (const culture of nameLanguages(languages)) {
        html += "<option value='" + culture.ThreeLetterISOLanguageName + "'>" + culture.DisplayName + '</option>';
    }

    select.innerHTML = html;
}

export default {
    populateLanguages: populateLanguages
};
