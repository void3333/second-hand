/** Whether to show the boot screens: on every page load (like a console), never in tests or with ?boot=0. */
export function shouldBoot(): boolean {
  if (import.meta.env.MODE === 'test') return false
  return typeof location === 'undefined' || new URLSearchParams(location.search).get('boot') !== '0'
}
