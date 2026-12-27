import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { JSX } from 'preact'
import { catalogue, core } from 'data-platform'
import { findItemByName, isLiveReference, ITEM_NAME_TAKEN_MESSAGE, type ItemEdit, type ItemInput, type ItemRecord } from './items.ts'
import { sameName } from './names.ts'
import { findAisleByName, type AisleRecord } from './aisles.ts'
import { findTagByName, type TagRecord } from './tags.ts'
import { validateCategoryDraft, type CategoryDraft, type CategoryRecord, type ValidCategoryDraft } from './categories.ts'
import type { ShopRecord } from './shops.ts'
import { Button } from 'household-ui/ui/Button.tsx'
import { SectionHeading } from 'household-ui/ui/SectionHeading.tsx'
import { IconButton } from 'household-ui/ui/IconButton.tsx'
import { Chip } from 'household-ui/ui/Chip.tsx'
import { Dialog } from 'household-ui/ui/Dialog.tsx'
import { DialogActions } from 'household-ui/ui/DialogActions.tsx'
import { Select } from 'household-ui/ui/Select.tsx'
import { SuggestField, suggestByName } from './SuggestField.tsx'
import { TextField } from 'household-ui/ui/TextField.tsx'
import AddIcon from '~icons/material-symbols/add'
import CloseIcon from '~icons/material-symbols/close'
import './ItemDialog.css'

/** What saving carries: an added Item the `state` it starts at, an edited or restored one only its edit. */
export type ItemSave = (ItemEdit & { state?: undefined }) | (ItemInput & { state: core.State })

export interface ItemDialogProps {
  open: boolean
  /** The Item being edited; without one the dialog adds an Item. */
  item?: ItemRecord
  /** The Item is deleted and saving restores it; its Category and Shop override that are gone then start unset for the Member to choose again. */
  restoring?: boolean
  /** The name an added Item's form opens with; ignored when editing. */
  initialName?: string
  /** The State an added Item's form opens at, `enough` when omitted; ignored when editing. */
  initialState?: core.State
  /** The Category an added Item's form opens with; ignored when editing, and when it names no live Category the select opens empty. */
  initialCategoryId?: catalogue.CategoryId
  /** The scanned Barcode the new Item will carry, shown read-only; ignored when editing. */
  barcode?: core.Barcode
  /** The live Items; a name another of them in the chosen Category has is refused. */
  items: readonly ItemRecord[]
  categories: readonly CategoryRecord[]
  shops: readonly ShopRecord[]
  /** The live Tags; an id on the Item that names none of them is a deleted Tag and shows no chip. */
  tags: readonly TagRecord[]
  /** The live Aisles; an id on the Item that names none of them is a deleted Aisle and shows no chip. */
  aisles: readonly AisleRecord[]
  /** Creates a Category and resolves with its id; called only when the Item is saved, and a rejection is shown in the dialog. */
  onCreateCategory: (name: string, defaultShopId: catalogue.ShopId) => Promise<catalogue.CategoryId>
  /** Creates a Tag named `name` and resolves with its id; called only when the Item is saved, and a rejection is shown under the Tags field and keeps the dialog open. */
  onCreateTag: (name: string) => Promise<catalogue.TagId>
  /** Creates an Aisle named `name` and resolves with its id; called only when the Item is saved, and a rejection is shown in the dialog. */
  onCreateAisle: (name: string) => Promise<catalogue.AisleId>
  /**
   * Called with the validated fields, and the Item's Barcodes the Member removed, when they save; a rejection
   * is shown in the dialog and keeps it open. Only an added Item carries the `state` it starts at.
   * `createdCategory` is the Item's Category when this dialog created it: passed by the save that created it, and by a
   * retry only while `categories` as the caller last rendered it lacks it.
   */
  onSave: (input: ItemSave, createdCategory?: Pick<CategoryRecord, 'id' | 'defaultShopId'>) => Promise<void>
  /**
   * Called when they delete the Item being edited, just before the dialog closes; the Delete button shows only when
   * editing and this is given, so a dialog restoring a deleted Item omits it.
   */
  onDelete?: (item: ItemRecord) => void
  onClose: () => void
}

