import type { ColorSystemOptions, ThemeOptions } from '@mui/material/styles';
import type {} from '@mui/material/themeCssVarsAugmentation';

const LIST_ICON_WIDTH = 36;

/** The default "Dark" color scheme. */
export const DEFAULT_COLOR_SCHEME: ColorSystemOptions = {
    palette: {
        mode: 'dark',
        primary: {
            main: '#00a4dc'
        },
        secondary: {
            main: '#00a4dc'
        },
        background: {
            default: '#101010',
            paper: '#202020'
        },
        action: {
            selectedOpacity: 0.2
        },
        starIcon: {
            main: '#f2b01e' // Yellow color
        },
        error: {
            main: '#c62828' // Red color
        },
        AppBar: {
            defaultBg: '#202020'
        }
    }
};

/** The default customizations to the default MUI theme. */
export const DEFAULT_THEME_OPTIONS: ThemeOptions = {
    typography: {
        fontFamily: '"Noto Sans", sans-serif',
        button: {
            textTransform: 'none'
        },
        h1: {
            fontSize: '1.8rem',
            fontWeight: 700
        },
        h2: {
            fontSize: '1.5rem',
            fontWeight: 600
        },
        h3: {
            fontSize: '1.17rem',
            fontWeight: 600
        }
    },
    components: {
        MuiAlert: {
            styleOverrides: {
                message: {
                    // NOTE: This seems like a bug. Block content does not fill the container width.
                    flexGrow: 1
                }
            }
        },
        MuiAppBar: {
            styleOverrides: {
                colorTransparent: ({ theme }) => ({
                    color: theme.vars.palette.text.primary
                })
            }
        },
        MuiButton: {
            defaultProps: {
                variant: 'contained',
                disableElevation: true
            },
            styleOverrides: {
                root: {
                    borderRadius: 999
                }
            },
            variants: [
                {
                    props: {
                        size: 'large'
                    },
                    style: {
                        fontSize: '1rem',
                        fontWeight: 'bold'
                    }
                }
            ]
        },
        MuiButtonBase: {
            styleOverrides: {
                root: ({ theme }) => ({
                    // A change of the colour alone is hard to see for whoever only uses the keys
                    '&.Mui-focusVisible': {
                        outline: `3px solid ${theme.vars.palette.text.primary}`,
                        outlineOffset: 1
                    },
                    // What scrolls or stands at an edge would cut the line off
                    '&.MuiTab-root.Mui-focusVisible, &.MuiListItemButton-root.Mui-focusVisible, &.MuiMenuItem-root.Mui-focusVisible': {
                        outlineOffset: -3
                    }
                })
            }
        },
        MuiButtonGroup: {
            defaultProps: {
                disableElevation: true
            }
        },
        MuiDialog: {
            styleOverrides: {
                paper: ({ ownerState }) => ownerState.fullScreen ? {} : { borderRadius: 20 }
            }
        },
        MuiPaper: {
            styleOverrides: {
                root: {
                    // The colour of the theme as it is, instead of a grey veil on everything raised
                    backgroundImage: 'none'
                }
            }
        },
        MuiMenu: {
            styleOverrides: {
                paper: {
                    borderRadius: 14
                }
            }
        },
        MuiFormControl: {
            defaultProps: {
                variant: 'filled'
            }
        },
        MuiFormHelperText: {
            styleOverrides: {
                root: {
                    fontSize: '1rem'
                }
            }
        },
        MuiTextField: {
            defaultProps: {
                variant: 'filled'
            }
        },
        MuiListItemIcon: {
            styleOverrides: {
                root: {
                    minWidth: LIST_ICON_WIDTH
                }
            }
        },
        MuiListSubheader: {
            styleOverrides: {
                root: {
                    // NOTE: Added for drawer subheaders, but maybe it won't work in other cases?
                    backgroundColor: 'inherit',
                    position: 'initial'
                }
            }
        },
        MuiListItemText: {
            styleOverrides: {
                inset: {
                    paddingLeft: LIST_ICON_WIDTH
                }
            }
        }
    }
};
