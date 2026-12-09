/*
 * Copyright 2026 The Kubermatic Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/*
 * The code examples from README.md, so that they typecheck and run. The last test fails when a
 * TypeScript example in the README is not found here verbatim, up to whitespace and imports.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  type ConnectOutcome,
  type KdpClient,
  type KdpObject,
  type Theme,
  connect,
  isKdpEmbedError,
} from '@kubermatic/embed';
import {
  KdpProvider,
  useKdp,
  useKdpDelete,
  useKdpList,
  useKdpObject,
  useKdpTheme,
} from '@kubermatic/embed/react';
import { type MockHost, createMockHost } from '@kubermatic/embed/testing';

vi.mock('@kubermatic/embed', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  connect: vi.fn(),
}));

const connectMock = vi.mocked(connect);

let messages: string[];
let themes: Theme[];
let lists: KdpObject[][];
let pickers: { id: string; name: string }[][];
let hosts: MockHost[];

const showMessage = (message: string) => messages.push(message);
const applyTheme = (theme: Theme) => themes.push(theme);
const renderList = (objects: KdpObject[]) => lists.push(objects);
const renderPicker = (items: { id: string; name: string }[]) => pickers.push(items);

function mockHost(...args: Parameters<typeof createMockHost>): MockHost {
  const host = createMockHost(...args);
  hosts.push(host);
  return host;
}

const orders: KdpObject = {
  metadata: { name: 'orders', namespace: 'default' },
  spec: { plan: 'small' },
};

beforeEach(() => {
  messages = [];
  themes = [];
  lists = [];
  pickers = [];
  hosts = [];
});

afterEach(() => {
  for (const host of hosts) host.close();
  vi.restoreAllMocks();
});

// README: Quick start
async function quickStart() {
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
}

// README: React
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

// README: React, enabled
function QueueDetails({ selected }: { selected?: string }) {
  const queue = useKdpObject('Queue', selected ?? '', {
    namespace: 'default',
    enabled: selected !== undefined,
  });

  if (queue.status === 'idle') return <p>Select a queue.</p>;
  if (!queue.data) return <p>Loading…</p>;
  return <pre>{JSON.stringify(queue.data, null, 2)}</pre>;
}

// README: React, write hooks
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

// README: React, polling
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

// README: Client
async function clientTour(client: KdpClient) {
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
  return { queues, queue, credentials };
}

// README: Field options
async function planPicker(client: KdpClient) {
  const plans = await client.getFieldOptions('Queue', 'spec.plan', 'default');
  renderPicker(plans.map(({ value, label }) => ({ id: value, name: label })));
}

// README: Errors
async function deleteWithErrors(client: KdpClient) {
  try {
    await client.deleteObject('Queue', 'orders', 'default');
  } catch (error) {
    if (!isKdpEmbedError(error)) throw error;
    if (error.isBoundary) showMessage('This extension may not delete queues.');
    else if (error.code === 'forbidden') showMessage('You may not delete this queue.');
    else showMessage(error.message);
  }
}

describe('README examples', () => {
  it('quick start handles a connection', async () => {
    const host = mockHost({ objects: { Queue: [orders] } });
    connectMock.mockResolvedValue({ status: 'connected', client: host.client });

    await quickStart();
    expect(connectMock).toHaveBeenCalledWith({ expectedOrigins: ['https://kdp.example.com'] });
    expect(themes).toEqual(['light']);
    expect(lists).toEqual([[orders]]);

    host.close();
    await vi.waitFor(() => expect(messages).toEqual(['The dashboard closed the connection.']));
  });

  it.each<[ConnectOutcome, string]>([
    [{ status: 'not-embedded' }, 'Open this page from the KDP dashboard.'],
    [
      { status: 'version-mismatch', hostProtocolVersion: '2.0' },
      'This page does not support dashboard protocol 2.0.',
    ],
    [
      { status: 'refused', reason: 'maintenance', hostProtocolVersion: '1.0' },
      'The dashboard refused this page: maintenance.',
    ],
    [{ status: 'timed-out' }, 'Could not connect to the dashboard.'],
  ])('quick start handles %o', async (outcome, message) => {
    connectMock.mockResolvedValue(outcome);
    await quickStart();
    expect(messages).toEqual([message]);
  });

  it('the React app reports a page that is not embedded', async () => {
    render(<App />);
    expect(await screen.findByText(/not-embedded/)).toBeInTheDocument();
  });

  it('the detail pane loads only once a queue is selected', async () => {
    const host = mockHost({ objects: { Queue: [orders] } });
    const get = vi.spyOn(host.client, 'getObject');
    const { rerender } = render(
      <KdpProvider client={host.client}>
        <QueueDetails />
      </KdpProvider>,
    );
    expect(screen.getByText('Select a queue.')).toBeInTheDocument();
    await act(async () => {});
    expect(get).not.toHaveBeenCalled();

    rerender(
      <KdpProvider client={host.client}>
        <QueueDetails selected="orders" />
      </KdpProvider>,
    );
    expect(await screen.findByText(/"plan": "small"/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('Queue', 'orders', 'default');
  });

  it('the delete button removes the queue from the list', async () => {
    const host = mockHost({ objects: { Queue: [orders] } });
    render(
      <KdpProvider client={host.client}>
        <Queues />
        <DeleteQueue name="orders" />
      </KdpProvider>,
    );
    expect(await screen.findByRole('listitem')).toHaveTextContent('orders');

    screen.getByRole('button', { name: 'Delete orders' }).click();
    await waitFor(() => expect(screen.queryByRole('listitem')).not.toBeInTheDocument());
    expect(host.objects.Queue).toEqual([]);
  });

  it('the delete button shows a failed delete', async () => {
    const host = mockHost({ objects: { Queue: [orders] }, fail: { deleteObject: 'forbidden' } });
    render(
      <KdpProvider client={host.client}>
        <DeleteQueue name="orders" />
      </KdpProvider>,
    );

    (await screen.findByRole('button')).click();
    expect(await screen.findByRole('alert')).toHaveTextContent('The platform denied the request');
  });

  it('the queue status polls until the queue is ready', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    try {
      const host = mockHost({ objects: { Queue: [orders] } });
      const ready: Queue = {
        ...orders,
        status: { conditions: [{ type: 'Ready', status: 'True' }] },
      };
      const get = vi
        .spyOn(host.client, 'getObject')
        .mockResolvedValueOnce(orders)
        .mockResolvedValue(ready);
      render(
        <KdpProvider client={host.client}>
          <QueueStatus name="orders" />
        </KdpProvider>,
      );
      await act(async () => {});
      expect(screen.getByText('Provisioning…')).toBeInTheDocument();

      await act(() => vi.advanceTimersByTimeAsync(2000));
      expect(screen.getByText('Ready')).toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(10_000));
      expect(get).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('the client tour runs against the mock host', async () => {
    const secret: KdpObject = {
      apiVersion: 'v1',
      kind: 'Secret',
      metadata: { name: 'orders-credentials', namespace: 'default' },
    };
    const host = mockHost({
      objects: { Queue: [orders] },
      related: { 'Queue/orders/credentials': [secret] },
    });

    const { queues, queue, credentials } = await clientTour(host.client);
    expect(queues).toEqual([orders]);
    expect(queue).toEqual(orders);
    expect(credentials).toEqual([secret]);
    expect(host.objects.Queue).toEqual([{ ...orders, spec: { plan: 'large' } }]);
  });

  it('the plan picker gets the field options', async () => {
    const host = mockHost({
      fieldOptions: { Queue: { 'spec.plan': [{ value: 'small', label: 'Small' }] } },
    });
    await planPicker(host.client);
    expect(pickers).toEqual([[{ id: 'small', name: 'Small' }]]);
  });

  it.each([
    ['not-consented', 'This extension may not delete queues.'],
    ['forbidden', 'You may not delete this queue.'],
    ['upstream', 'The platform failed to handle the request'],
  ])('error handling reports %s', async (code, message) => {
    const host = mockHost({ objects: { Queue: [orders] }, fail: { deleteObject: code } });
    await deleteWithErrors(host.client);
    expect(messages).toEqual([message]);
  });

  // README: Testing
  it('the mock host example', async () => {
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
  });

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
});

/** Drops imports, whitespace and trailing commas, so that line wrapping does not count. */
function normalize(code: string): string {
  return code
    .replace(/^import[\s\S]*?from '[^']+';$/gm, '')
    .replace(/\s+/g, '')
    .replace(/,([}\])])/g, '$1');
}

describe('README', () => {
  const readme = readFileSync(join(import.meta.dirname, '../README.md'), 'utf8');
  const tested = normalize(readFileSync(join(import.meta.dirname, 'readme.test.tsx'), 'utf8'));
  const examples = [...readme.matchAll(/```tsx?\n([\s\S]*?)```/g)].map(([, code]) => code!);

  it('has TypeScript examples', () => {
    expect(examples.length).toBeGreaterThan(5);
  });

  it.each(examples.map((code, index) => [index + 1, code] as const))(
    'example %i is tested in this file',
    (_, code) => {
      expect(tested).toContain(normalize(code));
    },
  );
});
