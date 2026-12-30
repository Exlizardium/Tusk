const code = { fontFamily: 'Consolas, Menlo, monospace', fontSize: '0.9em' }

export const formattedTextSx = {
  overflowWrap: 'anywhere',
  whiteSpace: 'pre-wrap',
  '& p, & ul, & ol, & pre': { m: 0, mb: 0.75 },
  '& > :last-child, & li > :last-child': { mb: 0 },
  '& ul, & ol': { pl: 3 },
  '& li > p': { mb: 0.25 },
  '& code': { ...code, px: 0.5, borderRadius: 0.5, bgcolor: 'action.selected' },
  '& pre': { p: 1, borderRadius: 1, bgcolor: 'action.selected', overflowX: 'auto', whiteSpace: 'pre' },
  '& pre code': { p: 0, bgcolor: 'transparent' },
  '& a': { color: 'primary.main' },
}
