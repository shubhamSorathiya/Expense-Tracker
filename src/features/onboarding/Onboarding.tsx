import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Button, Field } from '../../components/ui/primitives';
import { Icon } from '../../components/ui/Icon';
import { IconCamera, IconCheck } from '../../components/ui/icons-ui';
import { useDb } from '../../store/db';

const PROMISES = [
  'Stored in a SQLite database on this device',
  'No account, no sign-in, no server',
  'Works completely offline',
];

/**
 * First run. Asks for a name only — there is no account to create, because
 * there is nowhere for the data to go.
 */
export function Onboarding() {
  const complete = useDb((s) => s.completeOnboarding);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const pickAvatar = (file: File | undefined) => {
    if (!file || file.size > 3_000_000) return;
    const reader = new FileReader();
    reader.onload = () => setAvatar(String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[520px] flex-col justify-center px-6 py-10 pt-safe">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <span
          className="grid size-16 place-items-center rounded-[22px]"
          style={{ background: 'var(--cash-in-bg)', color: 'var(--cash-in)' }}
        >
          <Icon name="wallet" size={30} />
        </span>

        <h1 className="mt-6 text-[33px] font-bold leading-[1.1] tracking-[-0.03em]">
          Paisa Track
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
          A quiet place to see where your money actually goes.
        </p>

        <ul className="mt-6 space-y-2.5">
          {PROMISES.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-[13.5px] text-ink-2">
              <span
                className="mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full"
                style={{ background: 'var(--cash-in-bg)', color: 'var(--cash-in)' }}
              >
                <IconCheck size={11} />
              </span>
              {p}
            </li>
          ))}
        </ul>

        <div className="mt-9 flex items-end gap-4">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            aria-label="Add a photo"
            className="relative mb-6 grid size-[52px] shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface-2 text-ink-3"
          >
            {avatar ? <img src={avatar} alt="" className="size-full object-cover" /> : <IconCamera size={20} />}
          </button>
          <div className="min-w-0 flex-1">
            <Field
              label="What should we call you?"
              placeholder="Your name"
              value={name}
              maxLength={24}
              autoComplete="given-name"
              hint="Optional — you can change it later."
              onChange={(e) => setName(e.target.value.slice(0, 24))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void complete({ name: name.trim(), avatar });
              }}
            />
          </div>
        </div>

        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => pickAvatar(e.target.files?.[0])}
        />

        <Button size="lg" block className="mt-4" onClick={() => void complete({ name: name.trim(), avatar })}>
          Start tracking
        </Button>
      </motion.div>
    </main>
  );
}
