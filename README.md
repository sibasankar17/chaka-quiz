# ଚକ · Chaka

A small framework for quizzes made from a list of questions.
You write one file with questions; you get a web page for the phone that also works without a signal.

It was made for the Konark quiz of a family gathering: 24 questions, 24 spokes, all in Odia.
Its first version, made before this framework, is here to play: https://sibasankar17.github.io/chaka/

## Your first quiz

You need [Node.js](https://nodejs.org) 22.12 or newer. Get the framework:

```sh
git clone https://github.com/sibasankar17/chaka-quiz.git
cd chaka-quiz
npm install
```

Begin a quiz. Its name may have small letters, digits and `-`:

```sh
npm run quiz -- new capitals
```

Open `quizzes/capitals/questions.md` and replace everything in it with your own questions:

```markdown
# Capitals

1. What is the capital of France?
- Lyon
- Paris *
- Nice
> A tower of iron stands there. It was built for a fair in 1889 and should have been taken down after 20 years.

2. What is the capital of Japan?
- Tokyo *
- Kyoto

3. What is the capital of Australia?
- Sydney
- Melbourne
- Perth
- Canberra *
> Two big cities both wanted to be the capital. So a new one was built between them.
```

- 3 to 40 questions, each with 2 to 4 answers.
- `*` marks the right answer.
- `>` begins a short story that helps to find it. You may leave it out.

Look for mistakes. Each one is shown with its file and line:

```sh
npm run quiz -- check capitals
```

Play it at the address that is shown. When you save `questions.md`, the page changes at once. `Ctrl+C` ends it:

```sh
npm run quiz -- dev capitals
```

Make the finished page, and look at it:

```sh
npm run quiz -- build capitals --show
```

The page is in `dist/capitals/`. Copy this folder to any web host; it needs no server of its own.
The right answers are inside the page: fine for fun, not for prizes.

## More than questions

Everything else has a default. To change it, put these beside `questions.md`:

| File | What it is for |
|---|---|
| `quiz.ts` | Options, words in another language, colours of the page, voices, pictures |
| `look.ts` | Your own sounds and colours |
| `screens.ts` | Your own entrance, your own board, and a place where everybody's answers stand together |
| `more/` | Small quizzes that come along, each in a folder of its own: see [Small quizzes beside a big one](#small-quizzes-beside-a-big-one) |
| `public/` | Files for the page: `voice/f/01.mp3`, `voice/m/01.mp3`, `art/*.webp`, `snd/*.mp3` |

A small `quiz.ts`:

```ts
import type { QuizFile } from "../../engine/quiz";

export default {
  options: { help: true },
  words: { start: { enter: "Let's go" } },
} satisfies QuizFile;
```

| Option | What it does |
|---|---|
| `help` | After a while the game makes a guess |
| `together` | Everybody plays the same event, with an organiser. Needs the server |
| `secret` | Only the server knows the right answers. Then `questions.md` must not have a `*` |
| `draw` | At the end questions are drawn: extra points for whoever chose the drawn answer |
| `groups` | Teams, for example villages |
| `others` | Tells how many others chose the same answer |
| `twice` | The numbers of questions where the story comes after the answer, and the answer may be changed. Needs `secret` |
| `ai` | An AI helps the narrator: the rules still decide when something is said, it picks the recorded line that fits, and now and then adds a short line of its own. It gets the numbers of how the player plays (pace, stories, changes …) under an identifier made up for that one game, never a name, a question or an answer. Any provider with an address in the style of OpenAI will do (Gemini, OpenAI, Claude, Groq, Mistral, OpenRouter, Ollama …): the list `AI` in `wrangler.jsonc` and a secret key for each. The organiser switches between them, and one steps in when the other is busy. Without them, or without a signal, the rules go on alone |

`secret`, `draw`, `groups`, `others` and `ai` need `together`. A combination that does not work is named by `check`. All words are in `engine/words.ts`. `quizzes/konark/` uses everything.

## Voices

```sh
npm run quiz -- voice capitals
```

writes `lines.json`: every sentence that can be spoken, by the name of its clip. Have them read by a voice model or by somebody you know,
and choose the best try for each one. Then bring the clips in, as a ZIP file or a folder:

```sh
npm run quiz -- voice capitals clips.zip
```

- Finished clips are called `voice/f/01.mp3` (female) and `voice/m/01.mp3` (male).
- The folder of our voice notebook (`state.json` and `takes/`) is understood too. It has several tries for each sentence, and only a chosen one is taken.
  With `--take=1` the first try is taken wherever nobody has chosen.
- A clip whose sentence has changed since is left out, and you are told.

For the small quizzes in `more/` there is one step for all of them: `npm run quiz -- voice capitals/more` writes one `lines.json`, and with a ZIP that has a folder
for each quiz (`rivers/voice/f/01.mp3`) every clip goes where it belongs. A quiz without clips shows its stories only as text; as soon as they are there, they can be heard.

To review them, open `/voices.html` on the dev server. It lists every line with its recordings: listen to one or to the whole list, mark each recording
“Good” or “Again”, write a note, and copy the names of what is missing or has to be made again. Marks and notes are kept in `voice.json` beside
`questions.md`; a mark goes when the recording or its sentence changes. The page is not part of the finished quiz.

## Playing together

`server/` is a small Cloudflare Worker that keeps the event, marks the answers and updates every screen.

1. Set `together: true` in `quiz.ts`.
2. Copy `server.ts` and `wrangler.jsonc` from `quizzes/konark/` into the folder of your quiz. In `wrangler.jsonc`, write your own name for the Worker and the name of your quiz in `assets`: then the Worker serves the finished page too, at the same address.
3. In `public/config.js` of your quiz, write `const API=location.origin;`. While it is empty (`""`), the page shows a demo with made-up people.
   Is the page on another web host? Then leave out `assets`, write the address of the Worker here, and the address of the page as `ORIGINS` under `vars` in `wrangler.jsonc`.
4. Build the page (`npm run quiz -- build <name>`), then deploy the Worker from the folder of your quiz. If Cloudflare does it from GitHub: root directory `quizzes/<name>`, build command `cd ../.. && npm run quiz -- build <name>`. In Cloudflare, add the secret `ADMIN_TOTP` (the key of the organiser's authenticator app, see below) and, with `secret: true`, `ANSWER_KEY` (one letter for each question, `A` to `D`). Never write them into a file here.

The organiser's page is `organiser.html`, beside the quiz. It starts the countdown, closes the quiz and shows the winners.

The organiser signs in with the six digits of an authenticator app and then stays signed in for 14 days. `npm run quiz -- totp` makes the key for it:
scan the QR code with the app, and set the same key as the secret `ADMIN_TOTP`. The key is shown once and saved nowhere.
Phone lost? Run it again and replace the secret; the old key and everybody who was signed in are out at once.

On a test server of your own, the variable `OPEN_DESK=1` opens the organiser's page without a code. It is for development only: never set it in Cloudflare.

### Visitors

With `groups`, somebody may belong to none of them. Name a group for them in `quiz.ts`:

```ts
event: { visitors: "Guests" },
```

Whoever opens the page with `#visitor` at the end of its address plays in that group: they are not asked where they are from, and at the end they see their own answers and how many were right.
They are never among the winners, in the draw or in the comparison of the groups. The organiser sees them marked as visitors. Somebody chose it by mistake? Correct the village on the organiser's page, and the entry is in the contest; the other way round works too.

### Small quizzes beside a big one

Every folder in `more/` of a quiz is a small quiz of its own, with its `questions.md` and, if needed, `quiz.ts` and `look.ts`. `check` and `build` take them along: `quizzes/capitals/more/rivers/` becomes `dist/capitals/more/rivers/`, at the same address as the big quiz.
They need no server, no name and no signal after the first visit. Their right answers are inside the page, so they must not ask what the big quiz asks.
Give each folder a name that no other quiz at the same address has: what a phone remembers is kept under it.

`way` in `quiz.ts` puts a line that leads to another page on the first screen, and at the end of a quiz for one:

```ts
way: { href: "more/", text: ["Not one of us? Play too!"], visitor: ["More quizzes"] },      // `visitor`: for somebody who already plays as one
```

The Konark quiz has twelve: four topics, each in Odia, Hindi and English. The page that offers them is `quizzes/konark/public/more/index.html`. For a new topic, add its folders and its links there; `npm test` compares the two.

## Working on the framework

| Folder | What is in it |
|---|---|
| `quizzes/` | One folder for each quiz. Nothing outside it knows any of them |
| `engine/` | The rules, without a browser or a server |
| `web/` | The page (Svelte) and its offline worker `sw.js` |
| `server/` | The event server |
| `tools/` | The `quiz` commands and the build |
| `tests/` | `npm run check` checks the types, `npm test` the rules |

The framework knows questions, answers, stories and a **board**: the picture that shows which questions are open, and lets one be picked. Its own board is a set of numbered tiles.
A quiz may bring another one in `screens.ts`; `web/src/own.ts` says what each part is given and may do. The wheel belongs to Konark alone.

The game keeps itself, its voices and its pictures on the phone. After the first visit it opens and plays without a signal (browsers allow this only on `https` or `localhost`).
A new version replaces the old one only when all its parts have arrived.

## Thanks

- The voices of the Konark quiz and its small quizzes were made with [Maya 2 Native](https://huggingface.co/maya-research/maya2-native) by Maya Research (Apache 2.0). They are made by a computer, not real people.
- Its font is Baloo Bhaina 2 by Ek Type (SIL Open Font License 1.1).
- Its pictures were made with OpenAI's image tool in Codex, and its sounds of wood, stone and bell with Sound.
