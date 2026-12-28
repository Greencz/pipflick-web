import { buildCustomColorScheme } from 'themes/utils';

/** The "Cinema" color scheme: near black with a warm projector light. */
const theme = buildCustomColorScheme({
    palette: {
        mode: 'dark',
        primary: {
            main: '#ffb054'
        },
        secondary: {
            main: '#ffb054'
        },
        background: {
            default: '#07080b',
            paper: '#17191f'
        },
        AppBar: {
            defaultBg: '#0d0f14'
        }
    }
});

export default theme;
