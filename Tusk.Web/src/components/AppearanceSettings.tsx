import {
  Alert,
  Box,
  FormControl,
  FormControlLabel,
  FormLabel,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material'
import { useId } from 'react'
import { errorMessage } from '../api/ApiError'
import { useCurrentUser } from '../api/auth'
import {
  colorModeLabels,
  colorModeValues,
  colorThemeLabels,
  colorThemeValues,
  type ColorMode,
  type ColorTheme,
} from '../api/enums'
import { useUpdateAppearance } from '../api/profile'
import { toAppearance } from '../appearance'
import { colorSchemes } from '../theme'

function AppearanceSettings() {
  const titleId = useId()
  const themeId = useId()
  const modeId = useId()
  const appearance = toAppearance(useCurrentUser())
  const { mutate, error } = useUpdateAppearance()

  return (
    <Paper component="section" aria-labelledby={titleId} sx={{ p: 3 }}>
      <Typography id={titleId} variant="h6" component="h2" gutterBottom>
        Appearance
      </Typography>
      <Stack spacing={2}>
        {error && <Alert severity="error">{errorMessage(error)}</Alert>}
        <FormControl>
          <FormLabel id={themeId}>Colors</FormLabel>
          <RadioGroup
            aria-labelledby={themeId}
            value={appearance.colorTheme}
            onChange={(event) => mutate({ ...appearance, colorTheme: Number(event.target.value) as ColorTheme })}
          >
            {colorThemeValues.map((value) => (
              <FormControlLabel
                key={value}
                value={value}
                control={<Radio />}
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Swatches theme={value} />
                    {colorThemeLabels[value]}
                  </Box>
                }
              />
            ))}
          </RadioGroup>
        </FormControl>
        <FormControl>
          <FormLabel id={modeId}>Light or dark</FormLabel>
          <RadioGroup
            row
            aria-labelledby={modeId}
            value={appearance.colorMode}
            onChange={(event) => mutate({ ...appearance, colorMode: Number(event.target.value) as ColorMode })}
          >
            {colorModeValues.map((value) => (
              <FormControlLabel key={value} value={value} control={<Radio />} label={colorModeLabels[value]} />
            ))}
          </RadioGroup>
        </FormControl>
        <Typography variant="body2" color="textSecondary">
          Automatic follows your device. Your choice is saved with your account, so you&apos;ll see it wherever you log in.
        </Typography>
      </Stack>
    </Paper>
  )
}

function Swatches({ theme }: { theme: ColorTheme }) {
  const { light, dark } = colorSchemes[theme]
  const colors = [light.bar, light.background, light.accent, dark.background, dark.accent]

  return (
    <Box
      aria-hidden
      sx={{ display: 'flex', border: 1, borderColor: 'divider', borderRadius: '9px 12px 8px 13px', overflow: 'hidden' }}
    >
      {colors.map((color, index) => (
        <Box key={index} sx={{ width: 22, height: 26, bgcolor: color }} />
      ))}
    </Box>
  )
}

export default AppearanceSettings
