/** Tells the styles how much room the controls of the player take while they are shown, so that subtitles stand above them. */
export const makeRoomForControls = (bar: HTMLElement) => {
    const controls = bar.querySelector('.osdControls') ?? bar;
    const update = () => {
        const isShown = !bar.classList.contains('hide') && !bar.classList.contains('videoOsdBottom-hidden');
        const room = isShown ? bar.getBoundingClientRect().bottom - controls.getBoundingClientRect().top : 0;
        document.documentElement.style.setProperty('--osd-room', `${Math.max(Math.round(room), 0)}px`);
    };

    // The row that shows who is where comes and goes
    // eslint-disable-next-line compat/compat -- without it the first height is kept
    const sizes = window.ResizeObserver ? new ResizeObserver(update) : null;
    sizes?.observe(bar);
    const classes = new MutationObserver(update);
    classes.observe(bar, { attributes: true, attributeFilter: [ 'class' ] });
    update();

    return () => {
        sizes?.disconnect();
        classes.disconnect();
        document.documentElement.style.removeProperty('--osd-room');
    };
};
