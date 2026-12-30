import { createTheme, type Theme } from '@mui/material'
import { ColorTheme, LabelColor } from './api/enums'

export interface ColorScheme {
  bar: string
  barText: string
  barActive: string
  ownMessage: string
  background: string
  panel: string
  text: string
  mutedText: string
  line: string
  accent: string
  accentText: string
  link: string
}

interface CavePalette {
  bar: { main: string; text: string; active: string }
  message: { own: string }
  flame: { low: string; medium: string; high: string; critical: string }
  label: Record<LabelColor, string>
}

declare module '@mui/material/styles' {
  interface Palette {
    bar: CavePalette['bar']
    message: CavePalette['message']
    flame: CavePalette['flame']
    label: CavePalette['label']
  }
  interface PaletteOptions {
    bar: CavePalette['bar']
    message: CavePalette['message']
    flame: CavePalette['flame']
    label: CavePalette['label']
  }
}

export const colorSchemes: Record<ColorTheme, { light: ColorScheme; dark: ColorScheme }> = {
  [ColorTheme.CaveWall]: {
    light: {
      bar: '#fbf5ea',
      barText: '#2b1f17',
      barActive: '#ecdcc3',
      ownMessage: '#f0d8c2',
      background: '#eee3d2',
      panel: '#fdf9f1',
      text: '#2b1f17',
      mutedText: '#6b594a',
      line: '#d8c7ae',
      accent: '#a23f1b',
      accentText: '#ffffff',
      link: '#8f3615',
    },
    dark: {
      bar: '#2a211c',
      barText: '#f1e5d4',
      barActive: '#46352a',
      ownMessage: '#553220',
      background: '#1b1512',
      panel: '#2a211c',
      text: '#f1e5d4',
      mutedText: '#b8a48e',
      line: '#43352b',
      accent: '#e58a55',
      accentText: '#1b1512',
      link: '#f0a679',
    },
  },
  [ColorTheme.MammothFur]: {
    light: {
      bar: '#54341f',
      barText: '#fbeedb',
      barActive: '#7a5033',
      ownMessage: '#ecd0ae',
      background: '#f1e4d2',
      panel: '#fffaf1',
      text: '#2d1b10',
      mutedText: '#6e5442',
      line: '#dec9ae',
      accent: '#7a4524',
      accentText: '#ffffff',
      link: '#7a4020',
    },
    dark: {
      bar: '#54341f',
      barText: '#fbeedb',
      barActive: '#7a5033',
      ownMessage: '#6a4429',
      background: '#22160f',
      panel: '#332217',
      text: '#f7e8d3',
      mutedText: '#c4a88b',
      line: '#503826',
      accent: '#dfa56e',
      accentText: '#22160f',
      link: '#ecb98a',
    },
  },
  [ColorTheme.Pitfire]: {
    light: {
      bar: '#231b17',
      barText: '#f8ede0',
      barActive: '#4a382e',
      ownMessage: '#fbd9bd',
      background: '#f1ede8',
      panel: '#ffffff',
      text: '#231b17',
      mutedText: '#665a52',
      line: '#ddd4cb',
      accent: '#bf4310',
      accentText: '#ffffff',
      link: '#a93a0c',
    },
    dark: {
      bar: '#0d0a09',
      barText: '#f8ede0',
      barActive: '#3a2a21',
      ownMessage: '#5a2c12',
      background: '#151110',
      panel: '#211b18',
      text: '#f5eae0',
      mutedText: '#b3a398',
      line: '#382e28',
      accent: '#ff8a3d',
      accentText: '#1a0f08',
      link: '#ffa566',
    },
  },
}

const flames = {
  light: { low: '#7d6c5d', medium: '#a87311', high: '#c9520f', critical: '#b3200e' },
  dark: { low: '#b3a398', medium: '#f2c063', high: '#ff9a4a', critical: '#ff6a45' },
}

const labelColors: Record<LabelColor, string> = {
  [LabelColor.Clay]: '#a8401c',
  [LabelColor.Ochre]: '#8a5a00',
  [LabelColor.Moss]: '#55691d',
  [LabelColor.Pine]: '#1f6b57',
  [LabelColor.River]: '#1f6284',
  [LabelColor.Violet]: '#64509e',
  [LabelColor.Berry]: '#92305c',
  [LabelColor.Stone]: '#665c53',
}

const headingFont = 'Grandstander, Roboto, sans-serif'
const heading = { fontFamily: headingFont, fontWeight: 700 }

export function createAppTheme(colorTheme: ColorTheme, mode: 'light' | 'dark'): Theme {
  const colors = colorSchemes[colorTheme][mode]
  const flame = flames[mode]

  return createTheme({
    palette: {
      mode,
      contrastThreshold: 4.5,
      primary: { main: colors.accent, contrastText: colors.accentText },
      error: { main: flame.critical },
      background: { default: colors.background, paper: colors.panel },
      text: { primary: colors.text, secondary: colors.mutedText },
      divider: colors.line,
      bar: { main: colors.bar, text: colors.barText, active: colors.barActive },
      message: { own: colors.ownMessage },
      flame,
      label: labelColors,
    },
    typography: {
      h1: heading,
      h2: heading,
      h3: heading,
      h4: heading,
      h5: heading,
      h6: heading,
      button: { textTransform: 'none' },
    },
    components: {
      MuiCssBaseline: { defaultProps: { enableColorScheme: true } },
      MuiAppBar: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            backgroundColor: colors.bar,
            color: colors.barText,
            borderBottom: `1px solid ${colors.line}`,
          },
        },
      },
      MuiButton: { styleOverrides: { root: { borderRadius: '10px 13px 9px 14px' } } },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: 'none' },
          rounded: { borderRadius: '12px 14px 11px 15px' },
        },
      },
      MuiTableCell: { styleOverrides: { root: { borderBottomColor: colors.line } } },
      MuiLink: {
        styleOverrides: {
          root: { variants: [{ props: { color: 'primary' }, style: { color: colors.link } }] },
        },
      },
    },
  })
}
