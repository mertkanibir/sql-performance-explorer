import { useEffect, useRef, useState } from 'react';
import { FileUp, X, ArrowRight } from 'lucide-react';
import { MAX_BYTES, parsePlan } from '../lib/plan';
interface Props {
  mode: 'baseline' | 'comparison';
  onClose: () => void;
  onImport: (name: string, input: string) => void;
}
export function ImportDialog({ mode, onClose, onImport }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [input, setInput] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    const opener = document.activeElement;
    const modal = dialog.current;
    modal?.showModal();
    return () => {
      modal?.close();
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);
  const load = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError('File is larger than 2 MB. Choose a smaller plan.');
      return;
    }
    try {
      setInput(await file.text());
      setName(file.name.replace(/\.json$/i, '').slice(0, 80));
      setError('');
    } catch {
      setError('Unable to read this file. Try pasting the JSON instead.');
    }
  };
  return (
    <dialog
      className={dragging ? 'import-dialog drag-ready' : 'import-dialog'}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        setDragging(false);
        if (event.dataTransfer.files.length !== 1) {
          setError('Drop one JSON file at a time.');
          return;
        }
        void load(event.dataTransfer.files[0]);
      }}
      ref={dialog}
      onCancel={onClose}
      aria-labelledby="import-title"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          try {
            parsePlan(input);
            onImport(name.trim() || 'Imported query', input);
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to parse plan.');
          }
        }}
      >
        <div className="dialog-head">
          <div>
            <h2 id="import-title">
              {mode === 'comparison' ? 'Import comparison plan' : 'Import query plan'}
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Close import dialog"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <p className="muted">
          Paste PostgreSQL JSON or drop a file here. Plans stay in this browser.
        </p>
        <label className="field-label" htmlFor="analysis-name">
          Analysis name
        </label>
        <input
          id="analysis-name"
          placeholder="e.g. Orders · before indexing"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
        />
        <div className="textarea-label">
          <label className="field-label" htmlFor="plan-json">
            EXPLAIN JSON
          </label>
          <label className="file-upload">
            <FileUp size={15} /> Upload JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                void load(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        <textarea
          id="plan-json"
          placeholder={'[\n  { "Plan": { "Node Type": "Seq Scan", ... } }\n]'}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            if (error) setError('');
          }}
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? 'import-error' : 'json-help'}
        />
        <p id="json-help" className="input-help">
          Single statement · JSON only · Up to 2 MB
        </p>
        {error ? (
          <p className="form-error" id="import-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="dialog-command">
          <span>Capture a plan</span>
          <code>EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT ...;</code>
          <small>
            ANALYZE executes the statement in your database. PlanScope only reads its output.
          </small>
        </div>
        <div className="dialog-actions">
          <button className="secondary-button" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary-button" type="submit">
            Analyze plan <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </dialog>
  );
}
