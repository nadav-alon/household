import { useState } from 'preact/hooks'
import type { JSX } from 'preact'
import { Button } from 'household-ui/ui/Button.tsx'
import { TextField } from 'household-ui/ui/TextField.tsx'
import { BackArrow } from '../BackArrow.tsx'

export interface RecipeServingsStepProps {
  /** The Recipe's title. */
  name: string
  /** Called with the whole number of Servings the Member entered. */
  onSave: (servings: number) => void
  onBack: () => void
}

/** Asks how many Servings a Recipe makes, which it has none of yet, before it can be logged in fractional Servings. */
export function RecipeServingsStep({ name, onSave, onBack }: RecipeServingsStepProps) {
  const [text, setText] = useState('')
  const servings = Number(text.trim())
  const valid = text.trim() !== '' && Number.isInteger(servings) && servings > 0
  const submit = (event: JSX.TargetedEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (valid) onSave(servings)
  }
  return (
    <main class="screen log-recipe-servings">
      <BackArrow onClick={onBack} />
      <h2 class="screen-headline">{name}</h2>
      <p>This Recipe has no Servings yet. How many does it make?</p>
      <form class="stack" onSubmit={submit}>
        <TextField
          label="Recipe servings"
          inputMode="numeric"
          value={text}
          onInput={(event) => setText(event.currentTarget.value)}
          error={text.trim() !== '' && !valid ? 'Enter a whole number above zero.' : undefined}
        />
        <Button type="submit" variant="filled" disabled={!valid}>
          Save and log
        </Button>
      </form>
    </main>
  )
}
