import { useEffect, useRef, useState } from 'preact/hooks'
import { focusFirstInvalid } from './focus-first-invalid.ts'

/**
 * Moves the Member to the first invalid field of the form behind `formRef` after each failed Save, once its messages have rendered.
 * Attach `formRef` to the `<form>` and call `onSaveFailed` where Save fails validation.
 */
export function useFocusFirstInvalid() {
  const formRef = useRef<HTMLFormElement>(null)
  const [failedSaves, setFailedSaves] = useState(0)
  useEffect(() => {
    if (failedSaves > 0) focusFirstInvalid(formRef.current)
  }, [failedSaves])
  return { formRef, onSaveFailed: () => setFailedSaves((count) => count + 1) }
}
