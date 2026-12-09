# @kubermatic/embed

Client for pages embedded in the Kubermatic Developer Platform (KDP) Dashboard as `embedded` UI
extensions. The Dashboard opens your page in an `iframe`; this package performs the `postMessage`
handshake with it and gives you a typed client for reading and changing your service's objects.
Every request is carried out by the Dashboard, with the signed-in user's credentials — your page
never sees a token. It also ships React bindings (`@kubermatic/embed/react`) and an in-memory mock
host for unit tests (`@kubermatic/embed/testing`).

## Install

```bash
npm install @kubermatic/embed
```

ESM only, no runtime dependencies. `react` (^19) is an optional peer, needed only for
`@kubermatic/embed/react`.

## Quick start

```ts
import { connect } from '@kubermatic/embed';

const outcome = await connect({ expectedOrigins: ['https://kdp.example.com'] });

switch (outcome.status) {
  case 'connected': {
    const { client } = outcome;
    applyTheme(client.context.theme);
    client.on('theme', applyTheme);
    client.on('disconnected', () => showMessage('The dashboard closed the connection.'));
    renderList(await client.listObjects('Queue'));
    break;
  }
  case 'not-embedded':
    showMessage('Open this page from the KDP dashboard.');
    break;
  case 'version-mismatch':
    showMessage(`This page does not support dashboard protocol ${outcome.hostProtocolVersion}.`);
    break;
  case 'refused':
    showMessage(`The dashboard refused this page: ${outcome.reason}.`);
    break;
  case 'timed-out':
    showMessage('Could not connect to the dashboard.');
    break;
}
```

### React

`KdpProvider` connects on mount and closes the connection on unmount. `useKdp()` returns the
connection, `useKdpTheme()` the Dashboard's current theme, and the read hooks load data through the
provider's client.

```tsx
import { KdpProvider, useKdp, useKdpList, useKdpTheme } from '@kubermatic/embed/react';

export function App() {
  return (
    <KdpProvider options={{ expectedOrigins: ['https://kdp.example.com'] }}>
      <Queues />
    </KdpProvider>
  );
}

function Queues() {
  const { state, client, context } = useKdp();
  const theme = useKdpTheme();
  const queues = useKdpList('Queue');

  if (state === 'connecting') return <p>Connecting…</p>;
  if (!client) return <p>Open this page from the KDP dashboard ({state}).</p>;

  return (
    <main data-theme={theme}>
      {state === 'disconnected' && <p role="alert">The dashboard closed the connection.</p>}
      <h1>{context.service.name}</h1>
      {queues.status === 'loading' && <p>Loading…</p>}
      {queues.error && <p role="alert">{queues.error.message}</p>}
      <ul>
        {queues.data?.map((queue) => (
          <li key={queue.metadata.name}>{queue.metadata.name}</li>
        ))}
      </ul>
    </main>
  );
}
```

| `useKdp()` field | Meaning                                                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `state`          | `connecting`, then one of the `connect()` outcome statuses. `connected` becomes `disconnected` once the connection ends      |
| `client`         | The `KdpClient`, set while `state` is `connected` or `disconnected`. After a disconnect its calls reject with `disconnected` |
| `context`        | `client.context`, following theme changes; set whenever `client` is                                                          |
| `outcome`        | The handshake's result; unset while connecting and for an injected `client`                                                  |

`useKdp()` throws outside a `KdpProvider`. `options` is required unless you pass a `client`, and
is read once, on mount. Unmounting the provider aborts a pending handshake.

Each read operation of the client has a hook. Every hook takes the client method's arguments in the
same order, with `namespace` moved into a trailing options object (omitted when not set). The
object-returning hooks take a type parameter, e.g. `useKdpObject<Queue>(...)`.

