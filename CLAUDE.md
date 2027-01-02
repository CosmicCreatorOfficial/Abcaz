# Project rules

## UI/UX review before anything is shown

Every website, web page, app screen or artifact goes through the `ui-ux-master` agent before the finished version is published or shown.

1. Finish and test the page in a file.
2. Run `ui-ux-master` on it. Give it the file, who it is for, what they should be able to do, and what the person asked for in their own words. Don't tell it what you think is good or bad.
3. Fix everything under Must fix and Should fix, then have the same agent check again. If you disagree with a finding, say why to the person instead of dropping it.
4. Publish only once it approves. In the final message, say in a sentence or two what the review found and what changed.

A hook (`ux-review/gate.js`) refuses to publish a page whose exact contents were not approved. Approving is the reviewer's job, so never run `gate.js approve` yourself. Use `gate.js skip` only when the person asks to skip the review.

## Final quality check

After the UI/UX review, run the `quality-checker` agent on the finished product. Give it the address or files, what the person asked for in their own words, and what has already been checked. Fix what blocks launch, then have it check again. Launch only on SHIP, and tell the person what it found.
