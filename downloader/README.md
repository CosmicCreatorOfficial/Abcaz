# Quick MP4

A free YouTube-to-MP4 downloader that runs on your own computer. No ads, no account.

## Start it

1. Install [Python](https://www.python.org/downloads/) 3.10 or newer, if you don't have it.
2. Unzip this folder, then:
   - **Windows:** double-click `Start-Windows.bat`
   - **Mac:** open Terminal, type `python3 ` (with a space), drag `downloader.py` into the window, press Enter.
     `Start-Mac.command` does the same by double-click, but macOS may block it the first time.
   - **Linux:** `python3 downloader.py`
   - **PyCharm:** open the whole `downloader` folder, then run `downloader.py`.
3. A page opens in Chrome (or your default browser if Chrome isn't installed). If it doesn't,
   go to http://localhost:8765 yourself. Paste a link and the file lands in your Downloads folder.

The first start takes a minute to install its parts into `~/.quick-mp4`. Later starts are
quick, with an update check once a day. Keep the black window open while downloading.

## Good to know

- Chromebooks need Linux turned on. School-managed laptops may block Python or YouTube.
- If downloads stop working, close and reopen the app. To force an update, delete `~/.quick-mp4`.
- "Highest available" can use newer video formats that some older players can't open.
- Download only videos you made, that are free to reuse, or that you have permission to save.
  YouTube's terms restrict downloading outside its own tools.
