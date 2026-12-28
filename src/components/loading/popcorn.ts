/** A bucket of popcorn that keeps popping. The kernels are moved by loading.scss. */
const KERNEL = '<circle cx="-4.5" cy="1" r="5"/><circle cx="4.5" cy="1.5" r="5"/><circle cx="0" cy="-4" r="5.5"/><circle cx="0.5" cy="4" r="4"/>';

const kernel = (index: number, x: number) => (
    `<g transform="translate(${x} 44)"><g class="popcorn-kernel popcorn-kernel-${index}">${KERNEL}</g></g>`
);

export const POPCORN = `<svg viewBox="0 0 100 100" aria-hidden="true">
<g fill="#ffe6a8" stroke="#2a1040" stroke-width="1.6" paint-order="stroke">${kernel(1, 34)}${kernel(2, 50)}${kernel(3, 66)}</g>
<g fill="#ffe6a8" stroke="#2a1040" stroke-width="1.6" paint-order="stroke"><g transform="translate(30 49)">${KERNEL}</g><g transform="translate(43 47)">${KERNEL}</g><g transform="translate(57 47)">${KERNEL}</g><g transform="translate(70 49)">${KERNEL}</g></g>
<path d="M22 52H78L70 92Q69.4 95 66 95H34Q30.6 95 30 92Z" fill="#fff1e6"/>
<path d="M22 52H33.2L38.8 95H34Q30.6 95 30 92ZM44.4 52H55.6L53.2 95H46.8ZM66.8 52H78L70 92Q69.4 95 66 95H61.2Z" fill="#b82c52"/>
<path d="M22 52H78L70 92Q69.4 95 66 95H34Q30.6 95 30 92Z" fill="none" stroke="#2a1040" stroke-width="2.5" stroke-linejoin="round"/>
</svg>`;
