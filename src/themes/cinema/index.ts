import { buildCustomColorScheme } from 'themes/utils';

/** The look of PipFlick: the violet, plum and popcorn of its robins. */
const theme = buildCustomColorScheme({
    palette: {
        mode: 'dark',
        primary: {
            main: '#b794ff',
            // Without it, what is selected keeps the blue of MUI
            mainChannel: '183 148 255',
            dark: '#9468f0',
            light: '#d3bdff',
            contrastText: '#1d0d28'
        },
        secondary: {
            main: '#b794ff',
            mainChannel: '183 148 255',
            contrastText: '#1d0d28'
        },
        error: {
            main: '#b82c52',
            light: '#ff8fa3'
        },
        background: {
            default: '#180b2a',
            paper: '#2b1845'
        },
        text: {
            primary: '#f6f0ff',
            secondary: '#cdc0e0'
        },
        divider: 'rgba(205, 192, 224, 0.16)',
        AppBar: {
            defaultBg: '#1d1030'
        },
        Button: {
            inheritContainedBg: '#3f2b5c',
            inheritContainedHoverBg: '#503873'
        },
        FilledInput: {
            bg: 'rgba(205, 180, 255, 0.1)'
        },
        SnackbarContent: {
            bg: '#fff1e6',
            color: '#2a1040'
        }
    }
});

export default theme;
