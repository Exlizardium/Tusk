import { SvgIcon, type SvgIconProps } from '@mui/material'
import { caveIcons, type CaveIconName } from '../caveIcons'

interface CaveIconProps extends Omit<SvgIconProps, 'name'> {
  name: CaveIconName
}

function CaveIcon({ name, ...props }: CaveIconProps) {
  return (
    <SvgIcon {...props} data-icon={name}>
      <path
        d={caveIcons[name]}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#rough-stroke)"
      />
    </SvgIcon>
  )
}

export default CaveIcon
