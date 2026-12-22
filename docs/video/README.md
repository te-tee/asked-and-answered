# Video kit

The finished demo video: https://youtu.be/lR1rg25mGbc (4:22).

- `intro.mp4` (12 s, 1080p): the cold open. A request arrives, is asked again twice, then "About 1 in 3" from Barnet's
  real log, then the name.
- `outro.mp4` (7 s): the three parts of the app and the sandbox link.
- `../img/thumbnail.png` (1280×720): the YouTube thumbnail.
- `transcript.txt`: the narration from `docs/DEMO_SCRIPT.md`.
- `subtitles.srt`: the same words with their times, for YouTube's subtitles.
- `youtube.txt`: the video's title and description.

The clips and the thumbnail are drawn from `scripts/video/scenes.html`, frame by frame. To change a word and render again:

```
npm i --no-save puppeteer-core
CHROME="/path/to/Chrome" node scripts/video/render.mjs docs/video intro outro
CHROME="/path/to/Chrome" node scripts/video/render.mjs docs/img thumb
```

It needs ffmpeg. Every figure on the cards comes from [docs/proof/RESULTS.md](../proof/RESULTS.md).
