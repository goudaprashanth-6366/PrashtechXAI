# Troubleshooting

## App won't start / native module error

If you see an error loading `better-sqlite3`:

```bash
npm run rebuild      # rebuild native module for Electron's ABI
```

Never disable the Electron sandbox to work around startup problems.

On headless or minimal systems, Electron needs `libnss3`, `libgtk-3-0`, `libgbm1`:

```bash
sudo apt-get install -y libnss3 libgtk-3-0 libgbm1
```

## "No API key is configured"

Add a key in **Settings → AI Provider & API Keys**, or set `GEMINI_API_KEY` in your
environment before launching. Use **Test connection** to confirm.

## "The API key is invalid" / revoked

Re-create the key at <https://aistudio.google.com/app/apikey> and use **Replace**.

## "Free quota exhausted" / rate limited

You've hit the free-tier limit. Wait and retry (the app backs off automatically),
switch to another free model, or try the local Ollama provider.

## Free Mode blocked my model

Free Mode only allows verified free-tier models. Pick a free model, or turn Free
Mode off in Settings if you intend to use paid models.

## Microphone not working

- Grant mic permission when prompted by the OS.
- Pick the correct device in Live Assistant or Settings → Audio.
- Watch the level meter — if it stays flat, the device isn't delivering audio.
- On Linux, check `pavucontrol` / system sound settings for the input device.

## Transcription says "not available"

Live transcription uses the browser **Web Speech API**, which some Electron/Chromium
builds don't ship. You can still type questions and use the mic level meter.
System-audio (other participants) capture requires an OS loopback device
(e.g. PulseAudio monitor on Linux, VB-Cable on Windows, BlackHole on macOS).

## Screen capture is blank or cancelled

Grant screen-recording permission (macOS: System Settings → Privacy → Screen
Recording). On Wayland, the OS portal picker must allow the share.

## Overlay not visible / not on top

Toggle it with `Ctrl+Shift+Space`. On some Wayland compositors always-on-top is
restricted; try X11 session or move the overlay to a visible workspace.

## Privacy status says Unsupported/Limited

That is correct on Linux — see PRIVACY.md. Use a window/tab share or a second
display instead of entire-screen sharing.

## Reset everything

Delete the local data directory (this removes history, keys and settings):

```bash
rm -rf ~/.config/PrashtechXAI
```
