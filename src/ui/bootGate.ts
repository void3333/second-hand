/** Whether to show the boot screens: on every page load (like a console) unless turned off in Options, never in tests or with ?boot=0. */
import { useSettings } from '../store/settings'

export function shouldBoot(): boolean {
  if (import.meta.env.MODE === 'test') return false
  if (!useSettings.getState().boot) return false
  return typeof location === 'undefined' || new URLSearchParams(location.search).get('boot') !== '0'
}
