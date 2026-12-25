# Plan 11: keep the Mac awake while a task is running

**Done when:** `pmset -g assertions` shows Runvia's hold while a task is working or waiting, and no hold once all tasks end or the helper closes.

## Behaviour
- Working and waiting for an answer both count. Finished and stopped tasks do not.
- Several tasks share one hold.
- Only idle sleep is held off: the screen can turn off, and closing the lid or choosing Sleep still sleeps the Mac.
- Applies on battery too.

## Built with
- `helper/src/keepAwake.ts`, using the Mac's own `caffeinate -i -w <helper pid>`. No database change, dependency or setting.
