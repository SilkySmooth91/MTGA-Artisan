import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DECK_FORMATS, createDeck, getDeck, updateDeck } from '../lib/decks.js';
import { parseArenaExport } from '../lib/arena.js';
import { COLOR_ORDER, detectColors } from '../lib/scryfall.js';
import { deckDay, utcToInputs } from '../lib/datetime.js';
import { DECK_TEXT_MAX_LENGTH, validateDeckForm } from '../lib/validation.js';
import { useToast } from '../context/ToastContext.jsx';
import { COLOR_INFO, ColorDot, colorNames } from '../components/DeckColors.jsx';
import { Button, ErrorState, PageHeader, Panel, Spinner, TextField } from '../components/ui.jsx';

const DETECTION_DEBOUNCE_MS = 600;
const FIELD_CLASS =
  'w-full rounded-md border bg-white/5 px-3 py-2 text-sm text-text placeholder:text-muted/60 focus:outline-2 focus:outline-primary';
const WARNING_CLASS = 'rounded-md border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-sm text-amber-200';

// Today on the admin's own calendar.
function today() {
  return utcToInputs(new Date().toISOString()).date;
}

function emptyForm() {
  return {
    name: '',
    author: '',
    format: '',
    wins: '0',
    losses: '0',
    date: today(),
    decklist: '',
  };
}

// Names that determine the deck colors (the sideboard does not count).
function colorLookupKey({ cards }) {
  return [...cards.mainboard, ...cards.companion]
    .map((card) => card.name)
    .sort()
    .join('\n');
}

