import { useEffect, useState } from 'react';
import { Sheet } from '../../components/ui/Sheet';
import { Button, Field } from '../../components/ui/primitives';
import { CategoryBadge, Icon } from '../../components/ui/Icon';
import { IconCheck, IconTrash } from '../../components/ui/icons-ui';
import { ICONS } from '../../domain/icons';
import { CAT_COLORS, type CatColor } from '../../domain/types';
import {
  CollectionInUseError,
  createCollection,
  deleteCollection,
  suggestColor,
  updateCollection,
} from '../../data/repo';
import { useMutate, useQuery } from '../../store/db';
import { toast, useSheets } from '../../store/ui';

const MAX_NAME = 28;

export function CollectionEditorSheet() {
  const { open, collection } = useSheets((s) => s.collectionEditor);
  const close = useSheets((s) => s.closeCollectionEditor);
  const mutate = useMutate();

  const nextColour = useQuery((e) => suggestColor(e), [open], 'cat-1' as CatColor);

  const [name, setName] = useState('');
  const [icon, setIcon] = useState('tag');
  const [colour, setColour] = useState<CatColor>('cat-1');
  const [error, setError] = useState<string | null>(null);

  const isEdit = collection != null;

  useEffect(() => {
    if (!open) return;
    setName(collection?.name ?? '');
    setIcon(collection?.icon ?? 'tag');
    setColour(collection?.color ?? nextColour);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, collection]);

  const submit = async () => {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      setError('Give the collection a name.');
      return;
    }
    try {
      if (isEdit) {
        await mutate((e) => updateCollection(e, collection!.id, { name: trimmed, icon, color: colour }));
        toast('Collection updated');
      } else {
        await mutate((e) => createCollection(e, { name: trimmed, icon, color: colour, kind: 'owned' }));
        toast('Collection created');
      }
      close();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const remove = async () => {
    if (!collection) return;
    try {
      await mutate((e) => deleteCollection(e, collection.id));
      toast('Collection deleted');
      close();
    } catch (err) {
      if (err instanceof CollectionInUseError) {
        setError(`${err.message} Move or delete those first.`);
      } else {
        setError((err as Error).message);
      }
    }
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title={isEdit ? 'Edit collection' : 'New collection'}
      maxHeight="92dvh"
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" block onClick={close}>
            Cancel
          </Button>
          <Button block onClick={() => void submit()}>
            {isEdit ? 'Save' : 'Create'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5 pb-4">
        <div className="flex items-center gap-4 rounded-[18px] bg-surface-2 p-4">
          <CategoryBadge icon={icon} color={colour} size={52} />
          <div className="min-w-0">
            <div className="truncate text-[16px] font-bold">{name.trim() || 'Untitled collection'}</div>
            <div className="mt-0.5 text-[12.5px] text-ink-2">
              {isEdit ? (collection!.kind === 'prebuilt' ? 'Built-in' : 'My own') : 'My own'}
            </div>
          </div>
        </div>

        <Field
          label="Name"
          placeholder="e.g. Groceries"
          value={name}
          maxLength={MAX_NAME}
          error={error}
          counter={`${name.length}/${MAX_NAME}`}
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value.slice(0, MAX_NAME));
            setError(null);
          }}
        />

        <section>
          <h3 className="mb-2.5 text-[12.5px] font-semibold uppercase tracking-[0.07em] text-ink-3">Colour</h3>
          <div className="flex flex-wrap gap-2.5">
            {CAT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Colour ${c}`}
                aria-pressed={c === colour}
                onClick={() => setColour(c)}
                className="grid size-11 place-items-center rounded-full border-2 transition active:scale-95"
                style={{
                  background: `color-mix(in srgb, var(--${c}) 18%, transparent)`,
                  borderColor: c === colour ? `var(--${c})` : 'transparent',
                  color: `var(--${c})`,
                }}
              >
                {c === colour ? <IconCheck size={16} /> : <span className="size-4 rounded-full" style={{ background: `var(--${c})` }} />}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2.5 text-[12.5px] font-semibold uppercase tracking-[0.07em] text-ink-3">Icon</h3>
          <div className="grid grid-cols-6 gap-2">
            {ICONS.map((def) => (
              <button
                key={def.key}
                type="button"
                aria-label={def.label}
                title={def.label}
                aria-pressed={def.key === icon}
                onClick={() => setIcon(def.key)}
                className={`grid aspect-square place-items-center rounded-[14px] border transition active:scale-95 ${
                  def.key === icon ? 'border-transparent' : 'border-line bg-surface-2 text-ink-2 hover:text-ink'
                }`}
                style={
                  def.key === icon
                    ? { background: `color-mix(in srgb, var(--${colour}) 16%, transparent)`, color: `var(--${colour})` }
                    : undefined
                }
              >
                <Icon name={def.key} size={19} />
              </button>
            ))}
          </div>
        </section>

        {isEdit && (
          <button
            type="button"
            onClick={() => void remove()}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-line py-3 text-[13.5px] font-semibold transition hover:bg-surface-2"
            style={{ color: 'var(--cash-out)' }}
          >
            <IconTrash size={16} />
            Delete collection
          </button>
        )}
      </div>
    </Sheet>
  );
}
