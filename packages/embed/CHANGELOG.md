# @kubermatic/embed

## 0.2.0

### Minor Changes

- [#126](https://github.com/kubermatic/ui-kit/pull/126) [`e3c9da3`](https://github.com/kubermatic/ui-kit/commit/e3c9da3c0e754db71d602ff0b84cbf4ff16f4233) Thanks [@mstruebing](https://github.com/mstruebing)! - Add data hooks to `@kubermatic/embed/react`, so that extensions no longer write effect and state
  handling around the client themselves.
  
  `useKdpList`, `useKdpObject`, `useKdpRelated`, `useKdpFieldOptions` and `useKdpCan` load through the
  provider's client and return `{ status, data, error, refreshing, refetch }`. They send their request
  on mount and when an argument changes by value, apply only the latest response, and keep their data
  while refreshing, after a failed refetch and after a disconnect. Nothing is cached or shared between
  hooks. Each takes an optional `enabled`, `true` by default: while it is `false`, the hook reports
  `idle`, sends no request, does not refresh or poll, and `refetch` does nothing.
  
  `useKdpCreate`, `useKdpPatch` and `useKdpDelete` return
  `{ mutate, mutateAsync, status, error, reset }`. `mutate` and `mutateAsync` take the client method's
  arguments after the kind. `mutate` never rejects: it resolves with the result, or with `undefined`
  when the write failed, which `status` and `error` report. `mutateAsync` resolves or rejects like the
  client method, for `try`/`catch`. Once a write through the provider's client settles, from these
  hooks or from `useKdp().client`, mounted reads of the written kind refresh, as do reads of the kinds
  in `invalidates`; `useKdpRelated` and `useKdpFieldOptions` refresh after a write of any kind. This
  happens after a failed write too, since a timed-out write may still have been applied, except when
  the Dashboard refused it (error kind `boundary`). Writes made on a client obtained elsewhere do not
  refresh hooks.
  
  `useKdpList`, `useKdpObject` and `useKdpRelated` take an optional `refetchIntervalMs`: a number of
  milliseconds (at least 1000), `false`, or a function of the current data, e.g. to poll until an
  object is ready. Polling pauses while the page is hidden. The result and option types are exported
  as well.

## 0.1.0

### Minor Changes

- [#94](https://github.com/kubermatic/ui-kit/pull/94) [`e9e4a85`](https://github.com/kubermatic/ui-kit/commit/e9e4a85cf524bcb30f3a30f92b9189b84e521fcd) Thanks [@mstruebing](https://github.com/mstruebing)! - Add `@kubermatic/embed`, the client for pages embedded in the KDP Dashboard as `embedded` UI
  extensions.
  
  `connect({ expectedOrigins })` performs the `postMessage` handshake with the Dashboard and
  resolves with `connected`, `not-embedded`, `version-mismatch`, `refused` (with the Dashboard's
  reason) or `timed-out`. `expectedOrigins`
  is required: list the Dashboard's origins, or pass `'*'` to accept any framing parent. An
  `AbortSignal` stops a pending handshake. The connected client reads and changes the service's
  objects (`listObjects`, `getObject`, `createObject`, `patchObject`, `deleteObject`, `getRelated`),
  gets the value choices the CRD declares for a field (`getFieldOptions`), asks `can()`, and
  follows the Dashboard's theme. Failures are `KdpEmbedError`s whose `kind` tells a Dashboard
  refusal (`boundary`) from a platform or transport failure.
  
  `@kubermatic/embed/react` adds `KdpProvider`, `useKdp` and `useKdpTheme`, and
  `@kubermatic/embed/testing` adds `createMockHost` for unit tests without a Dashboard. The mock
  host checks payload shape, scope and namespaces as the Dashboard does. See the package README for registering
  an extension, consent and the required framing headers.
