import { Toaster } from 'sonner'

// sonner draws the toasts; colours and the bottom offset (install banner only) come from index.css
export default function Toast() {
  const at = { top: 'calc(var(--sat) + 10px)', bottom: 'var(--toast-bottom)' }
  return <Toaster theme="dark" position="top-center" duration={2600} offset={at} mobileOffset={at} />
}
