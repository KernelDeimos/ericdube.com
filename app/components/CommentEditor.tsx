// Markdown comment editor: CodeMirror 6 + a small toolbar + Write/Preview tabs
// (Reddit-style). Progressive enhancement — server-renders a plain <textarea>
// (works with no JS and is the actual form field), then mounts CM6 over it on
// the client. Preview renders through the server (/pages/comment-preview) so it
// is byte-identical to how the comment will display. Images paste or upload via
// the toolbar to /pages/comment-upload and are inserted as Markdown at the cursor.
import { useEffect, useRef, useState } from 'react';
import styles from './CommentEditor.module.css';

type Props = { name?: string; maxLength?: number; placeholder?: string };

export default function CommentEditor({ name = 'body', maxLength, placeholder }: Props) {
  const [value, setValue] = useState('');
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [previewHtml, setPreviewHtml] = useState('');
  const [enhanced, setEnhanced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  // Mount CodeMirror on the client only.
  useEffect(() => {
    let cancelled = false;
    let view: any;
    (async () => {
      const [{ EditorView, basicSetup }, { markdown }, { languages }] = await Promise.all([
        import('codemirror'),
        import('@codemirror/lang-markdown'),
        import('@codemirror/language-data'),
      ]);
      if (cancelled || !hostRef.current) return;
      view = new EditorView({
        parent: hostRef.current,
        doc: valueRef.current,
        extensions: [
          basicSetup,
          markdown({ codeLanguages: languages }),
          EditorView.lineWrapping,
          EditorView.updateListener.of((u: any) => {
            if (u.docChanged) setValue(u.state.doc.toString());
          }),
          EditorView.domEventHandlers({
            paste: (e: ClipboardEvent) => {
              const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'));
              const f = item?.getAsFile();
              if (f) {
                e.preventDefault();
                void upload(f);
                return true;
              }
              return false;
            },
          }),
        ],
      });
      viewRef.current = view;
      setEnhanced(true);
    })();
    return () => {
      cancelled = true;
      view?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function replaceSelection(makeText: (sel: string) => { text: string; selFrom: number; selLen: number }) {
    const v = viewRef.current;
    if (!v) return;
    const { from, to } = v.state.selection.main;
    const sel = v.state.sliceDoc(from, to);
    const { text, selFrom, selLen } = makeText(sel);
    v.dispatch({
      changes: { from, to, insert: text },
      selection: { anchor: from + selFrom, head: from + selFrom + selLen },
    });
    v.focus();
  }
  const wrap = (before: string, after: string) =>
    replaceSelection((sel) => ({ text: before + sel + after, selFrom: before.length, selLen: sel.length }));
  const prefixLine = (prefix: string) =>
    replaceSelection((sel) => {
      const body = sel || 'text';
      return { text: prefix + body, selFrom: prefix.length, selLen: body.length };
    });
  const insert = (text: string) => replaceSelection(() => ({ text, selFrom: text.length, selLen: 0 }));

  async function upload(file: File) {
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const r = await fetch('/pages/comment-upload', { method: 'POST', body: fd });
      const j = (await r.json()) as { markdown?: string; error?: string };
      if (!r.ok || !j.markdown) {
        setErr(j.error || 'Upload failed.');
        return;
      }
      insert(`\n${j.markdown}\n`);
    } catch {
      setErr('Upload failed.');
    } finally {
      setBusy(false);
    }
  }

  async function showPreview() {
    setTab('preview');
    try {
      const fd = new FormData();
      fd.append('body', valueRef.current);
      const r = await fetch('/pages/comment-preview', { method: 'POST', body: fd });
      const j = (await r.json()) as { html?: string };
      setPreviewHtml(j.html || '');
    } catch {
      setPreviewHtml('<p>Preview unavailable.</p>');
    }
  }

  const tools: Array<[string, string, () => void]> = [
    ['B', 'Bold', () => wrap('**', '**')],
    ['i', 'Italic', () => wrap('_', '_')],
    ['“”', 'Quote', () => prefixLine('> ')],
    ['</>', 'Code', () => wrap('`', '`')],
    ['•', 'List', () => prefixLine('- ')],
    ['🔗', 'Link', () => wrap('[', '](https://)')],
    ['🖼', 'Image', () => fileRef.current?.click()],
  ];

  return (
    <div className={styles.editor}>
      <div className={styles.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'write'} className={tab === 'write' ? styles.active : ''} onClick={() => setTab('write')}>
          Write
        </button>
        <button type="button" role="tab" aria-selected={tab === 'preview'} className={tab === 'preview' ? styles.active : ''} onClick={showPreview}>
          Preview
        </button>
      </div>

      {enhanced && tab === 'write' && (
        <div className={styles.toolbar}>
          {tools.map(([label, title, fn]) => (
            <button type="button" key={title} title={title} aria-label={title} onClick={fn}>
              {label}
            </button>
          ))}
          {busy && <span className={styles.busy}>uploading…</span>}
        </div>
      )}

      <div style={{ display: tab === 'write' ? 'block' : 'none' }}>
        <textarea
          name={name}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          rows={5}
          maxLength={maxLength}
          placeholder={placeholder}
          className={styles.textarea}
          style={{ display: enhanced ? 'none' : 'block' }}
        />
        <div ref={hostRef} className={styles.cm} style={{ display: enhanced ? 'block' : 'none' }} />
      </div>

      {tab === 'preview' && (
        <div
          className={styles.preview}
          dangerouslySetInnerHTML={{ __html: previewHtml || '<p class="muted">Nothing to preview yet.</p>' }}
        />
      )}

      {err && <p className={styles.err}>{err}</p>}
      {enhanced && <p className={styles.hint}>Markdown supported. Paste or use 🖼 to add an image.</p>}

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}
