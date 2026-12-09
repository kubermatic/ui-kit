---
'@kubermatic/embed': minor
---

Add data hooks to `@kubermatic/embed/react`, so that extensions no longer write effect and state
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