function ColorChip({ pressed, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition ${
        pressed ? 'border-primary bg-primary/25 text-text' : 'border-white/15 text-muted hover:bg-white/10'
      }`}
    >
      {children}
    </button>
  );
}

export default function DeckFormPage() {
  const { id } = useParams();
  // Remount on route change so no state leaks between decks.
  return <DeckForm key={id ?? 'new'} id={id} />;
}

function DeckForm({ id }) {
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState(emptyForm);
  const [saved, setSaved] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  // null = colors follow Scryfall; an array = chosen by hand (or already saved).
  const [manualColors, setManualColors] = useState(null);
  const [detection, setDetection] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [confirmUnknown, setConfirmUnknown] = useState(false);

  useEffect(() => {
    if (!isEdit) return undefined;
    let active = true;

    getDeck(id).then(({ deck, error }) => {
      if (!active) return;
      if (error) {
        setLoadError(error);
      } else if (!deck) {
        setLoadError('Deck not found. It may have been deleted.');
      } else {
        const values = {
          name: deck.name,
          author: deck.author,
          format: deck.format,
          wins: String(deck.wins),
          losses: String(deck.losses),
          date: deckDay(deck.last_played_at),
          decklist: deck.arena_export,
        };
        setForm(values);
        setSaved({ ...values, lookupKey: colorLookupKey(parseArenaExport(deck.arena_export)) });
        setManualColors(deck.colors);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const validation = useMemo(() => validateDeckForm(form), [form]);
  const decklist = useMemo(() => parseArenaExport(form.decklist), [form.decklist]);
  const lookupKey = useMemo(() => colorLookupKey(decklist), [decklist]);
  const errors = submitted ? validation.errors : {};
  const showDecklistErrors = (submitted || form.decklist.trim() !== '') && decklist.errors.length > 0;

  const needsDetection = Boolean(lookupKey) && (manualColors === null || lookupKey !== saved?.lookupKey);

  useEffect(() => {
    if (!needsDetection) return undefined;
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      let result;
      try {
        result = await detectColors(lookupKey.split('\n'), { signal: controller.signal });
      } catch {
        result = { colors: [], notFound: [], failed: true };
      }
      if (!controller.signal.aborted) setDetection({ ...result, key: lookupKey });
    }, DETECTION_DEBOUNCE_MS);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [lookupKey, needsDetection, attempt]);

  const current = needsDetection && detection?.key === lookupKey ? detection : null;
  const detecting = needsDetection && !current;
  const detected = current && !current.failed ? current.colors : null;
  const colors = manualColors ?? detected ?? [];
  const waitingForColors = manualColors === null && detecting;

  function setField(field) {
    return (event) => {
      const { value } = event.target;
      setForm((currentForm) => ({ ...currentForm, [field]: value }));
    };
  }

  function setDecklist(event) {
    const text = event.target.value;
    const { deckName } = parseArenaExport(text);
    setForm((currentForm) => ({ ...currentForm, decklist: text, name: currentForm.name || deckName }));
    setConfirmUnknown(false);
  }

  function chooseColors(next) {
    setManualColors(next);
    setConfirmUnknown(false);
  }

  function toggleColor(color) {
    chooseColors(COLOR_ORDER.filter((item) => (item === color) !== colors.includes(item)));
  }

  function retryDetection() {
    setDetection(null);
    setAttempt((count) => count + 1);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (!validation.valid || decklist.errors.length > 0 || saving || waitingForColors) return;

    if (manualColors === null) {
      if (!detected) {
        toast.error('Colors could not be detected. Retry or choose them manually.');
        return;
      }
      if (current.notFound.length > 0 && !confirmUnknown) {
        setConfirmUnknown(true);
        return;
      }
    }

    const { name, author, format, wins, losses, last_played_at } = validation.value;
    const values = { name, author, format, colors, wins, losses, cards: decklist.cards, arena_export: decklist.text };
    // An unchanged day is not sent, to keep the stored instant (and so the order on the site).
    if (!saved || form.date !== saved.date) values.last_played_at = last_played_at;

    setSaving(true);
    const { error } = isEdit ? await updateDeck(id, values) : await createDeck(values);
    setSaving(false);

    if (error) {
      toast.error(error);
      return;
    }

    toast.success(isEdit ? 'Deck updated.' : 'Deck created.');
    navigate('/decks');
  }

  if (loading) return <Spinner />;
  if (loadError) {
    return (
      <>
        <ErrorState message={loadError} />
        <Link to="/decks" className="mt-4 inline-block text-primary hover:underline">
          Back to decks
        </Link>
      </>
    );
  }

  const { counts } = decklist;
  const differsFromDetected = manualColors !== null && detected && detected.join() !== manualColors.join();

  return (
    <>
      <PageHeader title={isEdit ? 'Edit deck' : 'New deck'} />

      <form onSubmit={handleSubmit} noValidate className="max-w-2xl">
        <Panel className="flex flex-col gap-4">
          <div>
            <label htmlFor="decklist" className="mb-1 block text-sm font-medium text-text">
              Arena export
            </label>
            <textarea
              id="decklist"
              rows={12}
              spellCheck={false}
              required
              placeholder={'Deck\n4 Lightning Strike (DMU) 137\n…\n\nSideboard\n2 Negate'}
              value={form.decklist}
              onChange={setDecklist}
              aria-invalid={showDecklistErrors}
              aria-describedby="decklist-status"
              className={`${FIELD_CLASS} font-mono ${showDecklistErrors ? 'border-red-500' : 'border-white/15'}`}
            />
            <div id="decklist-status" className="mt-1 text-xs">
              <p className="text-muted">
                Mainboard {counts.mainboard} · Sideboard {counts.sideboard} · Companion {counts.companion}
              </p>
              {showDecklistErrors && (
                <ul className="mt-1 text-red-400">
                  {decklist.errors.slice(0, 5).map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                  {decklist.errors.length > 5 && <li>…and {decklist.errors.length - 5} more.</li>}
                </ul>
              )}
            </div>
          </div>

          <TextField
            id="name"
            label="Name"
            required
            maxLength={DECK_TEXT_MAX_LENGTH}
            value={form.name}
            error={errors.name}
            onChange={setField('name')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="author"
              label="Author"
              required
              maxLength={DECK_TEXT_MAX_LENGTH}
              value={form.author}
              error={errors.author}
              onChange={setField('author')}
            />
            <div>
              <label htmlFor="format" className="mb-1 block text-sm font-medium text-text">
                Format
              </label>
              <select
                id="format"
                required
                value={form.format}
                onChange={setField('format')}
                aria-invalid={Boolean(errors.format)}
                className={`${FIELD_CLASS} ${errors.format ? 'border-red-500' : 'border-white/15'}`}
              >
                <option value="" disabled className="bg-background">
                  Select a format
                </option>
                {DECK_FORMATS.map((format) => (
                  <option key={format.value} value={format.value} className="bg-background">
                    {format.label}
                  </option>
                ))}
              </select>
              {errors.format && <p className="mt-1 text-xs text-red-400">{errors.format}</p>}
            </div>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-text">Colors</legend>
            <div className="flex flex-wrap gap-2">
              {COLOR_ORDER.map((color) => (
                <ColorChip key={color} pressed={colors.includes(color)} onClick={() => toggleColor(color)}>
                  <ColorDot color={color} />
                  {COLOR_INFO[color].label}
                </ColorChip>
              ))}
              <ColorChip
                pressed={colors.length === 0 && (manualColors !== null || detected !== null)}
                onClick={() => chooseColors([])}
              >
                <ColorDot />
                Colorless
              </ColorChip>
            </div>

            <div role="status" className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
              {detecting && <span>Detecting colors with Scryfall…</span>}
              {current?.failed && (
                <>
                  <span className="text-red-400">Scryfall is unreachable: colors were not detected.</span>
                  <Button variant="secondary" className="px-2 py-1 text-xs" onClick={retryDetection}>
                    Retry
                  </Button>
                </>
              )}
              {manualColors === null && detected && <span>Detected from the mainboard and companion.</span>}
              {manualColors !== null && !detecting && !current?.failed && (
                <span>
                  {differsFromDetected
                    ? `The decklist suggests: ${colorNames(detected)}.`
                    : 'Fixed: decklist changes will not overwrite these colors.'}
                </span>
              )}
              {manualColors !== null && (
                <Button variant="secondary" className="px-2 py-1 text-xs" onClick={() => chooseColors(null)}>
                  Use detected colors
                </Button>
              )}
            </div>
            {current?.notFound.length > 0 && (
              <p className={`mt-2 ${WARNING_CLASS}`}>
                Not found on Scryfall: {current.notFound.slice(0, 10).join(', ')}
                {current.notFound.length > 10 && ` and ${current.notFound.length - 10} more`}. Check the names and the
                colors.
              </p>
            )}
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              id="wins"
              label="Wins"
              type="number"
              min="0"
              step="1"
              required
              value={form.wins}
              error={errors.wins}
              onChange={setField('wins')}
            />
            <TextField
              id="losses"
              label="Losses"
              type="number"
              min="0"
              step="1"
              required
              value={form.losses}
              error={errors.losses}
              onChange={setField('losses')}
            />
            <TextField
              id="date"
              label="Last played"
              type="date"
              required
              max={today()}
              value={form.date}
              error={errors.date}
              onChange={setField('date')}
            />
          </div>

          {confirmUnknown && (
            <p role="alert" className={WARNING_CLASS}>
              Some cards were not found, so the colors may be incomplete. Press "Save anyway" to confirm.
            </p>
          )}
        </Panel>

        <div className="mt-6 flex gap-3">
          <Button type="submit" disabled={saving || waitingForColors}>
            {saving ? 'Saving…' : waitingForColors ? 'Detecting colors…' : confirmUnknown ? 'Save anyway' : 'Save'}
          </Button>
          <Link
            to="/decks"
            className="inline-flex items-center rounded-md border border-white/20 px-4 py-2 text-sm font-semibold text-text hover:bg-white/10"
          >
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
