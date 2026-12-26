# Runvia design (look A, cards)

Reference pictures are in `docs/design/`; reuse the styles in `docs/design/src/`.

## Colours (dark is default)

| Name | Dark | Light |
|---|---|---|
| background | #0D111B | #F6F7FB |
| surface | #171E2D | #FFFFFF |
| surfaceElevated | #20293B | #EBEFF8 |
| primary | #829DFF | #4D63D8 |
| primaryHover | #A1B5FF | #3D51C4 |
| primarySubtle | #222D4D | #E5EAFF |
| textPrimary | #F0F3FF | #141B2D |
| textSecondary | #8994AC | #58647D |
| textMuted | #65718A | #68748A |
| border | #2B354B | #DDE3EF |
| success | #34D399 | #15803D |
| warning | #FBBF24 | #B45309 |
| error | #FB7185 | #BE123C |
| info | #38BDF8 | #0369A1 |

Contrast rules:
- Do not use textMuted for text.
- Buttons filled with dark-theme primary use dark text.
- Light theme: keep small success, warning and primary text on background or surface only.

## Type

- Headings: Bricolage Grotesque 600/700. The brand is the picture `assets/wordmark.png` (white on transparent), coloured `textPrimary`, so it works in dark and light. It is not typed.
- Everything else: Figtree 400/500/600. Commands and pairing code: system monospace.
- Sizes: page title 28, headings 24/22/20/18, body 16/15/14, pairing code 36.

## Shape and spacing

- Spacing: 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 32, 48.
- Corners: inputs and command box 12, buttons 14, cards and dialogs 20, status pill 99.

## Screens

Each has `-desktop.jpg` and `-phone.jpg`.

- `01-home`: tasks, waiting ones first. The Mac status pill opens 05.
- `02-sign-in`: sign in and create account. "Forgot password?" opens 02b.
- `02b-forgot-password`: enter email, send a code.
- `02c-reset-password`: enter the emailed code and a new password, or resend the code.
- `03-connect-mac`: pairing code.
- `04-task` (and `04-task-stop`): activity, permission, question, follow-up, stop with confirm.
- `05-mac` (and `05-mac-disconnect`): online state, "Change main folder" link, disconnect with confirm, sign out.
- `06-home-new-task` (and `06-home-new-task-offline`): home with "New task"; disabled while the Mac is offline.
- `07-new-task`: pick a project or a new one, Claude or Codex, type the task.
- `07b-trust`: asked once before using a folder's own settings.
- `08-new-project`: name a new folder.
- `09-long-approval`: first part of a long request, with "Read all".
- `09b-long-approval-full`: the whole request, Approve once and Deny fixed at the bottom.
- `10-main-folder`: the folder in use, a picker for a new one and "Change"; then the waiting, "Changed" or "Not changed" card.