| Hook                                                               | Client method     | `data`          | Refreshes after writes of |
| ------------------------------------------------------------------ | ----------------- | --------------- | ------------------------- |
| `useKdpList<T>(kind, { namespace, enabled })`                      | `listObjects`     | `T[]`           | `kind`                    |
| `useKdpObject<T>(kind, name, { namespace, enabled })`              | `getObject`       | `T`             | `kind`                    |
| `useKdpRelated<T>(kind, name, identifier, { namespace, enabled })` | `getRelated`      | `T[]`           | any kind                  |
| `useKdpFieldOptions(kind, field, { namespace, enabled })`          | `getFieldOptions` | `FieldOption[]` | any kind                  |
| `useKdpCan(verb, kind, { namespace, enabled })`                    | `can`             | `boolean`       | `kind`                    |

| Result field | Meaning                                                                                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `status`     | `idle` while the provider has no client (connecting, or not connected) or `enabled` is `false`, `loading` on the first load and after the arguments change, then `success` or `error` |
| `data`       | The last successful result for the current arguments, `undefined` before it. Kept while refreshing, after a failed refetch and after a disconnect                                     |
| `error`      | The `KdpEmbedError` of the last request, set while `status` is `error`                                                                                                                |
| `refreshing` | A refetch, or a refresh after a write, is in flight; `status` and `data` stay as they are until it settles                                                                            |
| `refetch`    | Sends the request again; does nothing while `enabled` is `false`                                                                                                                      |

A hook sends its request when it mounts and again only when an argument changes by value, so an
inline options object is fine. Only the response to the latest request is applied. Each mounted hook
sends its own request; nothing is cached or shared between hooks, and `useKdpCan` asks the
Dashboard every time. Once the connection ends, hooks keep their data and send nothing on their own.

Every read hook takes `enabled`, `true` by default. While it is `false`, the hook reports `idle`,
sends no request, does not refresh after writes and does not poll, and `refetch` does nothing. Once
it becomes `true`, the hook loads as on its first load. Use it to wait for an argument, e.g. a
detail pane that loads only once a queue is selected:

```tsx
import { useKdpObject } from '@kubermatic/embed/react';

function QueueDetails({ selected }: { selected?: string }) {
  const queue = useKdpObject('Queue', selected ?? '', {
    namespace: 'default',
    enabled: selected !== undefined,
  });

  if (queue.status === 'idle') return <p>Select a queue.</p>;
  if (!queue.data) return <p>Loading…</p>;
  return <pre>{JSON.stringify(queue.data, null, 2)}</pre>;
}
```

Each write operation has a hook too. `mutate` takes the client method's arguments after `kind`,
in the same order. It never rejects: it resolves with the client method's result, or with
`undefined` when the write failed, which `status` and `error` then report, so an event handler can
call it without handling its promise. `mutateAsync` takes the same arguments and resolves or
rejects as the client method does, for `await` in a `try`/`catch`; it updates the hook the same
way.

| Hook                             | `mutate` arguments          | Resolves to |
| -------------------------------- | --------------------------- | ----------- |
| `useKdpCreate<T>(kind, options)` | `(object: T, namespace?)`   | `T`         |
| `useKdpPatch<T>(kind, options)`  | `(name, patch, namespace?)` | `T`         |
| `useKdpDelete(kind, options)`    | `(name, namespace?)`        | `null`      |

| Result field  | Meaning                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `mutate`      | Performs the write; never rejects, resolves with `undefined` when the write failed. Its identity is stable across renders |
| `mutateAsync` | Performs the write; resolves or rejects as the client method does. Its identity is stable across renders                  |
| `status`      | `idle` until the first call and after `reset`, `loading` while the latest call is in flight, then `success` or `error`    |
| `error`       | The `KdpEmbedError` of the latest call, set while `status` is `error`                                                     |
| `reset`       | Returns to `idle`; a call still in flight no longer changes `status`                                                      |

When calls overlap, `status` follows the latest one. A hook that unmounted stops updating its
state, but its write still refreshes reads. Without a client (while connecting, or when not
connected), the hook reports `error` with code `disconnected`, and `mutateAsync` rejects with it.

The result and option types are exported too: `KdpReadResult<T>`, `KdpReadStatus`,
`KdpReadOptions`, `KdpPollingReadOptions<T>`, `RefetchInterval<T>`, `KdpWriteResult<A, R>`,
`KdpWriteStatus` and `KdpWriteOptions`.

