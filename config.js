/* Windowsill configuration.
 * PLANTNET_KEY: Pl@ntNet API key from https://my.plantnet.org (free tier). The key is restricted to the app's
 * authorized domains in the Pl@ntNet account (lachork.github.io, localhost), which is why it can live in this
 * public file. 'YOUR_KEY' = plant ID is off; the scanner's color check still works. */
const PLANTNET_KEY = '2b10QKlE5grtfzJboxpRNl5Nfu';

/* Personal touches for the one person this copy is made for: the name in the greeting, a birthday greeting and a
 * note on Home. The edition for anyone (anyone/build.py) sets this to null: same app, no personal touches. */
const WINDOWSILL_PERSONAL = {
  name: 'Bri',
  birthday: { month: 8, day: 31 },            // August 31
  note: { text: 'Made this for you so you and your plants stay happy!', from: 'Logan :)' }
};