/** The form's id, so the full-screen header's Save button can submit it from outside. */
const ITEM_FORM_ID = 'item-form'
const NO_SHOP_OVERRIDE = ''
/** The Category picker's value for "+ New Category"; never a Category id. */
const NEW_CATEGORY = '+new'
/** The Category picker's value for the Category the Member defined in the prompt, which is created on save; never a Category id. */
const PENDING_CATEGORY = '+pending'

interface ItemFormValues {
  name: string
  brandNote: string
  categoryId: string
  necessity: string
  shopId: string
  /** The State an added Item starts at, always seeded `enough`; unused when editing. */
  state: core.State
}

type ItemFormErrors = Partial<Record<'name' | 'categoryId' | 'necessity', string>>

/** The fields that can carry an error, in form order. */
const ERROR_FIELDS = ['name', 'categoryId', 'necessity'] as const

function isErrorField(field: string): field is keyof ItemFormErrors {
  return (ERROR_FIELDS as readonly string[]).includes(field)
}

/** The first field with an error, in form order. */
function firstErrorField(errors: ItemFormErrors): keyof ItemFormErrors | undefined {
  return ERROR_FIELDS.find((field) => errors[field] !== undefined)
}

/** The validated fields and the Item's Category: the id of an existing one, or `pendingCategory`, one still to create. */
function parseItemFormValues(values: ItemFormValues, pendingCategory: ValidCategoryDraft | null): { input: Omit<ItemInput, 'categoryId'>; category: catalogue.CategoryId | ValidCategoryDraft } | { errors: ItemFormErrors } {
  const trimmedName = values.name.trim()
  const necessity = catalogue.necessitySchema.safeParse(values.necessity)
  const category = pendingCategory ?? (catalogue.isCategoryId(values.categoryId) ? values.categoryId : undefined)
  const errors: ItemFormErrors = {}
  if (trimmedName.length === 0) errors.name = 'An Item needs a name.'
  if (category === undefined) errors.categoryId = 'Choose a Category.'
  if (!necessity.success) errors.necessity = 'Choose a Necessity.'
  // Narrows `category` and `necessity`; `errors` is non-empty whenever either is missing.
  if (Object.keys(errors).length > 0 || category === undefined || !necessity.success) return { errors }
  const trimmedBrandNote = values.brandNote.trim()
  return {
    input: {
      name: trimmedName,
      brandNote: trimmedBrandNote.length === 0 ? undefined : trimmedBrandNote,
      necessity: necessity.data,
      shopId: catalogue.isShopId(values.shopId) ? values.shopId : undefined,
    },
    category,
  }
}

/** What the dialog is doing: adding a new Item, editing one, or restoring a deleted one. */
type ItemDialogMode = 'add' | 'edit' | 'restore'

function itemDialogMode(item: ItemDialogProps['item'], restoring: ItemDialogProps['restoring']): ItemDialogMode {
  if (restoring) return 'restore'
  return item ? 'edit' : 'add'
}

const TITLES: Record<ItemDialogMode, string> = { add: 'Add Item', edit: 'Edit Item', restore: 'Restore Item' }

/** What confirms the dialog: Add for a new Item, Save when editing or restoring one. */
function confirmLabel(mode: ItemDialogMode): string {
  return mode === 'add' ? 'Add' : 'Save'
}

