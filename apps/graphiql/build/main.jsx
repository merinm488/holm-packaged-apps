import 'graphiql/setup-workers/vite';
import 'graphiql/style.css';
import '@graphiql/plugin-collections/style.css';
import './shell.css';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { GraphiQL, HISTORY_PLUGIN, QUERY_BUILDER_PLUGIN } from 'graphiql';
import { collectionsPlugin, createLocalStorageAdapter } from '@graphiql/plugin-collections';
import { createLocalStorage } from '@graphiql/toolkit';
import { AccountMenu } from './account-menu.jsx';
import { collectionsStorage, createWorkspaceRequest } from './storage.mjs';
import { configuredEndpoint, endpointTransport, localTransport, sampleQuery } from './transport.mjs';

const root = createRoot(document.getElementById('root'));

function AccountActions({ session, saving }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!session.member) return <a className="workspace-account-action" href={session.loginURL}>Sign in</a>;
  return (
    <>
      <a className="workspace-account-action" href={session.accountURL}>Account</a>
      <button className="workspace-account-action" type="button" disabled={busy || saving}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            const response = await fetch(session.logoutURL, { method: 'POST', headers: { Accept: 'application/json' } });
            if (!response.ok) throw new Error('Sign-out failed. Try again.');
            location.replace('/');
          } catch (failure) {
            setError(failure.message);
            setBusy(false);
          }
        }}>
        Sign out
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function TopBarSlot({ editor, children }) {
  const [topBar, setTopBar] = useState(null);
  useEffect(() => {
    // GraphiQL has a brand slot, but no trailing slot. Keep this selector tied to the pinned release.
    setTopBar(editor.current?.querySelector(':scope > .graphiql-top-bar') ?? null);
  }, [editor]);
  return topBar ? createPortal(children, topBar) : null;
}

function Editor({ session, plugins, sync, endpoint, connection, connect, disconnect }) {
  const editor = useRef(null);
  const [storage] = useState(() => createLocalStorage({
    namespace: `holm-graphiql:${session.member?.id ?? 'guest'}:${connection ? endpoint.href : 'demo'}`,
  }));
  return (
    <GraphiQL containerRef={editor} transport={connection?.transport ?? localTransport}
      defaultQuery={connection ? '# Write a GraphQL operation here.' : sampleQuery}
      plugins={plugins} storage={storage} shouldPersistHeaders={false}>
      <TopBarSlot editor={editor}>
        <span className="workspace-mode">{connection ? 'Connected endpoint' : 'Local demo'}</span>
        <AccountMenu member={session.member} status={sync.status} error={sync.error}>
          <AccountActions session={session} saving={sync.saving} />
          {endpoint && (
            <div className="workspace-endpoint">
              <p>{endpoint.href}</p>
              <p>{connection ? 'Operations are sent to this endpoint.' : 'Connecting sends a schema request to this endpoint.'}</p>
              <button className="workspace-account-action" type="button" disabled={sync.saving}
                onClick={connection ? disconnect : connect}>
                {connection ? 'Disconnect (return to demo)' : 'Connect to endpoint'}
              </button>
            </div>
          )}
        </AccountMenu>
      </TopBarSlot>
    </GraphiQL>
  );
}

function Workspace({ session, request, initial, endpoint }) {
  const [connection, setConnection] = useState(null);
  const [sync, setSync] = useState({ status: initial ? 'Collections synced' : 'Collections stay in this browser' });
  const [plugins] = useState(() => {
    const storage = initial
      ? collectionsStorage(request, initial, ({ state, error }) => setSync({
        status: { saving: 'Saving…', saved: 'Collections synced', error: 'Collections not saved' }[state],
        saving: state === 'saving', error,
      }))
      : createLocalStorageAdapter('holm-graphiql:guest:collections');
    return [HISTORY_PLUGIN, QUERY_BUILDER_PLUGIN, collectionsPlugin({ storage })];
  });
  return <Editor key={connection ? 'endpoint' : 'demo'} session={session} plugins={plugins} sync={sync}
    endpoint={endpoint} connection={connection}
    connect={() => {
      const controller = new AbortController();
      setConnection({ controller, transport: endpointTransport(endpoint, controller.signal) });
    }}
    disconnect={() => { connection.controller.abort(); setConnection(null); }} />;
}

async function start() {
  const [session, config] = await Promise.all([
    createWorkspaceRequest(null)('/api/session'),
    fetch('/endpoint.json', { cache: 'no-store' }).then(response => {
      if (!response.ok) throw new Error('Could not load the endpoint configuration.');
      return response.json();
    }),
  ]);
  const endpoint = configuredEndpoint(config.endpoint);
  const request = createWorkspaceRequest(session.member?.id);
  const initial = session.member ? await request('/api/collections') : null;
  root.render(<Workspace session={session} request={request} initial={initial} endpoint={endpoint} />);
}

start().catch(error => root.render(
  <main className="workspace-card">
    <h1>GraphiQL could not load</h1>
    <p role="alert">{error.message}</p>
    <a href="/">Try again</a>
  </main>,
));
