# Video studio

The 10 GitHub repos from the "turn Claude into your video editor" reel, installed with one command.

## Use it

Open this project in Claude Code and say what you want:

- "Make a 20 second reel about why sleep matters"
- "Edit this clip into a reel" (attach the clip)
- "Cut this long video into 3 shorts"

## Edit your own footage

1. Film yourself on your phone, held upright. Pause a second, then say a line again if you mess up. Leave the mistakes in.
2. Open this project in Claude Code, attach the clip and say "edit this into a reel". Paste your script if you have one.
3. Claude removes mistakes and pauses, adds captions, zooms, graphics and sound, and sends you the video. Say what to change in plain words.

Big files: if a clip will not attach, put it in Google Drive and give Claude its name.

## Install or repair

    bash video/setup.sh
    bash video/check.sh

Works on Linux and Mac. It uses about 5 GB. Start a new Claude Code session after the first install.

## What is installed

| # | Tool | From | Notes |
| --- | --- | --- | --- |
| 1 | Ghost Editor | kurbaitaev/ghost-editor | Built for Mac; the author has not tested Linux |
| 2 | FFmpeg Skill | kajisho5/ffmpeg-skill | |
| 3 | Claude Shorts | AgriciDaniel/claude-shorts | |
| 4 | MotionClone | blixvip/MotionClone | Downloaded only. Needs Windows and a ChatGPT account |
| 5 | Motion Skills | iart-ai/motion-skills | |
| 6 | yt-dlp | yt-dlp/yt-dlp | Only download videos you own or may reuse |
| 7 | Whisper | openai/whisper | |
| 8 | Three.js Skills | CloudAI-X/threejs-skills | |
| 9 | HyperFrames | heygen-com/hyperframes | Its "reverse any video" skill needs a paid plan |
| 10 | Awesome Claude Video Skills | zhuyansen/awesome-claude-video-skills | A list to search |
| 10 | motion-graphics | Barty-Bart/motion-graphics | The repo the reel shows on screen for #10 |

The reel gives names, not links, so these are the best matches found by name and description.
The skill repos are locked to the versions in `repos.txt`. To update one, change its commit there and run setup again.

## Optional

A free Gemini key (https://aistudio.google.com/apikey) turns on Ghost Editor's B-roll check. It sends video frames to Google.
Put `GEMINI_API_KEY=...` in `~/.claude/skills/ghost-editor/.env`.
