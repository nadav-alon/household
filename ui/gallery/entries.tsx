import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import AddIcon from '~icons/material-symbols/add'
import BlockIcon from '~icons/material-symbols/block'
import HomeIcon from '~icons/material-symbols/home'
import SettingsIcon from '~icons/material-symbols/settings'
import TrendingDownIcon from '~icons/material-symbols/trending-down'
import { AlertBanner } from '../src/ui/AlertBanner.tsx'
import { Button } from '../src/ui/Button.tsx'
import { CentredCard } from '../src/ui/CentredCard.tsx'
import { Checkbox } from '../src/ui/Checkbox.tsx'
import { Chip } from '../src/ui/Chip.tsx'
import { ConfirmDialog } from '../src/ui/ConfirmDialog.tsx'
import { Dialog } from '../src/ui/Dialog.tsx'
import { DIALOG_FORM_CLASS, DialogActions } from '../src/ui/DialogActions.tsx'
import { Fab } from '../src/ui/Fab.tsx'
import { FieldError } from '../src/ui/FieldError.tsx'
import { FieldFrame } from '../src/ui/FieldFrame.tsx'
import { FilterChip } from '../src/ui/FilterChip.tsx'
import { Icon } from '../src/ui/Icon.tsx'
import { IconButton } from '../src/ui/IconButton.tsx'
import { ListRow } from '../src/ui/ListRow.tsx'
import { Menu } from '../src/ui/Menu.tsx'
import { ProgressIndicator } from '../src/ui/ProgressIndicator.tsx'
import { SearchBar } from '../src/ui/SearchBar.tsx'
import { SectionHeading } from '../src/ui/SectionHeading.tsx'
import { SegmentedButton } from '../src/ui/SegmentedButton.tsx'
import { Select } from '../src/ui/Select.tsx'
import { SnackbarHost, showSnackbar } from '../src/ui/Snackbar.tsx'
import { Switch } from '../src/ui/Switch.tsx'
import { TextArea } from '../src/ui/TextArea.tsx'
import { TextField } from '../src/ui/TextField.tsx'
import { useUniqueId } from '../src/ui/useUniqueId.ts'
import { UpdateNotice } from '../src/ui/UpdateNotice.tsx'
import { startUpdateWatch } from '../src/ui/updates.ts'
import { Navigation } from '../src/shell/Navigation.tsx'
import { TopAppBar, TopAppBarActions, TopAppBarBack, TopAppBarNavigation } from '../src/shell/TopAppBar.tsx'

const noop = () => {}

/** One labelled state of a component. */
function State({ name, children }: { name: string; children: ComponentChildren }) {
  return (
    <div class="gallery-state">
      <p class="gallery-state__name">{name}</p>
      {children}
    </div>
  )
}

/** A closed dialog opened by a button, since a modal dialog cannot sit in the page beside its twin. */
function Opener({ label, children }: { label: string; children: (open: boolean, close: () => void) => ComponentChildren }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="tonal" onClick={() => setOpen(true)}>
        {label}
      </Button>
      {children(open, () => setOpen(false))}
    </>
  )
}

function DialogForm({ onClose }: { onClose: () => void }) {
  return (
    <form class={DIALOG_FORM_CLASS} method="dialog" onSubmit={onClose}>
      <TextField label="Name" />
      <DialogActions>
        <Button variant="text" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Save</Button>
      </DialogActions>
    </form>
  )
}

const options = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

function SegmentedStates() {
  const [value, setValue] = useState('week')
  const [view, setView] = useState('home')
  return (
    <>
      <SegmentedButton label="Range" options={options} value={value} onChange={setValue} />
      <SegmentedButton
        iconOnly
        label="View"
        options={[
          { value: 'home', label: 'Home', icon: HomeIcon },
          { value: 'settings', label: 'Settings', icon: SettingsIcon },
        ]}
        value={view}
        onChange={setView}
      />
      <SegmentedButton
        iconOnly
        labelled
        label="View, labelled"
        options={[
          { value: 'home', label: 'Home', icon: HomeIcon },
          { value: 'settings', label: 'Settings', icon: SettingsIcon },
        ]}
        value={view}
        onChange={setView}
      />
    </>
  )
}

function SearchStates() {
  const [empty, setEmpty] = useState('')
  const [filled, setFilled] = useState('milk')
  return (
    <>
      <State name="empty">
        <SearchBar label="Search items" value={empty} onChange={setEmpty} />
      </State>
      <State name="with text">
        <SearchBar label="Search items" value={filled} onChange={setFilled} />
      </State>
      <State name="disabled">
        <SearchBar label="Search items" value="" onChange={noop} disabled />
      </State>
    </>
  )
}