/** The form for an Item's name, brand note, Category, Necessity, Shop override and Tags, plus its State when adding, plus its Barcodes when editing or, when adding from a scan, the pending `barcode` shown read-only, in a dialog that starts from `item`, or empty, on each open. */
export function ItemDialog({ open, item, restoring, initialName, initialState, initialCategoryId, barcode, items, categories, shops, tags, aisles, onCreateCategory, onCreateTag, onCreateAisle, onSave, onDelete, onClose }: ItemDialogProps) {
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false)
  const mode = itemDialogMode(item, restoring)
  return (
    <Dialog
      open={open}
      class="item-dialog"
      variant="full-screen"
      confirm={
        <Button variant="text" type="submit" form={ITEM_FORM_ID}>
          {confirmLabel(mode)}
        </Button>
      }
      focusTitle={mode === 'edit'}
      title={TITLES[mode]}
      onClose={onClose}
      hasUnsavedEdits={hasUnsavedEdits}
    >
      {(close) =>
        open && (
          <ItemForm
            item={item}
            restoring={restoring}
            initialName={initialName}
            initialState={initialState}
            initialCategoryId={initialCategoryId}
            barcode={barcode}
            items={items}
            categories={categories}
            shops={shops}
            tags={tags}
            aisles={aisles}
            onCreateCategory={onCreateCategory}
            onCreateTag={onCreateTag}
            onCreateAisle={onCreateAisle}
            onSave={onSave}
            onDelete={onDelete}
            onClose={onClose}
            onCancel={close}
            onUnsavedEditsChange={setHasUnsavedEdits}
          />
        )
      }
    </Dialog>
  )
}

function openingValues({ item, restoring, categories, shops, initialName, initialState, initialCategoryId }: Pick<ItemDialogProps, 'item' | 'restoring' | 'categories' | 'shops' | 'initialName' | 'initialState' | 'initialCategoryId'>): ItemFormValues {
  return {
    name: item?.name ?? initialName ?? '',
    brandNote: item?.brandNote ?? '',
    categoryId: openingCategoryId({ item, restoring, categories, initialCategoryId }),
    necessity: item?.necessity ?? '',
    state: initialState ?? 'enough',
    shopId: restoring && !isLiveReference(shops, item?.shopId) ? NO_SHOP_OVERRIDE : (item?.shopId ?? NO_SHOP_OVERRIDE),
  }
}

/** Add opens on the prefilled Category when it is live, Edit on the Item's own, and Restore on it unless it has since gone. */
function openingCategoryId({ item, restoring, categories, initialCategoryId }: Pick<ItemDialogProps, 'item' | 'restoring' | 'categories' | 'initialCategoryId'>): ItemFormValues['categoryId'] {
  if (item === undefined) return initialCategoryId !== undefined && isLiveReference(categories, initialCategoryId) ? initialCategoryId : ''
  return restoring && !isLiveReference(categories, item.categoryId) ? '' : item.categoryId
}

function withTag(ids: catalogue.TagId[], id: catalogue.TagId): catalogue.TagId[] {
  return ids.includes(id) ? ids : [...ids, id]
}

/** `names` with `name` added, unless one of them already names the same Tag. Throws on a name no Tag can have. */
function withPendingTagName(names: string[], name: string): string[] {
  const key = catalogue.tagNameKey(name)
  return names.some((pending) => catalogue.tagNameKey(pending) === key) ? names : [...names, name]
}

function sameTagIds(a: catalogue.TagId[], b: catalogue.TagId[]) {
  return a.length === b.length && a.every((id) => b.includes(id))
}

interface ItemFormProps extends Omit<ItemDialogProps, 'open'> {
  /** The dialog's guarded close, for Cancel: asks "Discard changes?" over unsaved edits, where `onClose` does not. */
  onCancel: () => void
  /** Called with whether the form differs from how it opened; false again once it unmounts. */
  onUnsavedEditsChange: (hasUnsavedEdits: boolean) => void
}

