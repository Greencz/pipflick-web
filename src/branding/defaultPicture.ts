/** What is behind the bird. White is easy to see on all of them. */
export const PICTURE_COLORS = [
    '#9468f0', '#d8527a', '#d9772b', '#2f9e83', '#3f83d6', '#b0862a', '#b653c4', '#5f72e0'
];

/** Looks random from person to person, but comes from the id, so somebody has the same colour on every device. */
export const getPictureColor = (userId?: string | null) => {
    let hash = 0;
    // The same id is written with and without dashes
    for (const character of (userId ?? '').replace(/-/g, '').toLowerCase()) {
        hash = ((hash * 31) + character.charCodeAt(0)) % 1000003;
    }
    return PICTURE_COLORS[hash % PICTURE_COLORS.length];
};

/**
 * The picture of somebody who has not chosen one: a white bird on their colour.
 * It is an address, so it goes wherever the address of an own picture goes. It fills a square, round corners are up to the page.
 */
export const getDefaultPicture = (userId?: string | null) => {
    const color = getPictureColor(userId);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="-21 -21 142 142">'
        + `<path fill="${color}" d="M-21 -21H121V121H-21Z"/>`
        + '<g fill="#fff"><path d="M50 14C71 14 84 30 84 52C84 73 70 87 50 87C30 87 16 73 16 52C16 30 29 14 50 14Z"/>'
        + '<path d="M45 16C44 9 48 5 54 5C52 8 53 11 56 15Z"/></g>'
        + '<path stroke="#fff" stroke-width="4" stroke-linecap="round" d="M41 86V94M59 86V94"/>'
        + `<g fill="${color}"><ellipse cx="34" cy="45" rx="6" ry="7"/><ellipse cx="66" cy="45" rx="6" ry="7"/>`
        + '<path d="M42 51Q50 45 58 51L50 62Z"/></g></svg>';

    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};
