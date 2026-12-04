/** Whether to show the boot screens: once per browser tab, never in tests or with ?boot=0. */
export const BOOT_KEY = 'second-hand-booted'

export function shouldBoot(): boolean {
  // Tests and ?boot=0 (screenshots, automation) go straight to the title.
  if (import.meta.env.MODE === 'test') return false
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('boot') === '0') return false
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(BOOT_KEY) !== '1'
  } catch {
    return false
  }
}