function FilterChipStates() {
  const [selected, setSelected] = useState(true)
  const [iconSelected, setIconSelected] = useState(false)
  return (
    <>
      <State name="unselected">
        <FilterChip label="Pantry" selected={false} onToggle={noop} />
      </State>
      <State name="with an icon (toggles)">
        <FilterChip label="Home" selected={iconSelected} onToggle={() => setIconSelected(!iconSelected)} icon={HomeIcon} />
      </State>
      <State name="selected (toggles)">
        <FilterChip label="Fridge" selected={selected} onToggle={() => setSelected(!selected)} />
      </State>
    </>
  )
}

function MenuStates() {
  const [recipe, setRecipe] = useState('Tomato jam')
  return (
    <State name="closed, opens over the content">
      <Menu
        label="Recipe"
        items={['Tomato jam', 'Pesto', 'Ratatouille'].map((label) => ({ label, onSelect: () => setRecipe(label), selected: label === recipe }))}
        trigger={(props) => (
          <Button variant="tonal" {...props}>
            {recipe}
          </Button>
        )}
      />
    </State>
  )
}

/** Hands `UpdateNotice` the newer-build announcement a service worker would give it. */
let announceUpdate: () => void = noop
function UpdateNoticeStates() {
  return (
    <>
      <Button
        variant="tonal"
        onClick={() => {
          startUpdateWatch(({ onNeedRefresh }) => {
            announceUpdate = onNeedRefresh ?? noop
          })
          announceUpdate()
        }}
      >
        Announce a newer build
      </Button>
      <UpdateNotice />
    </>
  )
}

function FieldErrorStates() {
  const id = useUniqueId()
  return (
    <>
      <State name="with an error">
        <FieldError id={id} error="Enter a name" />
      </State>
      <State name="without an error (renders nothing)">
        <FieldError id={`${id}-none`} error={undefined} />
      </State>
    </>
  )
}

function FieldFrameStates() {
  const id = useUniqueId()
  return (
    <>
      <State name="default">
        <FieldFrame controlId={id} label="Label" errorId={`${id}-error`} error={undefined} control={<input id={id} />} />
      </State>
      <State name="with a trailing element">
        <FieldFrame
          controlId={`${id}-trailing`}
          label="Label"
          errorId={`${id}-trailing-error`}
          error={undefined}
          control={<input id={`${id}-trailing`} />}
          trailing={<Icon symbol={SettingsIcon} />}
        />
      </State>
      <State name="error">
        <FieldFrame controlId={`${id}-bad`} label="Label" errorId={`${id}-bad-error`} error="Required" control={<input id={`${id}-bad`} aria-invalid="true" />} />
      </State>
    </>
  )
}

function FullScreenDialog({ open, close }: { open: boolean; close: () => void }) {
  const formId = useUniqueId()
  return (
    <Dialog
      open={open}
      title="Add item"
      variant="full-screen"
      onClose={close}
      confirm={
        <Button variant="text" type="submit" form={formId}>
          Save
        </Button>
      }
    >
      <form id={formId} class={DIALOG_FORM_CLASS} method="dialog" onSubmit={close}>
        <TextField label="Name" />
      </form>
    </Dialog>
  )
}

const destinations = [
  { key: 'home', label: 'Home', icon: HomeIcon, href: '#home' },
  { key: 'settings', label: 'Settings', icon: SettingsIcon, href: '#settings' },
]

/** A box that contains the fixed positioning of the navigation, Fab and snackbar, so each stays inside its panel. */
function Contained({ children }: { children: ComponentChildren }) {
  return <div class="gallery-contained">{children}</div>
}

