# Video studio

The 10 GitHub repos from the "turn Claude into your video editor" reel, installed with one command.

## Use it

Open this project in Claude Code and say what you want:

- "Make a 20 second reel about why sleep matters"
- "Edit this clip into a reel" (attach the clip)
- "Cut this long video into 3 shorts"

## Your video editor

`video/editor` turns your own recordings into a finished reel, following Michael Ly's guide
[How to Edit Your Videos With AI](https://milleemd.com/guides/claude-x-remotion/). The playbook Claude follows is
`.claude/skills/video-editor/SKILL.md`: plain text that you can change by asking.

1. **Set your look (once).** "Set up my brand sheet from [your website or a past video]."
2. **Edit.** Attach your clips and say: "Edit these clips into one reel. Cut the dead air, add my captions, and plan a graphic for each section. Storyboard it for me to review."
3. **Give notes by your words, not the clock.** "When I say 'gone viral', show the stat full screen."
4. **Teach it.** "Add that to my editing skill so you do it every time."

Film with room above your head: titles and graphics go there.

| Put this | Here |
| --- | --- |
| Clips | `video/editor/public/recordings/` |
| Screen recordings | `video/editor/public/screen-recordings/` |
| Pictures | `video/editor/public/images/` |
| Your sounds, named by what they sound like | `video/editor/public/sound pack/` |
| Your music | `video/editor/public/music pack/` |

This repo is public, so clips, music, pictures and finished videos are never saved to GitHub. In a cloud session, download what you want to keep.
Remotion is free for individuals and teams of up to 3.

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
