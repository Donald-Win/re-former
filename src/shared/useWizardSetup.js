/**
 * useWizardSetup: the field setter and the DEV-only test-data fill for wizards.
 *
 * set(key, value) or set(key)(value) updates one field of the wizard state.
 *
 * handleDevFill(allOptions) fills the form with test data. WizardShell tracks the
 * mode and passes true for "show every option" (devFillStateAllOptions) or false for
 * realistic values (devFillState). Undefined in production builds.
 *
 * overrides are merged over the fill, for fields the generic filler can't set
 * sensibly (sample plans, option arrays).
 *
 * d, step and formType are accepted for call-site compatibility but not used.
 */
import { useCallback } from 'react'
import { devFillState, devFillStateAllOptions } from './devFillState'

export function useWizardSetup(d, setD, step, formType, overrides = null) {
  const set = useCallback((k, v) => {
    if (v !== undefined) {
      setD(p => ({ ...p, [k]: v }))
    } else {
      return (val) => setD(p => ({ ...p, [k]: val }))
    }
  }, [setD])

  const handleDevFill = import.meta.env.DEV
    ? (allOptions) => setD(prev => {
        const filled = allOptions ? devFillStateAllOptions(prev) : devFillState(prev)
        return overrides ? { ...filled, ...overrides } : filled
      })
    : undefined

  return { set, handleDevFill }
}
