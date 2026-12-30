---
'@kubermatic/ui-kit': minor
---

New component `Terminal`, the screen and the keyboard for a program that runs somewhere else. It
uses the colours of the theme and does not connect to anything itself.

It has its own entry point, because it needs two more packages. Install `@xterm/xterm` and
`@xterm/addon-fit`, and import `Terminal` from `@kubermatic/ui-kit/terminal` and the styles from
`@kubermatic/ui-kit/terminal.css`. Nothing changes if you do not use it.
