# For Anastasia 💗

A password-protected photo site. It has one album per occasion, a "time together" counter (since 24 Aug 2025) and a love note.

## Adding photos

1. Make one folder per occasion inside `photos/`. You choose the name:
   - `photos/2025-08-24 Our First Date/` puts a date on the album and sorts it in timeline order.
   - `photos/Random Cute Ones/` makes an album with no date. These come after the dated ones.
2. Drop the photos and videos in. Supported: JPG, PNG, WEBP, GIF, MP4, MOV and WEBM.
   - **iPhone HEIC photos must be JPG.** On the iPhone, go to Settings › Camera › Formats › Most Compatible, or export them as JPG.
   - Videos have to be under **25 MB** each.
3. Optional extras in each folder:
   - `cover.jpg` is used as the album cover. Otherwise the first photo is used.
   - `note.txt` is a short message shown under the album title.
   - `captions.txt` holds descriptions under photos, one line per photo: `IMG_1234.jpg: your text`. The `.jpg` part can be left out. Photos without a line get no caption.
4. Commit and push. The site rebuilds itself in about 1 to 3 minutes.

Photos are resized for the web, and their location (GPS) data is removed.

## Music

Put songs (MP3 or M4A, under 25 MB each) in the `music/` folder. They play in filename order on a loop, so name them `01 - Song.mp3`, `02 - Other.mp3`. The number is hidden on the site. Music starts on the first tap or click, because browsers block sound before that. With no songs in the folder, the player is hidden.

## Editing text

`site.config.json` holds the headline, subtitle, love note, footer and start date.

## Hosting on Cloudflare Pages (free)

1. Go to dash.cloudflare.com › Workers & Pages › Create › Pages › Connect to Git, and pick this repo.
2. Use these build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variables: `SITE_PASSWORD` = your secret word (mark it as encrypted), and `NODE_VERSION` = `20`
3. Choose Save and Deploy.
4. To add your domain, go to the project › Custom domains › Set up a domain.

To change the password, change `SITE_PASSWORD` and redeploy. Everyone gets logged out.
