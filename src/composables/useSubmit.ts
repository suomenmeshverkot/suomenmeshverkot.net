import { ref } from 'vue'
import { ApiRequestError } from '@/api'

/**
 * Form submit state: busy flag, a general error and per-field errors from the API
 * (`{ error, field }` responses land next to the matching input when `fields` lists it).
 */
export function useSubmit(fields: readonly string[] = []) {
  const busy = ref(false)
  const error = ref('')
  const fieldErrors = ref<Partial<Record<string, string>>>({})

  async function submit(action: () => Promise<void>): Promise<boolean> {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    fieldErrors.value = {}
    try {
      await action()
      return true
    } catch (err) {
      if (err instanceof ApiRequestError && err.field && fields.includes(err.field))
        fieldErrors.value = { [err.field]: err.message }
      else error.value = err instanceof Error ? err.message : String(err)
      return false
    } finally {
      busy.value = false
    }
  }

  return { busy, error, fieldErrors, submit }
}