/** Every `ui/` and `shell/` component, keyed by its export name, showing its variants and its disabled and error states where it has them. */
export const entries: Record<string, () => ComponentChildren> = {
  AlertBanner: () => (
    <>
      <State name="urgent">
        <AlertBanner message="2 urgent Items" />
      </State>
      <State name="urgent, with action and dismiss">
        <AlertBanner message="2 urgent Items" action={{ label: 'Review', onAction: noop }} onDismiss={noop} />
      </State>
      <State name="advisory">
        <AlertBanner tone="advisory" message="Prices were updated" />
      </State>
      <State name="advisory, with link action">
        <AlertBanner tone="advisory" message="Prices were updated" action={{ label: 'See changes', href: '#changes' }} />
      </State>
    </>
  ),
  Button: () => (
    <>
      {(['filled', 'tonal', 'text'] as const).map((variant) => (
        <State name={variant}>
          <Button variant={variant}>Save</Button>
          <Button variant={variant} disabled>
            Save
          </Button>
        </State>
      ))}
      <State name="destructive text">
        <Button variant="text" destructive>
          Delete
        </Button>
        <Button variant="text" destructive disabled>
          Delete
        </Button>
      </State>
    </>
  ),
  CentredCard: () => (
    <CentredCard appName="Household" title="Sign in">
      <TextField label="Email" />
      <Button>Continue</Button>
    </CentredCard>
  ),
  Checkbox: () => (
    <>
      <State name="unchecked">
        <Checkbox label="Organic" />
      </State>
      <State name="checked">
        <Checkbox label="Organic" checked />
      </State>
      <State name="disabled">
        <Checkbox label="Organic" disabled />
        <Checkbox label="Organic" checked disabled />
      </State>
      <State name="without a label">
        <Checkbox aria-label="Select row" />
      </State>
    </>
  ),
  Chip: () => <Chip label="Dairy" dismissLabel="Remove Dairy" onDismiss={noop} />,
  ConfirmDialog: () => (
    <>
      <Opener label="Open">
        {(open, close) => (
          <ConfirmDialog open={open} title="Archive item?" supportingText="It moves to the archive." confirmLabel="Archive" cancelLabel="Cancel" onConfirm={close} onCancel={close} />
        )}
      </Opener>
      <Opener label="Open destructive">
        {(open, close) => (
          <ConfirmDialog open={open} title="Delete item?" supportingText="This cannot be undone." confirmLabel="Delete" cancelLabel="Cancel" destructive onConfirm={close} onCancel={close} />
        )}
      </Opener>
    </>
  ),
  Dialog: () => (
    <>
      <Opener label="Open basic">
        {(open, close) => (
          <Dialog open={open} title="Add item" onClose={close}>
            <DialogForm onClose={close} />
          </Dialog>
        )}
      </Opener>
      <Opener label="Open full-screen">
        {(open, close) => (
          <FullScreenDialog open={open} close={close} />
        )}
      </Opener>
      <Opener label="Open with unsaved edits">
        {(open, close) => (
          <Dialog open={open} title="Edit item" hasUnsavedEdits onClose={close}>
            <DialogForm onClose={close} />
          </Dialog>
        )}
      </Opener>
    </>
  ),
  DialogActions: () => (
    <>
      <State name="actions">
        <DialogActions>
          <Button variant="text">Cancel</Button>
          <Button>Save</Button>
        </DialogActions>
      </State>
      <State name="with a destructive action">
        <DialogActions destructive={<Button variant="text">Delete</Button>}>
          <Button variant="text">Cancel</Button>
          <Button>Save</Button>
        </DialogActions>
      </State>
    </>
  ),
  Fab: () => (
    <>
      <State name="default">
        <Contained>
          <Fab symbol={AddIcon} label="Add item" />
        </Contained>
      </State>
      <State name="extended">
        <Contained>
          <Fab symbol={AddIcon} label="Add item" extended />
        </Contained>
      </State>
      <State name="disabled">
        <Contained>
          <Fab symbol={AddIcon} label="Add item" disabled />
        </Contained>
      </State>
    </>
  ),
  FieldError: () => <FieldErrorStates />,
  FieldFrame: () => <FieldFrameStates />,
  FilterChip: () => <FilterChipStates />,
  Icon: () => (
    <>
      <State name="decorative">
        <Icon symbol={HomeIcon} />
      </State>
      <State name="sized and labelled">
        <Icon symbol={HomeIcon} size="2.5rem" label="Home" />
      </State>
    </>
  ),
  IconButton: () => (
    <>
      <State name="default">
        <IconButton symbol={SettingsIcon} label="Settings" />
      </State>
      <State name="disabled">
        <IconButton symbol={SettingsIcon} label="Settings" disabled />
      </State>
    </>
  ),
  ListRow: () => (
    <>
      <State name="headline only">
        <ul>
          <ListRow headline="Milk" />
        </ul>
      </State>
      <State name="supporting and trailing">
        <ul>
          <ListRow headline="Milk" supporting="Fridge" trailing="2 left" />
        </ul>
      </State>
      <State name="supporting icon">
        <ul>
          <ListRow headline="Milk" supporting="Running low" supportingIcon={TrendingDownIcon} />
        </ul>
      </State>
      <State name="supporting icon, urgent">
        <ul>
          <ListRow headline="Milk" supporting="Out" supportingIcon={BlockIcon} supportingTone="urgent" />
        </ul>
      </State>
      <State name="muted">
        <ul>
          <ListRow headline="Milk" supporting="Fridge" muted />
        </ul>
      </State>
      <State name="activatable">
        <ul>
          <ListRow headline="Milk" supporting="Fridge" onActivate={noop} />
        </ul>
      </State>
      <State name="link">
        <ul>
          <ListRow headline="Milk" supporting="Fridge" href="#milk" onFollow={noop} />
        </ul>
      </State>
      <State name="with a control">
        <ul>
          <ListRow headline="Milk" control={<Checkbox />} />
        </ul>
      </State>
      <State name="stacked trailing">
        <ul>
          <ListRow headline="Milk" supporting="Fridge" trailing={<Button variant="tonal">Restock</Button>} stackTrailing />
        </ul>
      </State>
    </>
  ),
  Menu: () => <MenuStates />,
  Navigation: () => (
    <Contained>
      <Navigation destinations={destinations} active="home" onSelect={noop} />
    </Contained>
  ),
  ProgressIndicator: () => (
    <>
      <State name="linear">
        <ProgressIndicator variant="linear" label="Loading items" />
      </State>
      <State name="linear, determinate">
        <ProgressIndicator variant="linear" label="Protein" value={40} max={100} />
      </State>
      <State name="linear, determinate, over target">
        <ProgressIndicator variant="linear" label="Calories" value={120} max={100} exceeded />
      </State>
      <State name="circular">
        <ProgressIndicator variant="circular" label="Loading items" />
      </State>
    </>
  ),
  SearchBar: () => <SearchStates />,
  SectionHeading: () => (
    <>
      <State name="section (h2)">
        <SectionHeading level={2}>Pantry</SectionHeading>
      </State>
      <State name="subhead (h3)">
        <SectionHeading level={3} subhead>
          Expiring soon
        </SectionHeading>
      </State>
      <State name="element children">
        <SectionHeading level={2}>
          Lunch <span>3</span>
        </SectionHeading>
      </State>
    </>
  ),
  SegmentedButton: () => <SegmentedStates />,
  Select: () => (
    <>
      <State name="default">
        <Select label="Location">
          <option>Fridge</option>
          <option>Pantry</option>
        </Select>
      </State>
      <State name="disabled">
        <Select label="Location" disabled>
          <option>Fridge</option>
        </Select>
      </State>
      <State name="error">
        <Select label="Location" error="Choose a location">
          <option>Fridge</option>
        </Select>
      </State>
    </>
  ),
  SnackbarHost: () => (
    <>
      <Button variant="tonal" onClick={() => showSnackbar({ text: 'Item archived', action: { label: 'Undo', onAction: noop } })}>
        Show a snackbar
      </Button>
      <Contained>
        <SnackbarHost />
      </Contained>
    </>
  ),
  Switch: () => (
    <>
      <State name="off">
        <Switch label="Notifications" />
      </State>
      <State name="on">
        <Switch label="Notifications" checked />
      </State>
      <State name="disabled">
        <Switch label="Notifications" disabled />
        <Switch label="Notifications" checked disabled />
      </State>
    </>
  ),
  TextArea: () => (
    <>
      <State name="default">
        <TextArea label="Notes" />
      </State>
      <State name="filled">
        <TextArea label="Notes" value="Buy the unsalted kind." />
      </State>
      <State name="disabled">
        <TextArea label="Notes" disabled />
      </State>
      <State name="error">
        <TextArea label="Notes" error="Notes are too long" />
      </State>
    </>
  ),
  TextField: () => (
    <>
      <State name="default">
        <TextField label="Name" />
      </State>
      <State name="filled">
        <TextField label="Name" value="Milk" />
      </State>
      <State name="disabled">
        <TextField label="Name" disabled />
      </State>
      <State name="error">
        <TextField label="Name" error="Enter a name" />
      </State>
    </>
  ),
  TopAppBar: () => (
    <TopAppBar title="Items">
      <TopAppBarNavigation>
        <IconButton symbol={HomeIcon} label="Home" />
      </TopAppBarNavigation>
      <TopAppBarActions>
        <IconButton symbol={SettingsIcon} label="Settings" />
      </TopAppBarActions>
    </TopAppBar>
  ),
  TopAppBarActions: () => (
    <TopAppBar title="Items">
      <TopAppBarActions>
        <IconButton symbol={SettingsIcon} label="Settings" />
        <IconButton symbol={AddIcon} label="Add" />
      </TopAppBarActions>
    </TopAppBar>
  ),
  TopAppBarBack: () => (
    <TopAppBar title="Milk">
      <TopAppBarBack onBack={noop} />
    </TopAppBar>
  ),
  TopAppBarNavigation: () => (
    <TopAppBar title="Items">
      <TopAppBarNavigation>
        <IconButton symbol={HomeIcon} label="Home" />
      </TopAppBarNavigation>
    </TopAppBar>
  ),
  UpdateNotice: () => <UpdateNoticeStates />,
}
