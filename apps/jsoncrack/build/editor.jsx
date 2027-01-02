// Webpack substitutes this wrapper for the full editor's TextEditor import.
// Both this wrapper and the unchanged editor use the same upstream file store.
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Group, Modal, Paper, Select, Stack, Text, TextInput } from '@mantine/core';
import TextEditor from './src/features/editor/TextEditor';
import useFile from './src/store/useFile';
import { emptyUI, useHolmUI } from './holm-ui';
import styles from './holm-editor.module.css';

const PENDING_DRAFT = 'jsoncrack.holm.pendingDraft';
const MAX_BYTES = 256 * 1024;

function readPending(key) {
  if (!key) return null;
  try {
    const draft = JSON.parse(sessionStorage.getItem(PENDING_DRAFT));
    return draft?.key === key ? draft : null;
  } catch { return null; }
}

function editorFields() {
  const editor = useFile.getState();
  return { contents: editor.getContents(), format: editor.getFormat() };
}

function markSaved(saved) {
  const { contents, format } = editorFields();
  if (contents === saved.contents && format === saved.format) useFile.getState().setHasChanges(false);
}

async function showInEditor({ contents, format }) {
  const editor = useFile.getState();
  if (contents === '') {
    editor.clear();
    useFile.setState({ format, error: null, hasChanges: false });
  } else await editor.setContents({ contents, format, hasChanges: false });
}

function documentURL(id) {
  const url = new URL('/editor', location.origin);
  if (id) url.searchParams.set('doc', id);
  return url;
}
const endpoint = id => '/api/documents/' + encodeURIComponent(id);