```tsx
import { useKdpDelete } from '@kubermatic/embed/react';

function DeleteQueue({ name }: { name: string }) {
  const remove = useKdpDelete('Queue');

  return (
    <>
      <button
        disabled={remove.status === 'loading'}
        onClick={() => void remove.mutate(name, 'default')}
      >
        Delete {name}
      </button>
      {remove.error && <p role="alert">{remove.error.message}</p>}
    </>
  );
}
```

Once a create, patch or delete through the provider's client settles, mounted read hooks refresh:

- `useKdpList`, `useKdpObject` and `useKdpCan` of the written kind, in every namespace, whatever
  namespace the write used.
- `useKdpRelated` and `useKdpFieldOptions` after a write of any kind.
- The reads of each kind in the write hook's `invalidates` option, e.g.
  `useKdpCreate('Queue', { invalidates: ['Subscription'] })` when creating a queue also changes
  subscriptions. It is compared by value, so an inline array is fine.

This happens after a failed write too, since it may have changed something before failing, except
when the Dashboard refused it at the boundary (`error.isBoundary`). It covers writes made with the
write hooks and writes made directly on `useKdp().client`, even after the writing component
unmounted. Writes on a client not obtained from `useKdp()` do not refresh hooks, including one you
got from `connect()` yourself and the `host.client` you passed to the provider in a test. Tests
that count client calls will see these refreshes as further `listObjects`, `getObject` and similar
calls.

#### Polling

`useKdpList`, `useKdpObject` and `useKdpRelated` take `refetchIntervalMs`: a number of
milliseconds, `false`, or a function of the current data returning either. The next poll is
scheduled once the previous request settled, so polls never overlap, and any refetch, including a
refresh after a write, restarts the countdown. Polls set `refreshing`, never `status: 'loading'`;
a failed poll sets `error`, keeps `data` and polling continues.

Use the function form to wait for a controller to finish, e.g. after a create:

```tsx
import type { KdpObject } from '@kubermatic/embed';
import { useKdpObject } from '@kubermatic/embed/react';

interface Queue extends KdpObject {
  status?: { conditions?: { type: string; status: string }[] };
}

const isReady = (queue: Queue | undefined) =>
  queue?.status?.conditions?.some((c) => c.type === 'Ready' && c.status === 'True') ?? false;

function QueueStatus({ name }: { name: string }) {
  const queue = useKdpObject<Queue>('Queue', name, {
    namespace: 'default',
    refetchIntervalMs: (data) => (isReady(data) ? false : 2000),
  });

  if (!queue.data) return <p>Loading…</p>;
  return <p>{isReady(queue.data) ? 'Ready' : 'Provisioning…'}</p>;
}
```

Intervals below 1000 ms are raised to 1000 ms: each poll is a Kube API request the Dashboard makes
under the user's token, and the bound keeps a typo from flooding the API. A changed interval
applies to the next poll without fetching at once; an inline function does not restart polling.
Polling pauses while the page is hidden (`document.visibilityState`) and catches up when it
becomes visible, fetching at once if a poll came due meanwhile. It does not run without a client and
stops for good once the connection ends.

## `connect(options)`

Announces the page to the parent window and waits for the Dashboard to accept it. It resolves with
one of five outcomes. It rejects when `signal` aborts, and with a `TypeError` when
`expectedOrigins` is neither `'*'` nor a non-empty list of origins such as `https://kdp.example.com`
(no path, no trailing slash).

| Option               | Default  | Meaning                                                                                                                                                                                                                      |
| -------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `expectedOrigins`    | required | Origins the Dashboard may answer from, e.g. `['https://kdp.example.com']`. `'*'` accepts any origin: any site that can frame your page can then pose as the Dashboard, and your `frame-ancestors` CSP is the only protection |
| `handshakeTimeoutMs` | 10 000   | How long to wait for the Dashboard to answer                                                                                                                                                                                 |
| `requestTimeoutMs`   | 30 000   | How long each request waits for its response before rejecting with `timeout`                                                                                                                                                 |
| `signal`             | —        | An `AbortSignal` that stops the handshake; `connect()` then rejects with the signal's reason                                                                                                                                 |