function ItemForm({ item, restoring, initialName, initialState, initialCategoryId, barcode, items, categories, shops, tags, aisles, onCreateCategory, onCreateTag, onCreateAisle, onSave, onDelete, onClose, onCancel, onUnsavedEditsChange }: ItemFormProps) {
  const mode = itemDialogMode(item, restoring)
  const [opening] = useState(() => openingValues({ item, restoring, categories, shops, initialName, initialState, initialCategoryId }))
  const [values, setValues] = useState<ItemFormValues>(opening)
  const [errors, setErrors] = useState<ItemFormErrors>({})
  const formRef = useRef<HTMLFormElement>(null)
  /** Every Tag id the Item carries, including those of deleted Tags, which have no chip but come back with their Tag. */
  const [tagIds, setTagIds] = useState<catalogue.TagId[]>(item?.tagIds ?? [])
  /** The names of Tags the Member added that no live Tag has; they are created only when the Item is saved, so discarding leaves none behind. */
  const [pendingTagNames, setPendingTagNames] = useState<string[]>([])
  const [tagName, setTagName] = useState('')
  const [tagError, setTagError] = useState<string | null>(null)
  /** The one Aisle the Item sits in, a deleted one included: it has no chip but comes back with its Aisle. */
  const [aisleId, setAisleId] = useState<catalogue.AisleId | null>(item?.aisleId ?? null)
  /** What the Member has typed into the Aisle field; null while they have not, when the field shows the chosen Aisle's name. */
  const [aisleText, setAisleText] = useState<string | null>(null)
  /** The name of an Aisle the Member set that no live Aisle has; it is created only when the Item is saved, so discarding leaves none behind. It replaces `aisleId` until cleared. */
  const [pendingAisleName, setPendingAisleName] = useState<string | null>(null)
  const [aisleError, setAisleError] = useState<string | null>(null)
  const [removedBarcodes, setRemovedBarcodes] = useState<core.Barcode[]>([])
  const [saveError, setSaveError] = useState<string | null>(null)
  /** Why the prompt's last submit failed, and the prompt field it belongs to. */
  const [categoryError, setCategoryError] = useState<{ field: keyof CategoryDraft; message: string } | null>(null)
  /** The Category the Member defined in the prompt, created only when the Item is saved so discarding leaves none behind; it is the Item's Category until another is chosen. */
  const [pendingCategory, setPendingCategory] = useState<ValidCategoryDraft | null>(null)
  /** A Category this dialog has already created, kept for when the save around it failed and the live list has yet to deliver it; dropped if it is delivered and then deleted. */
  const [createdByDialog, setCreatedByDialog] = useState<Pick<CategoryRecord, 'id' | 'name' | 'defaultShopId'> | null>(null)
  /** The id of the dialog-created Category once `categories` has listed it, which tells a deleted one from one still on its way. */
  const deliveredCategoryId = useRef<catalogue.CategoryId | null>(null)
  /** The "+ New Category" prompt: `null` while it is closed. */
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft | null>(null)

  useLayoutEffect(() => {
    if (createdByDialog === null) return
    const { id } = createdByDialog
    if (isLiveReference(categories, id)) {
      deliveredCategoryId.current = id
    } else if (deliveredCategoryId.current === id) {
      setCreatedByDialog(null)
      setValues((current) => (current.categoryId === id ? { ...current, categoryId: '' } : current))
    }
  }, [categories, createdByDialog])

  /** Sets a field, and drops its shown error once the new value is valid, without waiting for the next Save. */
  function set(field: Exclude<keyof ItemFormValues, 'state'>, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    // A name is taken only within a Category, so choosing another one withdraws that refusal; Save checks again.
    if (field === 'categoryId') setErrors(({ name, ...rest }) => (name === undefined || name === ITEM_NAME_TAKEN_MESSAGE ? rest : { name, ...rest }))
    if (!isErrorField(field)) return
    // Decided on the errors as they are when the update runs, not on this render's copy.
    setErrors((current) => {
      if (!(field in current)) return current
      const result = parseItemFormValues({ ...values, [field]: value }, pendingCategory)
      if ('errors' in result && field in result.errors) return current
      const { [field]: _cleared, ...rest } = current
      return rest
    })
  }

  const keptBarcodes = (item?.barcodes ?? []).filter((barcode) => !removedBarcodes.includes(barcode))

  function handleCategoryChange(event: JSX.TargetedEvent<HTMLSelectElement>) {
    const { value } = event.currentTarget
    if (value === PENDING_CATEGORY) return
    if (value === NEW_CATEGORY) {
      setCategoryDraft((current) => current ?? pendingCategory ?? { name: '', shopId: '' })
      // Picking "+ New Category" is the answer to "Choose a Category.", so the error goes while the prompt is open.
      setErrors(({ categoryId: _cleared, ...rest }) => rest)
    } else {
      setPendingCategory(null)
      set('categoryId', value)
      closeCategoryPrompt()
    }
  }

  /** Updates one field of the prompt's draft, and drops the shown error for that field once the field itself is valid, without waiting for the next Create Category. */
  function editCategoryDraft(field: keyof CategoryDraft, value: string) {
    const next = { name: '', shopId: '', ...categoryDraft, [field]: value }
    setCategoryDraft(next)
    // Decided on the error as it is when the update runs, like `set`: not on this render's copy.
    setCategoryError((current) => {
      if (current?.field !== field) return current
      const valid = field === 'name' ? next.name.trim() !== '' : shops.some((shop) => shop.id === next.shopId)
      return valid ? null : current
    })
  }

  function closeCategoryPrompt() {
    setCategoryDraft(null)
    setCategoryError(null)
  }

  /** Enter in the prompt's fields creates the Category instead of submitting the Item form around it. */
  function handleCategoryPromptKeyDown(event: JSX.TargetedKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' || event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    handleCreateCategory()
  }

  /** Holds the prompt's Category as the Item's, to be created on save. */
  function handleCreateCategory() {
    if (categoryDraft === null) return
    const valid = validateCategoryDraft(categoryDraft, shops)
    if ('error' in valid) return setCategoryError({ field: valid.field, message: valid.error })
    setPendingCategory(valid)
    set('categoryId', '')
    setErrors(({ categoryId: _cleared, ...rest }) => rest)
    closeCategoryPrompt()
  }

  /** Attaches the Tag `id` and empties the Tags field. */
  function attachTag(id: catalogue.TagId) {
    setTagIds((current) => withTag(current, id))
    setTagName('')
    setTagError(null)
  }

  /** The id of the live Tag named `name`, creating it when there is none. */
  async function resolveTag(name: string): Promise<catalogue.TagId> {
    return findTagByName(tags, name)?.id ?? (await onCreateTag(name))
  }

  function showTagError(err: unknown) {
    setTagError(err instanceof Error ? err.message : 'Could not add Tag')
  }

  /** Shows why a Tag could not be saved under the Tags field, and moves focus there. */
  function rejectTagOnSave(err: unknown) {
    showTagError(err)
    formRef.current?.querySelector<HTMLElement>('[name="tags"]')?.focus()
  }

  /** Attaches the live Tag named `tagName`, ignoring case and surrounding spaces; with none, holds the name to create on save. */
  function handleAddTag() {
    const name = tagName.trim()
    if (name === '') return
    setTagError(null)
    try {
      const existing = findTagByName(tags, name)
      if (existing !== undefined) return attachTag(existing.id)
      setPendingTagNames((current) => withPendingTagName(current, name))
      setTagName('')
    } catch (err) {
      showTagError(err)
    }
  }

  /** Enter in the Tags field attaches the Tag instead of submitting the Item form around it. */
  function handleTagKeyDown(event: JSX.TargetedKeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    handleAddTag()
  }

  /** Sets the Item's Aisle to `id` and has the field show its name. */
  function chooseAisle(id: catalogue.AisleId | null) {
    setAisleId(id)
    setPendingAisleName(null)
    setAisleText(null)
    setAisleError(null)
  }

  /** The id of the live Aisle named `name`, creating it when there is none. */
  async function resolveAisle(name: string): Promise<catalogue.AisleId> {
    return findAisleByName(aisles, name)?.id ?? (await onCreateAisle(name))
  }

  /** Sets the Item's Aisle to the live Aisle named `aisleText`, ignoring case and surrounding spaces; with none, holds the name to create on save. It replaces any Aisle the Item had. */
  function handleSetAisle() {
    if (typedAisle === '') return
    setAisleError(null)
    try {
      const existing = findAisleByName(aisles, typedAisle)
      if (existing !== undefined) return chooseAisle(existing.id)
      setAisleId(null)
      setPendingAisleName(typedAisle)
      setAisleText(null)
    } catch (err) {
      setAisleError(err instanceof Error ? err.message : 'Could not set Aisle')
    }
  }

  /** Enter in the Aisle field sets the Aisle instead of submitting the Item form around it. */
  function handleAisleKeyDown(event: JSX.TargetedKeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    handleSetAisle()
  }

  /** Moves focus to the form control named `field`. */
  function focusField(field: keyof ItemFormErrors | undefined) {
    if (field === undefined) return
    formRef.current?.querySelector<HTMLElement>(`[name="${field}"]`)?.focus()
  }

  async function handleSubmit(event: JSX.TargetedEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = parseItemFormValues(values, pendingCategory)
    if ('errors' in result) {
      setErrors(result.errors)
      focusField(firstErrorField(result.errors))
      return
    }
    const { category } = result
    // A Category still to be created holds no Items, so no name is taken in it.
    if (typeof category === 'string') {
      // An edit that leaves the name and Category as they are is not checked: another Item sharing them must not block it.
      const nameKept = item !== undefined && !restoring && item.categoryId === category && sameName(item.name, result.input.name)
      const taken = nameKept ? undefined : findItemByName(items, category, result.input.name)
      if (taken !== undefined && taken.id !== item?.id) {
        setErrors({ name: ITEM_NAME_TAKEN_MESSAGE })
        focusField('name')
        return
      }
    }
    setErrors({})
    setSaveError(null)
    try {
      // Aisle text typed but never confirmed is resolved now, so Save keeps what the field shows.
      const wantedAisle = typedAisle === '' ? pendingAisleName : typedAisle
      // A Tag typed but never added is attached too. Every Tag name is checked before anything is created,
      // so one no Tag can have leaves nothing behind.
      const typedTag = tagName.trim()
      let wantedTagNames: string[]
      try {
        wantedTagNames = typedTag === '' ? pendingTagNames : withPendingTagName(pendingTagNames, typedTag)
        for (const name of wantedTagNames) findTagByName(tags, name)
      } catch (err) {
        return rejectTagOnSave(err)
      }
      const savedAisleId = wantedAisle === null ? aisleId : await resolveAisle(wantedAisle)
      let savedTagIds = tagIds
      try {
        for (const name of wantedTagNames) savedTagIds = withTag(savedTagIds, await resolveTag(name))
      } catch (err) {
        return rejectTagOnSave(err)
      }
      let categoryId: catalogue.CategoryId
      let createdCategory: Pick<CategoryRecord, 'id' | 'defaultShopId'> | undefined
      if (typeof category === 'string') {
        categoryId = category
        if (createdByDialog?.id === category && !isLiveReference(categories, category)) createdCategory = createdByDialog
      } else {
        categoryId = await onCreateCategory(category.name, category.shopId)
        createdCategory = { id: categoryId, defaultShopId: category.shopId }
        // It exists now, whatever becomes of the Item: choose it by id, so that a retry does not create it again.
        setCreatedByDialog({ id: categoryId, name: category.name, defaultShopId: category.shopId })
        setPendingCategory(null)
        setValues((current) => ({ ...current, categoryId }))
      }
      const edited = { ...result.input, categoryId, tagIds: savedTagIds, ...(savedAisleId !== (item?.aisleId ?? null) ? { aisleId: savedAisleId } : {}) }
      const input = removedBarcodes.length > 0 ? { ...edited, removedBarcodes } : edited
      await onSave(item ? input : { ...input, state: values.state }, createdCategory)
      onClose()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save Item')
    }
  }

  function handleDelete() {
    if (!item || !onDelete) return
    onDelete(item)
    onClose()
  }

  const hasUnsavedEdits =
    (Object.keys(opening) as (keyof ItemFormValues)[]).some((field) => values[field] !== opening[field]) ||
    !sameTagIds(tagIds, item?.tagIds ?? []) ||
    pendingTagNames.length > 0 ||
    tagName !== '' ||
    aisleId !== (item?.aisleId ?? null) ||
    pendingAisleName !== null ||
    aisleText !== null ||
    removedBarcodes.length > 0 ||
    pendingCategory !== null ||
    categoryDraft !== null
  useLayoutEffect(() => {
    onUnsavedEditsChange(hasUnsavedEdits)
    return () => onUnsavedEditsChange(false)
  }, [hasUnsavedEdits, onUnsavedEditsChange])

  const attachedTags = tags.filter((tag) => tagIds.includes(tag.id))
  const tagSuggestions = suggestByName(
    tags.filter((tag) => !tagIds.includes(tag.id)),
    tagName,
  )
  const typedAisle = (aisleText ?? '').trim()
  const currentAisle = aisles.find((aisle) => aisle.id === aisleId)
  const aisleFieldValue = aisleText ?? pendingAisleName ?? currentAisle?.name ?? ''
  const aisleSuggestions = suggestByName(aisles, typedAisle)

  return (
    <form id={ITEM_FORM_ID} ref={formRef} class="item-form" onSubmit={handleSubmit}>
      <div class="item-form__body">
        {saveError !== null && <p role="alert">{saveError}</p>}
        <TextField autoFocus={mode !== 'edit'} name="name" label="Name" error={errors.name} value={values.name} onInput={(event) => set('name', event.currentTarget.value)} />
        <TextField
          label="Brand note"
          value={values.brandNote}
          onInput={(event) => set('brandNote', event.currentTarget.value)}
        />
        <Select name="categoryId" label="Category" error={errors.categoryId} value={categoryDraft !== null ? NEW_CATEGORY : pendingCategory !== null ? PENDING_CATEGORY : values.categoryId} onChange={handleCategoryChange}>
          <option value="">Choose a Category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
          {createdByDialog !== null && !isLiveReference(categories, createdByDialog.id) && (
            <option value={createdByDialog.id}>{createdByDialog.name}</option>
          )}
          {pendingCategory !== null && <option value={PENDING_CATEGORY}>{pendingCategory.name}</option>}
          <option value={NEW_CATEGORY}>+ New Category</option>
        </Select>
        {categoryDraft !== null && (
          <div class="item-form__group" onKeyDown={handleCategoryPromptKeyDown}>
            <TextField
              label="New Category name"
              error={categoryError?.field === 'name' ? categoryError.message : undefined}
              value={categoryDraft.name}
              onInput={(event) => editCategoryDraft('name', event.currentTarget.value)}
            />
            {shops.length === 0 ? (
              <p>Add a Shop in Settings before adding a Category.</p>
            ) : (
              <Select
                label="Default Shop"
                error={categoryError?.field === 'shopId' ? categoryError.message : undefined}
                value={categoryDraft.shopId}
                onChange={(event) => editCategoryDraft('shopId', event.currentTarget.value)}
              >
                <option value="" disabled>
                  Choose a Shop
                </option>
                {shops.map((shop) => (
                  <option key={shop.id} value={shop.id}>
                    {shop.name}
                  </option>
                ))}
              </Select>
            )}
            <div class="item-form__prompt-actions">
              <Button variant="text" onClick={closeCategoryPrompt}>
                Cancel new Category
              </Button>
              <Button onClick={handleCreateCategory}>Create Category</Button>
            </div>
          </div>
        )}
        <Select name="necessity" label="Necessity" error={errors.necessity} value={values.necessity} onChange={(event) => set('necessity', event.currentTarget.value)}>
          <option value="">Choose a Necessity</option>
          {catalogue.necessitySchema.options.map((necessity) => (
            <option key={necessity} value={necessity}>
              {necessity}
            </option>
          ))}
        </Select>
        {!item && (
          <Select
            label="State"
            value={values.state}
            onChange={(event) => setValues((current) => ({ ...current, state: core.stateSchema.parse(event.currentTarget.value) }))}
          >
            {core.stateSchema.options.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </Select>
        )}
        <Select label="Shop override" value={values.shopId} onChange={(event) => set('shopId', event.currentTarget.value)}>
          <option value={NO_SHOP_OVERRIDE}>Use Category default</option>
          {shops.map((shop) => (
            <option key={shop.id} value={shop.id}>
              {shop.name}
            </option>
          ))}
        </Select>
        <SuggestField
          name="tags"
          label="Tags"
          error={tagError ?? undefined}
          value={tagName}
          onInput={(value) => {
            setTagName(value)
            setTagError(null)
          }}
          onKeyDown={handleTagKeyDown}
          suggestions={tagSuggestions}
          onChoose={(tag) => attachTag(tag.id)}
          trailing={<IconButton symbol={AddIcon} label="Add Tag" disabled={tagName.trim() === ''} onClick={handleAddTag} />}
        />
        {(attachedTags.length > 0 || pendingTagNames.length > 0) && (
          <div class="item-form__chips">
            {attachedTags.map((tag) => (
              <Chip
                key={tag.id}
                label={tag.name}
                dismissLabel={`Remove Tag ${tag.name}`}
                onDismiss={() => setTagIds((current) => current.filter((id) => id !== tag.id))}
              />
            ))}
            {pendingTagNames.map((name) => (
              <Chip
                key={`pending:${name}`}
                label={name}
                dismissLabel={`Remove Tag ${name}`}
                onDismiss={() => setPendingTagNames((current) => current.filter((pending) => pending !== name))}
              />
            ))}
          </div>
        )}
        <SuggestField
          label="Aisle"
          error={aisleError ?? undefined}
          value={aisleFieldValue}
          onInput={(value) => {
            if (value.trim() === '') {
              chooseAisle(null)
              return
            }
            setAisleText(value)
            setAisleError(null)
          }}
          onKeyDown={handleAisleKeyDown}
          suggestions={aisleSuggestions}
          onChoose={(aisle) => chooseAisle(aisle.id)}
          trailing={
            <>
              {typedAisle !== '' && <IconButton symbol={AddIcon} label="Set Aisle" onClick={handleSetAisle} />}
              {aisleFieldValue !== '' && <IconButton symbol={CloseIcon} label="Clear Aisle" onClick={() => chooseAisle(null)} />}
            </>
          }
        />
        {!item && barcode !== undefined && <TextField label="Barcode" readOnly value={barcode} />}
        {keptBarcodes.length > 0 && (
          <section aria-labelledby="item-barcodes-heading">
            <div id="item-barcodes-heading">
              <SectionHeading level={3}>Barcodes</SectionHeading>
            </div>
            <ul className="item-form__barcodes">
              {keptBarcodes.map((barcode) => (
                <li key={barcode} className="item-form__barcode">
                  <span className="item-form__barcode-value">{barcode}</span>
                  <IconButton
                    symbol={CloseIcon}
                    label={`Remove barcode ${barcode}`}
                    onClick={() => setRemovedBarcodes((current) => [...current, barcode])}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <DialogActions
        destructive={
          item && onDelete ? (
            <Button variant="text" onClick={handleDelete}>
              Delete
            </Button>
          ) : undefined
        }
      >
        <Button variant="text" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="text" type="submit">{confirmLabel(mode)}</Button>
      </DialogActions>
    </form>
  )
}