async function request(path, { method = 'GET', member, data } = {}) {
  const headers = { Accept: 'application/json' };
  if (member) headers['X-JSON-Crack-Member'] = member;
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const error = new Error(result?.message || 'Holm could not complete the request.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export default function HolmEditor() {
  const panelOpen = useRef(false);
  const nameField = useRef(null);
  const working = useRef(false);
  const currentDoc = useRef(null);
  const [account, setAccount] = useState(null);
  const [doc, setDoc] = useState(null);
  const [title, setTitle] = useState('');
  const [library, setLibrary] = useState([]);
  const [panel, setPanel] = useState('save');
  const [opened, setOpened] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saveOnSignIn, setSaveOnSignIn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [autosaveError, setAutosaveError] = useState(null);
  const [autosaving, setAutosaving] = useState(false);
  const contents = useFile(state => state.contents);
  const format = useFile(state => state.format);
  const member = account?.member;
  const dirty = Boolean(doc && (doc.contents !== contents || doc.format !== format));
  const saveStatus = autosaveError ? `Not saved: ${autosaveError.message}`
    : dirty || autosaving ? 'Saving…' : 'Saved to Holm.';

  function beginWork() {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    return true;
  }

  function endWork() {
    working.current = false;
    setBusy(false);
  }

  function select(next) {
    currentDoc.current = next;
    setDoc(next);
    setTitle(next?.title || '');
    setAutosaveError(null);
    history.replaceState(history.state, '', documentURL(next?.id));
  }

  function forgetPending() {
    const key = new URL(location.href).searchParams.get('pending');
    if (readPending(key)) sessionStorage.removeItem(PENDING_DRAFT);
  }

  async function load(id, active = () => true) {
    const next = await request(endpoint(id));
    if (!active()) return;
    // A link should not silently replace a draft that was edited while loading.
    if (useFile.getState().getHasChanges() && !confirm('Replace the current editor contents with this saved document?')) return;
    forgetPending();
    await showInEditor(next);
    select(next);
    closePanel();
    setMessage('');
  }

  async function createDocument(member, fields, pending, active = () => true) {
    if (pending) {
      if (pending.member && pending.member !== member.id) {
        forgetPending();
        history.replaceState(history.state, '', documentURL());
        throw new Error('The account changed. Your draft is still in this editor; choose Save to Holm to save to this account.');
      }
      sessionStorage.setItem(PENDING_DRAFT, JSON.stringify({ ...pending, member: member.id }));
    }
    const saved = await request('/api/documents', {
      method: 'POST', member: member.id, data: { ...fields, ...(pending && { draftKey: pending.key }) },
    });
    if (!active()) return;
    forgetPending();
    if (pending && (saved.contents !== fields.contents || saved.format !== fields.format || saved.title !== fields.title)) {
      history.replaceState(history.state, '', documentURL());
      throw new Error('This draft was already saved and now differs from the copy in this tab. Your current draft is still local.');
    }
    const current = editorFields();
    if (current.contents !== fields.contents || current.format !== fields.format) {
      // A global import can change the editor while a request is in flight.
      // Don't attach the other draft to the saved document or start autosaving it.
      select(null);
      setMessage('The original was saved to Holm. The current draft remains local.');
      return;
    }
    select(saved);
    // The node holds the durable copy; don't leave a duplicate local draft.
    sessionStorage.removeItem('content');
    sessionStorage.removeItem('format');
    markSaved(saved);
    setMessage('Saved to Holm.');
  }

  useEffect(() => {
    let active = true;
    const params = new URL(location.href).searchParams;
    const id = params.get('doc');
    const key = params.get('pending');
    const pending = !id && readPending(key);
    const query = id ? '?doc=' + encodeURIComponent(id) : pending ? '?pending=' + encodeURIComponent(key) : '';
    beginWork();
    request('/api/me' + query).then(async result => {
      if (!active) return;
      setAccount(result);
      if (id && result.member) await load(id, () => active);
      else if (id) setMessage('Sign in to open this saved document.');
      else if (pending) {
        await showInEditor(pending);
        if (!active) return;
        useFile.getState().setHasChanges(true);
        setTitle(pending.title);
        if (!result.member) setMessage('Sign in to return to this draft.');
        else if (pending.save === false) {
          // Keep the draft in this browser tab without creating a Holm document.
          sessionStorage.setItem('content', pending.contents);
          sessionStorage.setItem('format', pending.format);
          forgetPending();
          history.replaceState(history.state, '', documentURL());
          setMessage('Signed in. Your draft is still local.');
        } else await createDocument(result.member, {
          title: pending.title, contents: pending.contents, format: pending.format,
        }, pending, () => active);
      } else if (key) {
        history.replaceState(history.state, '', documentURL());
        setError('No pending draft in this tab. Return to the tab you used to start the save.');
      }
    }).catch(failure => { if (active) setError(failure.message); })
      .finally(() => {
        if (active) { endWork(); setInitializing(false); }
      });
    return () => { active = false; };
  }, []);

  async function updateOwned(fields) {
    const saved = await request(endpoint(doc.id), {
      method: 'PUT', member: member.id, data: { ...fields, revision: doc.revision },
    });
    if (currentDoc.current?.id !== saved.id) return;
    currentDoc.current = saved;
    setDoc(saved);
    markSaved(saved);
  }

  useEffect(() => {
    if (!member || !doc || busy || autosaveError) return;
    if (!dirty) { markSaved(doc); return; }
    const delay = setTimeout(async () => {
      const latest = editorFields();
      if (currentDoc.current?.id !== doc.id || currentDoc.current.revision !== doc.revision ||
          latest.contents !== contents || latest.format !== format || !beginWork()) return;
      setAutosaving(true);
      try { await updateOwned({ title: doc.title, contents, format }); }
      catch (failure) { setAutosaveError(failure); }
      finally { setAutosaving(false); endWork(); }
    }, 850);
    return () => clearTimeout(delay);
  }, [member, doc, busy, dirty, autosaveError, contents, format]);

  const refresh = async () => setLibrary((await request('/api/documents')).documents);
  async function action(fn) {
    if (!beginWork()) return;
    setError('');
    setMessage('');
    try { await fn(); } catch (failure) { setError(failure.message); }
    finally { endWork(); }
  }

  function save(copy = false) {
    return action(async () => {
      const name = title.trim();
      if (!name) throw new Error('Enter a document name.');
      const fields = { title: name, ...editorFields() };
      if (doc && !copy) {
        await updateOwned(fields);
        setAutosaveError(null);
        setMessage('Document renamed.');
      } else {
        const pending = readPending(new URL(location.href).searchParams.get('pending'));
        await createDocument(member, fields, pending);
        if (panel === 'save') { closePanel(); return; }
      }
      await refresh();
    });
  }

  function signIn() {
    const params = new URL(location.href).searchParams;
    if (params.has('doc')) { location.assign(account.loginURL); return; }
    const snapshot = editorFields();
    const pending = readPending(params.get('pending'));
    const hasLocalDraft = pending || useFile.getState().getHasChanges() || (
      sessionStorage.getItem('content') === snapshot.contents && sessionStorage.getItem('format') === snapshot.format
    );
    if (!hasLocalDraft) { location.assign(account.loginURL); return; }
    setSaveOnSignIn(pending?.save !== false);
    openPanel('sign-in');
  }

  function continueSignIn() {
    return action(async () => {
      const name = saveOnSignIn ? title.trim() : '';
      if (saveOnSignIn && !name) throw new Error('Enter a document name.');
      const snapshot = editorFields();
      if (saveOnSignIn && new TextEncoder().encode(snapshot.contents).length > MAX_BYTES)
        throw new Error('Saved documents are limited to 256 KiB. Uncheck saving to keep this draft local.');
      const previous = readPending(new URL(location.href).searchParams.get('pending'));
      const same = previous && (previous.save !== false) === saveOnSignIn && previous.title === name &&
        previous.contents === snapshot.contents && previous.format === snapshot.format;
      const pending = same ? previous : { key: crypto.randomUUID(), title: name, save: saveOnSignIn, ...snapshot };
      const { loginURL } = await request('/api/me?pending=' + pending.key);
      // Keep the payload in this tab until sign-in returns. The URL contains only a random key.
      sessionStorage.setItem(PENDING_DRAFT, JSON.stringify(pending));
      useFile.getState().setHasChanges(false);
      location.assign(loginURL);
    });
  }

  function newLocalDraft() {
    return action(async () => {
      if (useFile.getState().getHasChanges() && !confirm('Start a new draft and discard unsaved changes?')) return;
      forgetPending();
      select(null);
      await showInEditor({ contents: '{}', format: 'json' });
    });
  }

  function closePanel() {
    panelOpen.current = false;
    setPickerOpen(false);
    setOpened(false);
  }

  function openPanel(nextPanel) {
    if (working.current || panelOpen.current) return;
    panelOpen.current = true;
    setPanel(nextPanel);
    setError('');
    setMessage('');
    setOpened(true);
    if (nextPanel === 'documents') action(refresh);
  }

  function saveFromFile() {
    if (!doc) { openPanel('save'); return; }
    return action(async () => {
      const latest = editorFields();
      if (latest.contents === doc.contents && latest.format === doc.format) return;
      try {
        await updateOwned({ title: doc.title, ...latest });
        setAutosaveError(null);
      } catch (failure) { setAutosaveError(failure); }
    });
  }

  function signOut() {
    return action(async () => {
      if (doc && useFile.getState().getHasChanges() && !confirm('Leave with unsaved changes?')) return;
      const response = await fetch(account.logoutURL, { method: 'POST', headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Could not sign out.');
      useFile.getState().setHasChanges(false);
      location.reload();
    });
  }

  const indicatorText = error || (doc ? saveStatus : message);
  const indicatorKind = error || autosaveError ? 'error' : doc ? (dirty || autosaving ? 'saving' : 'saved') : 'notice';
  useEffect(() => {
    const indicator = indicatorText ? { text: indicatorText, kind: indicatorKind, title: doc?.title } : null;
    useHolmUI.setState({ account, busy, documentOpen: Boolean(doc), indicator, openPanel, newLocalDraft, saveFromFile, signIn, signOut });
  }, [account, busy, doc, indicatorText, indicatorKind]);
  useEffect(() => () => useHolmUI.setState(emptyUI), []);

  function nameInput(autoFocus = false) {
    return <TextInput label="Document name" placeholder="e.g. API response" required maxLength={100}
      ref={autoFocus ? nameField : undefined} value={title} onChange={event => setTitle(event.currentTarget.value)}
      data-autofocus={autoFocus || undefined} />;
  }

  function saveForm() {
    return <form onSubmit={event => { event.preventDefault(); save(); }}>
      <Stack gap="md" py={doc ? 0 : 'xs'}>
        {nameInput(!doc)}
        <Group justify="flex-end">
          {doc
            ? <Button variant="default" disabled={busy || !title.trim()} onClick={() => save(true)}>Save as new</Button>
            : <Button variant="default" disabled={busy} onClick={closePanel}>Cancel</Button>}
          <Button type="submit" loading={busy} disabled={!title.trim() || (doc && title.trim() === doc.title)}>
            {doc ? 'Rename document' : 'Save to Holm'}
          </Button>
        </Group>
      </Stack>
    </form>;
  }

  return <div className={styles.layout}>
    <div className={styles.editor} inert={initializing}><TextEditor /></div>
    <Modal opened={opened} onClose={closePanel} centered size={panel === 'documents' ? 'md' : 'sm'}
      title={panel === 'sign-in' ? 'Sign in to Holm' : panel === 'save' ? 'Save to Holm' : 'Saved documents'}
      onEnterTransitionEnd={() => {
        // The closing File or avatar menu can briefly return focus to its trigger.
        const field = nameField.current;
        if (field && !field.closest('[role="dialog"]')?.contains(document.activeElement)) field.focus({ preventScroll: true });
      }}
      closeButtonProps={{ 'aria-label': 'Close', disabled: busy }} closeOnEscape={!busy} closeOnClickOutside={!busy}>
      {panel === 'sign-in' ? <form onSubmit={event => { event.preventDefault(); continueSignIn(); }}>
        <Stack gap="md" py="xs">
          <Checkbox checked={saveOnSignIn} onChange={event => setSaveOnSignIn(event.currentTarget.checked)}
            label="Save this draft to Holm after signing in" />
          {saveOnSignIn ? nameInput(true) : <Text size="sm" c="dimmed">Your draft will stay in this browser tab.</Text>}
          <Group justify="flex-end">
            <Button variant="default" disabled={busy} onClick={closePanel}>Cancel</Button>
            <Button type="submit" loading={busy}>Continue to sign in</Button>
          </Group>
        </Stack>
      </form> : panel === 'save' ? saveForm() : member && <Stack gap="md" py="xs">
        {library.length ? <Select label="Open a document" placeholder="Choose a saved document" searchable allowDeselect={false}
          role="combobox" aria-expanded={pickerOpen} aria-autocomplete="list" openOnFocus={false}
          dropdownOpened={pickerOpen} onDropdownOpen={() => setPickerOpen(true)} onDropdownClose={() => setPickerOpen(false)}
          comboboxProps={{ zIndex: 301 }} nothingFoundMessage="No matching documents"
          disabled={busy} value={doc?.id ?? null} data={library.map(item => ({ value: item.id, label: item.title }))}
          onChange={id => { if (id && id !== doc?.id) action(() => load(id)); }} />
          : <Text size="sm">{busy ? 'Loading your library…' : 'No saved documents yet. Choose File → Save to Holm to add a draft.'}</Text>}
        {doc && <Paper withBorder p="md"><Stack gap="sm">
          <Text component="h3" fw={600}>Current document</Text>
          {saveForm()}
          {autosaveError && <Alert color="red">{saveStatus}</Alert>}
          {autosaveError && (autosaveError.status === 409
            ? <Button variant="default" disabled={busy} onClick={() => action(() => load(doc.id))}>Reload saved version</Button>
            : <Button variant="default" disabled={busy} onClick={() => setAutosaveError(null)}>Retry autosave</Button>)}
          <Group justify="flex-end">
            <Button variant="subtle" color="red" disabled={busy} onClick={() => action(async () => {
              if (!confirm('Delete the saved document? The current editor contents will stay open.')) return;
              await request(endpoint(doc.id), { method: 'DELETE', member: member.id });
              select(null);
              await refresh();
              setMessage('Saved document deleted.');
            })}>Delete</Button>
          </Group>
        </Stack></Paper>}
      </Stack>}
      {error ? <Alert color="red" mt="sm">{error}</Alert>
        : message && !(message === 'Saved to Holm.' && doc) && <Text size="sm" mt="sm" role="status">{message}</Text>}
    </Modal>
  </div>;
}
