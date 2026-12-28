import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createEvent, findDuplicate, getEvent, updateEvent } from '../lib/events.js';
import { USER_TIME_ZONE, formatDateTime, formatUtcTime, utcToInputs } from '../lib/datetime.js';
import { validateEventForm } from '../lib/validation.js';
import { useToast } from '../context/ToastContext.jsx';
import { Button, ErrorState, PageHeader, Panel, Spinner, TextField } from '../components/ui.jsx';

const EMPTY_FORM = { name: '', date: '', time: '', url: '' };

export default function EventFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [duplicateFound, setDuplicateFound] = useState(false);

  useEffect(() => {
    if (!isEdit) return undefined;
    let active = true;

    setLoading(true);
    getEvent(id).then(({ event, error }) => {
      if (!active) return;
      if (error) {
        setLoadError(error);
      } else if (!event) {
        setLoadError('Event not found. It may have been deleted.');
      } else {
        const { date, time } = utcToInputs(event.starts_at);
        setForm({ name: event.name, date, time, url: event.event_url });
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const validation = useMemo(() => validateEventForm(form), [form]);
  const errors = submitted ? validation.errors : {};

  function setField(field) {
    return (event) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
      setDuplicateFound(false);
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (!validation.valid || saving) return;

    setSaving(true);

    if (!duplicateFound) {
      const { duplicate } = await findDuplicate(validation.value, isEdit ? id : null);
      if (duplicate) {
        setDuplicateFound(true);
        setSaving(false);
        return;
      }
    }

    const { error } = isEdit
      ? await updateEvent(id, validation.value)
      : await createEvent(validation.value);
    setSaving(false);

    if (error) {
      toast.error(error);
      return;
    }

    toast.success(isEdit ? 'Event updated.' : 'Event created.');
    navigate('/events');
  }

  if (loading) return <Spinner />;
  if (loadError) {
    return (
      <>
        <ErrorState message={loadError} />
        <Link to="/events" className="mt-4 inline-block text-primary hover:underline">
          Back to events
        </Link>
      </>
    );
  }

  const startsAt = validation.value?.starts_at;

  return (
    <>
      <PageHeader title={isEdit ? 'Edit event' : 'New event'} />

      <form onSubmit={handleSubmit} noValidate className="max-w-2xl">
        <Panel className="flex flex-col gap-4">
          <TextField
            id="name"
            label="Name"
            required
            maxLength={200}
            value={form.name}
            error={errors.name}
            onChange={setField('name')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="date"
              label="Date"
              type="date"
              required
              value={form.date}
              error={errors.date}
              onChange={setField('date')}
            />
            <TextField
              id="time"
              label="Time"
              type="time"
              required
              value={form.time}
              error={errors.time}
              hint={`Your time zone: ${USER_TIME_ZONE}`}
              onChange={setField('time')}
            />
          </div>

          <TextField
            id="url"
            label="Event link"
            type="url"
            required
            placeholder="https://…"
            value={form.url}
            error={errors.url}
            onChange={setField('url')}
          />

          {startsAt && (
            <p className="rounded-md bg-white/5 px-3 py-2 text-sm text-muted">
              Preview: <strong className="text-text">{formatDateTime(startsAt)}</strong> → saved as{' '}
              {formatUtcTime(startsAt)}
            </p>
          )}

          {validation.warnings.map((warning) => (
            <p key={warning} className="rounded-md border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-sm text-amber-200">
              {warning}
            </p>
          ))}

          {duplicateFound && (
            <p role="alert" className="rounded-md border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-sm text-amber-200">
              An event with the same name and date already exists. Press "Save anyway" to confirm.
            </p>
          )}
        </Panel>

        <div className="mt-6 flex gap-3">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : duplicateFound ? 'Save anyway' : 'Save'}
          </Button>
          <Link
            to="/events"
            className="inline-flex items-center rounded-md border border-white/20 px-4 py-2 text-sm font-semibold text-text hover:bg-white/10"
          >
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
