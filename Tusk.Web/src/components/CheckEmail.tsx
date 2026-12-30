import { useResendConfirmation } from '../api/auth'
import EmailSent from './EmailSent'

interface CheckEmailProps {
  email: string
  onLogin: () => void
}

function CheckEmail({ email, onLogin }: CheckEmailProps) {
  return (
    <EmailSent email={email} resend={useResendConfirmation()} onLogin={onLogin}>
      We sent a link to <strong>{email}</strong>. Open it to confirm your email, then log in.
    </EmailSent>
  )
}

export default CheckEmail