| Outcome            | Fields                          | When                                                                                                                                                                                 |
| ------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `connected`        | `client`                        | The Dashboard accepted the page                                                                                                                                                      |
| `not-embedded`     | —                               | The page is not in a frame, e.g. it was opened directly                                                                                                                              |
| `version-mismatch` | `hostProtocolVersion`           | The Dashboard speaks an incompatible protocol version                                                                                                                                |
| `refused`          | `reason`, `hostProtocolVersion` | The Dashboard refused the page for a reason this version does not know                                                                                                               |
| `timed-out`        | —                               | Nothing accepted the page in time. The most common cause is a framing header on your page — see [Framing headers](#framing-headers) — or a Dashboard origin not in `expectedOrigins` |

## Client

`client.context` is available immediately, without a request:

| Field       | Meaning                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| `workspace` | The workspace path without the `root:` prefix, e.g. `acme:team`. Every request runs in this workspace        |
| `service`   | `{ id, name }` of the service that registered the extension                                                  |
| `kinds`     | The service's kinds as `{ group, kind }` pairs — the kinds the client can address                            |
| `object`    | For a `ServiceObjectContextMenu` extension, the object it was opened on: `{ group, kind, name, namespace? }` |
| `user`      | `{ name }` of the signed-in user                                                                             |
| `theme`     | `light` or `dark`; updated when a `theme` event arrives                                                      |

`client.status` is `connected` or `disconnected`; `client.hostProtocolVersion` is the Dashboard's
protocol version.

Every `kind` argument is a kind name from `context.kinds`, such as `Queue`. Every method returns
a promise that rejects with a [`KdpEmbedError`](#errors). The object methods take a type parameter
for the object shape (`client.getObject<Queue>(…)`); it is not checked at runtime.

| Method                                           | Resolves with                                  |
| ------------------------------------------------ | ---------------------------------------------- |
| `listObjects(kind, namespace?)`                  | A list of objects                              |
| `getObject(kind, name, namespace?)`              | The object                                     |
| `createObject(kind, object, namespace?)`         | The created object                             |
| `patchObject(kind, name, patch, namespace?)`     | The patched object                             |
| `deleteObject(kind, name, namespace?)`           | `null`                                         |
| `getRelated(kind, name, identifier, namespace?)` | A list of related objects, possibly empty      |
| `getFieldOptions(kind, field, namespace?)`       | A list of `{ value, label }`, possibly empty   |
| `can(verb, kind, namespace?)`                    | `true` or `false`                              |
| `on(event, listener)`                            | — returns a function that removes the listener |
| `close()`                                        | — ends the connection; idempotent              |

```ts
const queues = await client.listObjects('Queue');
const queue = await client.getObject('Queue', 'orders', 'default');

await client.createObject(
  'Queue',
  { metadata: { name: 'invoices' }, spec: { plan: 'small' } },
  'default',
);
await client.patchObject('Queue', 'orders', { spec: { plan: 'large' } }, 'default');

if (await client.can('delete', 'Queue', 'default')) {
  await client.deleteObject('Queue', 'invoices', 'default');
}

const credentials = await client.getRelated('Queue', 'orders', 'credentials', 'default');
```

- **Namespaces.** An omitted `namespace` is sent as omitted, and the Dashboard decides what it
  means: `listObjects` without one lists across every namespace the user can read. `getObject`,
  `patchObject`, `deleteObject` and `getRelated` on a namespaced kind need a namespace and fail with
  `invalid` without one; a namespace for a cluster-scoped kind fails with `invalid` too. For
  `createObject` the namespace can come from the argument or from `metadata.namespace`, but not two
  different ones. A namespace must be a DNS-1123 label and a name must not be `.` or `..`;
  otherwise the call fails with `invalid-payload`.
- **Patches** are JSON merge patches ([RFC 7386](https://www.rfc-editor.org/rfc/rfc7386)): objects
  merge, `null` removes a field, anything else replaces it.
- **`getRelated`** takes the _source_ object (`kind`, `name`, `namespace`) and the related-resource
  `identifier` from your `PublishedResource`, and returns every related object for that identifier.
  See [Related objects](#related-objects) for what the objects must carry.
- **`getFieldOptions`** returns the choices the Dashboard's forms offer for a field. See
  [Field options](#field-options).
- **`can`** is advisory, for deciding whether to show a button. It asks the Dashboard every time and
  is not cached. It answers `true` only when the request would pass the Dashboard's checks (for a
  mutating verb: declared and consented) and the user's permissions allow it. A `true` is not a
  guarantee: the request can still fail, e.g. with `forbidden` if permissions changed in between.

### Events

| Event          | Listener          | When                                                                                                                                        |
| -------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `theme`        | `(theme) => void` | The user switched the Dashboard's theme; `client.context.theme` is already updated                                                          |
| `disconnected` | `() => void`      | The Dashboard closed the connection, or you called `close()`. Pending requests reject with `disconnected`; listeners are removed afterwards |

## Errors

Every rejection is a `KdpEmbedError` with a `code`, a human-readable `message`, optional `details`
and a `kind` derived from the code. `isBoundary` is shorthand for `kind === 'boundary'`.

| Kind        | Codes                                                       | Meaning                                                                                                                                                                                          |
| ----------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `boundary`  | `out-of-scope`, `not-declared`, `not-consented`             | The Dashboard refused: the kind is not one of the service's, the extension did not declare the verb, or the user has not consented                                                               |
| `platform`  | `forbidden`, `not-found`, `conflict`, `invalid`, `upstream` | The platform rejected the request made with the user's credentials, or failed handling it                                                                                                        |
| `transport` | `timeout`, `disconnected`, `protocol`, `invalid-payload`    | The channel failed: no response in time, connection closed, malformed message, a parameter the Dashboard rejects by shape (e.g. an empty name), or a value that cannot be sent (e.g. a function) |
| `unknown`   | anything else                                               | A code this version does not know, e.g. one added by a newer Dashboard. `message` is still set                                                                                                   |

```ts
import { isKdpEmbedError } from '@kubermatic/embed';

try {
  await client.deleteObject('Queue', 'orders', 'default');
} catch (error) {
  if (!isKdpEmbedError(error)) throw error;
  if (error.isBoundary) showMessage('This extension may not delete queues.');
  else if (error.code === 'forbidden') showMessage('You may not delete this queue.');
  else showMessage(error.message);
}
```

The code lists are exported as `BOUNDARY_ERROR_CODES`, `PLATFORM_ERROR_CODES`,
`TRANSPORT_ERROR_CODES` and `EMBED_ERROR_CODES`, and `errorKind(code)` maps a code to its kind.

## Testing

`createMockHost()` from `@kubermatic/embed/testing` starts an in-memory Dashboard and returns a
client already connected to it over a real `MessageChannel`. It checks payload shape, scope and
namespaces as the Dashboard does: an empty name, a namespace that is not a DNS-1123 label, a
non-object patch, an unknown verb or a malformed field path fails with `invalid-payload`; a kind
outside `context.kinds` fails with `out-of-scope`; and a single-object call on a namespaced kind
without a namespace fails with `invalid`. Created objects get `kind`, and an `apiVersion` from a
seeded object of the kind, else the one sent if its group matches, else `<group>/v1`. It applies no
access rules: a call fails otherwise only when `fail` says so, or with `not-found` / `conflict` for
a missing or existing object, or for `getRelated` on a source object not seeded in `objects` and
`getFieldOptions` on a field without seeded options, both of which fail with `not-found` as on the
Dashboard.

| Option          | Meaning                                                                                                                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `context`       | Merged over a default context (workspace `demo`, service `demo`, theme `light`). Without `kinds`, every seeded kind is offered                                               |
| `clusterScoped` | Kinds that are cluster-scoped; every other kind is namespaced                                                                                                                |
| `objects`       | The objects each kind starts with, e.g. `{ Queue: [...] }`. Copied; an omitted namespace matches any                                                                         |
| `related`       | What `getRelated` returns, keyed by `` `${kind}/${name}/${identifier}` ``; other keys of a seeded source return `[]`                                                         |
| `fieldOptions`  | What `getFieldOptions` returns per kind and field, e.g. `{ Queue: { 'spec.plan': [...] } }`                                                                                  |
| `can`           | The answer to every `can`, or a function `({ verb, kind, namespace }) => boolean`. Defaults to `true`; a kind outside `context.kinds` is always `false`, as on the Dashboard |
| `fail`          | Makes an operation always fail with a code, e.g. `{ deleteObject: 'not-consented' }`                                                                                         |

The host exposes `client`, `objects` (a copy of the current state per kind, reflecting the client's
changes), `notifyTheme(theme)` and `close()`, which disconnects the client as the Dashboard does.

```ts
import { createMockHost } from '@kubermatic/embed/testing';

const host = createMockHost({
  objects: {
    Queue: [{ metadata: { name: 'orders', namespace: 'default' }, spec: { plan: 'small' } }],
  },
  related: {
    'Queue/orders/credentials': [
      {
        apiVersion: 'v1',
        kind: 'Secret',
        metadata: { name: 'orders-credentials', namespace: 'default' },
      },
    ],
  },
  can: ({ verb }) => verb !== 'delete',
  fail: { deleteObject: 'not-consented' },
});

await host.client.patchObject('Queue', 'orders', { spec: { plan: 'large' } }, 'default');
expect(host.objects.Queue?.[0]?.spec).toEqual({ plan: 'large' });
host.close();
```

With React, pass the mock client to `KdpProvider`. It then skips the handshake, reports `connected`,
and leaves closing the client to you:

```tsx
import { render, screen } from '@testing-library/react';

import { KdpProvider } from '@kubermatic/embed/react';
import { createMockHost } from '@kubermatic/embed/testing';

it('lists the queues', async () => {
  const host = createMockHost({
    context: { service: { id: 'queues', name: 'Example Queues' } },
    objects: { Queue: [{ metadata: { name: 'orders', namespace: 'default' } }] },
  });

  render(
    <KdpProvider client={host.client}>
      <Queues />
    </KdpProvider>,
  );

  expect(await screen.findByText('orders')).toBeInTheDocument();
  host.close();
});
```

## Registering an extension

A service registers its extension through a `ServiceInstancePageButton` (a button on the service's
objects page) or a `ServiceObjectContextMenu` (an entry in a service object's menu), with an
`embedded` target:

```yaml
apiVersion: ui.kdp.k8c.io/v1alpha1
kind: ServiceInstancePageButton
metadata:
  name: queue-console
spec:
  title: 'Queue Console'
  description: 'Manage your queues'
  target:
    embedded:
      url: 'https://console.provider.example/queues?workspace={{workspace}}'
      access:
        - resources:
            - group: queues.provider.example
              kind: Queue
          verbs: ['create', 'patch', 'delete']
```

- **`access`** declares only the mutating verbs `create`, `patch` and `delete`. Reading
  (`listObjects`, `getObject`, `getRelated`, `getFieldOptions`) every kind of the service is
  implicit. A mutation that is not declared fails with `not-declared` without reaching the platform.
  `getFieldOptions` reads only within those kinds or the service catalog (see
  [Field options](#field-options)).
  Omit `access` for a read-only extension.
- **`url`** must be absolute and on a different origin than the Dashboard; use `https`. A URL on the
  Dashboard's own origin is not rendered.
- **Placeholders** in the URL are replaced by the Dashboard: `{{workspace}}` and `{{connector}}` (the
  ID of the OIDC connector the user signed in with), and for a `ServiceObjectContextMenu` also
  `{{objectName}}`, `{{objectNamespace}}` and `{{objectKind}}`. A template that uses a placeholder
  without a value — any object placeholder in a `ServiceInstancePageButton`, `{{objectNamespace}}`
  for a cluster-scoped object, or `{{connector}}` when the session has none — is not rendered. The
  same values are in `client.context`, so you do not need them to connect.

### Consent

Before an extension may mutate anything, the Dashboard shows the user what it declared — service,
origin, kinds and verbs — and asks for consent per verb. The user may allow only some of them. A
mutation the user has not allowed fails with `not-consented`, and `can()` answers `false` for it;
the page still renders and reads, so treat what is not allowed as read-only. Any change to `access`,
or serving the page from another origin, asks again, with the earlier choices pre-selected. Consent
never grants more than the user's own permissions: requests still go out with their credentials.

## Framing headers

Your page must allow the Dashboard to frame it. Send

```http
Content-Security-Policy: frame-ancestors https://kdp.example.com
```

with the Dashboard's origin, and do **not** send `X-Frame-Options: DENY` or
`X-Frame-Options: SAMEORIGIN`. If either is wrong, the browser leaves the frame blank, the page
never runs or never reaches the Dashboard, and `connect()` (or `useKdp().state`) ends in
`timed-out`.

## Related objects

`getRelated` returns objects that the api-syncagent links to a service object through the
related-resources annotation, e.g. on a `Queue`:

```yaml
annotations:
  related-resources.syncagent.kcp.io/credentials.0: '{"namespace":"default","name":"orders-credentials","apiVersion":"v1","kind":"Secret"}'
```

The identifier (`credentials`) is the `related[].identifier` from your `PublishedResource`.
Because a provider could annotate any object, the Dashboard also requires each related object to
carry a label naming the source resource as `<plural>.<group>`:

```yaml
labels:
  services.kdp.k8c.io/owned-by: queues.queues.provider.example
```

Objects without that label, or with one naming another resource, are left out of the result.

## Field options

`getFieldOptions(kind, field, namespace?)` returns the value choices that the CRD of `kind` declares
for `field`, as `{ value, label }` pairs: the same list the Dashboard's own form shows for that
field. Use it to fill a picker, e.g. the plans a `Queue` may use:

```ts
const plans = await client.getFieldOptions('Queue', 'spec.plan', 'default');
renderPicker(plans.map(({ value, label }) => ({ id: value, name: label })));
```

- **Field paths** are dot-separated property names rooted at the object, with `[]` after a property
  whose value is an array, to step into its items: `spec.consumers[].name` is the `name` of each
  item of `spec.consumers`. A path names a schema field only; it carries no URL or query. An empty
  path or an empty segment (`spec..name`) fails with `invalid-payload`.
- **The source** is the field source the CRD author declared on that field (a `kdp:options` block).
  The Dashboard resolves it in the current workspace and namespace and fetches the options with the
  user's credentials. A `vwcatalog` source reads the service catalog, so its kinds need not be among
  `context.kinds`. A `local` source must list one of the service's kinds, since
  your page receives whatever its templates project; one that lists anything else, such as Secrets,
  fails with `out-of-scope` (the Dashboard's own forms still use it). A field without a declared
  source fails with `not-found`.
- **It is a read**, so it needs no `access` declaration and no consent.

## Protocol versioning

The wire protocol has its own `major.minor` version (`PROTOCOL_VERSION`), independent of the package
version. The page and the Dashboard connect when their majors are equal; additive changes raise the
minor, breaking changes the major. Error codes added in a later minor arrive with kind `unknown`.

The page announces itself to the parent window with target `*`, so the announcement carries only
the type, the protocol version and an `instanceId`. It is repeated every 250 ms until answered.
`connect()` picks a new random `instanceId` per call and sends it with every repeat; the Dashboard
ignores repeats of the instance it is already connected to and replaces the channel only for a new
one, e.g. after a reload. The Dashboard's accept or refuse carries that `instanceId`, and the page
ignores replies for another one, so two concurrent `connect()` calls never share a channel.

`@kubermatic/embed/protocol` exports the wire contract for the Dashboard's side of the channel.
Extension authors do not need it.

## Licence

Apache-2.0
