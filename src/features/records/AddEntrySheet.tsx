import { Sheet } from '../../components/ui/Sheet';
import { Button } from '../../components/ui/primitives';
import { IconChevronRight, IconFolder, IconPlus } from '../../components/ui/icons-ui';
import { Icon } from '../../components/ui/Icon';
import { useSheets } from '../../store/ui';

export function AddEntrySheet() {
  const open = useSheets((s) => s.addEntryOpen);
  const close = useSheets((s) => s.closeAddEntry);
  const openRecordEditor = useSheets((s) => s.openRecordEditor);
  const openCollectionEditor = useSheets((s) => s.openCollectionEditor);

  return (
    <Sheet
      open={open}
      onClose={close}
      footer={
        <Button variant="ghost" block onClick={close}>
          Cancel
        </Button>
      }
    >
      <div className="pb-4 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent text-accent-ink">
          <IconPlus size={26} />
        </span>
        <h2 className="mt-4 text-[22px] font-bold tracking-[-0.02em]">Add new entry</h2>
        <p className="mt-1.5 text-[13.5px] text-ink-2">Record some money, or make a new collection to sort it into.</p>

        <div className="mt-6 space-y-2.5 text-left">
          <Option
            title="Spending record"
            body="Log cash in or cash out"
            onClick={() => openRecordEditor()}
            icon={<Icon name="wallet" size={21} />}
            tone="var(--cash-in)"
          />
          <Option
            title="Collection"
            body="A new category to group records"
            onClick={() => openCollectionEditor()}
            icon={<IconFolder size={21} />}
            tone="var(--cat-1)"
          />
        </div>
      </div>
    </Sheet>
  );
}

function Option({
  title,
  body,
  icon,
  tone,
  onClick,
}: {
  title: string;
  body: string;
  icon: React.ReactNode;
  tone: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3.5 rounded-[18px] border border-line bg-surface-2 p-3.5 text-left transition active:scale-[0.99] hover:bg-surface-3"
    >
      <span
        className="grid size-11 shrink-0 place-items-center rounded-[14px]"
        style={{ color: tone, background: `color-mix(in srgb, ${tone} 15%, transparent)` }}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="mt-0.5 block truncate text-[12.5px] text-ink-2">{body}</span>
      </span>
      <IconChevronRight size={18} className="shrink-0 text-ink-3" />
    </button>
  );
}
