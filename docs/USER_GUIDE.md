# User Guide

## First run

1. Launch PrashtechXAI.
2. Go to **Settings** and add a Gemini API key (see API_SETUP.md).
3. You're ready — Free Mode is already on.

## Home

A dashboard with provider/model/connection/mic/privacy status, quick-start
buttons, recent sessions, usage overview, and system status.

## AI Chat

- Type a message and press **Enter** (Shift+Enter for a newline).
- Responses **stream** in real time with markdown and copyable code blocks.
- Attach images (sent to vision models) or text documents with the clip button.
- **New / rename / delete** conversations in the left list.
- **Stop** a response mid-stream, or **regenerate** the last answer.
- Everything is saved locally in SQLite.

## Live Assistant

1. Press **Start**. Grant microphone permission when asked.
2. Speak. Your speech is transcribed live (Web Speech API).
3. Detected questions are answered automatically (toggle *Auto-answer*), or type a
   question and press **Ask**.
4. **Pause / Resume / Stop** anytime. Choose mic device, language, and length.

**Testing microphone capture:** watch the mic level meter move when you speak. If
it doesn't, pick a different device in the dropdown or check OS mic permissions.
System-audio (other participants) capture needs an OS loopback device — see
TROUBLESHOOTING.

## Meeting Assistant

1. Tick the **consent** checkbox (required — get everyone's agreement first).
2. **Start transcription.** A clear red *Recording* indicator shows.
3. Generate **Summary**, **Key points**, or **Action items** from the transcript.
4. **Save** to store the meeting locally and export markdown.

## Interview Practice

Choose technical / HR / coding, a target role, optionally paste a JD and resume,
and toggle **mock interview** (one question at a time). Start to practice with
suggested answers and feedback.

## Resume & Projects

Build the knowledge the Interview Copilot uses:

1. **Resume & Profile** tab — upload a `.txt`/`.md` resume (or create one) and fill
   the structured fields (name, headline, summary, skills, experience, education).
   Click the **star** to make a resume *active* — the active resume is loaded into
   the Copilot.
2. **Project Details** tab — add each project with full details (problem, tech,
   architecture, **your personal contribution**, challenges, solutions, results,
   limitations, future work, GitHub). The Copilot retrieves the most relevant
   project automatically when you get a project question.

Everything is stored locally.

## Interview Copilot (real-time resume answers)

Real-time, resume-grounded answers for **mock interviews or interviews where AI
assistance is explicitly permitted**.

1. Tick the **consent** box (mic capture + resume processing).
2. Press **Start**. Speak your question — the Copilot detects a complete question,
   classifies it, pulls the right resume/project context, and streams a
   first-person, speakable answer to the page **and the floating overlay**.
3. Or type a question and press **Ask AI**.

Controls:
- **Auto Answer** — answer detected questions automatically.
- **Smart mode** — auto-pick the answer style per question, or choose a mode
  manually: Quick (15–30s), Standard (30–60s), Detailed (1–2 min), Technical,
  Project, Introduction, or STAR.
- **Context toggles** — Resume / Projects / Job Description.
- **Shorten / Expand / Regenerate** the last answer; **Copy** any answer.
- **Language** — English, Kannada, Hindi and more.

Integrity: the Copilot answers **only** from your resume/project context, never
invents experience, and clearly flags missing information instead of guessing. It
respects Free Mode and does not bypass assessment, monitoring or proctoring.

## Coding Assistant

A chat tuned for code: generation, explanation, debugging, Big-O analysis, SQL,
multiple languages. Attach a screenshot of code or an error to analyze it.

## Screen Analysis

- **Capture screen** (you pick the source; one frame only) or **Upload image**.
- Adjust image quality, pick a preset question or type your own, press **Analyze**.
- Nothing is uploaded until you press Analyze — there is no background capture.

## Knowledge Base

Upload TXT / Markdown / JSON / CSV files, then ask questions; answers cite the
documents used. (PDF/DOCX: convert to text or paste the content for now.)

## Session History

Search, filter by type, rename, delete, or export any session to TXT / Markdown /
JSON. Clear all history in one click. Set data retention in Settings.

## API Usage

Live estimated requests, tokens, audio seconds and cost for session / today /
month, Free Mode state, and a session budget warning. Costs are **estimates**, not
provider-reported billing.

## Floating Overlay

Toggle from the top bar, tray, or `Ctrl+Shift+Space`. Drag by its header, adjust
transparency and size in Settings, switch compact/expanded, copy the last answer.

## Keyboard shortcuts (defaults)

| Action | Shortcut |
|--------|----------|
| Show/hide overlay | `Ctrl+Shift+Space` |
| Start/stop microphone | `Ctrl+Shift+M` |
| Ask AI | `Ctrl+Shift+A` |
| Capture screenshot | `Ctrl+Shift+S` |
| Pause assistant | `Ctrl+Shift+P` |
| Copy latest response | `Ctrl+Shift+C` |
| Emergency hide | `Ctrl+Shift+H` |
| Open dashboard | `Ctrl+Shift+D` |

Change or disable any of them in Settings → Keyboard Shortcuts (conflicts are
detected before saving).

## Testing screen-sharing privacy

See PRIVACY.md for the full verification checklist.
