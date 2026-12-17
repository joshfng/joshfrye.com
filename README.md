# joshfrye.com

Personal site built with Jekyll 4. Deployed to GitHub Pages by GitHub Actions.

## Requirements

- Ruby 4.0 (pinned in `mise.toml`; install with [mise](https://mise.jdx.dev/))
- Bundler
- [Git LFS](https://git-lfs.com/) (videos under `assets/videos/` are LFS
  objects)
- `ffmpeg` and ImageMagick (`magick`) for the media scripts in `bin/`

## Development

Start the local server:

```sh
bin/dev
```

It runs `bundle install` if needed, then
`jekyll serve --livereload --incremental --drafts`. The site is at
`http://localhost:4000`.

## Build

```sh
JEKYLL_ENV=production bundle exec jekyll build
```

This is what CI runs. Output goes to `_site/`, which is not committed.

## Content

| Section    | Source       | URL            | Notes                          |
| ---------- | ------------ | -------------- | ------------------------------ |
| Blog posts | `_posts/`    | `/blog/`       |                                |
| TIL        | `_til/`      | `/til/`        | Filterable by `lang`           |
| Tweets     | `_tweets/`   | `/tweets/`     | Created with `bin/tweet`       |
| About / CV | `about.md`   | `/about/`      | From `_data/cv.yml`            |
| Tags       | front matter | `/tags/`       | Per-tag pages (autopages)      |
| Categories | front matter | `/categories/` | Per-category pages (autopages) |

`/projects/` is a redirect stub to the GitHub profile; the old generated
projects section was removed.

### Blog posts

Create `_posts/YYYY-MM-DD-slug.md`:

```yaml
---
title: "Post title"
date: 2026-05-17
categories: [cars, hardware-hacking]
tags: [kubernetes, networking]
excerpt: "One-sentence teaser shown on index pages."
description: "Optional subtitle shown under the title."
---
```

An image on a line of its own (`![Alt text](/assets/images/posts/x.jpg)`) is
wrapped in a `<figure>` with the alt text as its caption by
`_plugins/figures.rb`. Posts with three or more `##` headings get an "On this
page" list beside them.

### TIL entries

Create `_til/YYYY-MM-DD-slug.md`:

````markdown
---
title: "Short descriptive title"
date: 2026-05-17
lang: bash # required, drives the language filter on /til/
tags: [shell, cli]
---

One to three sentence explainer.

```bash
# code snippet here
```
````

### Tweets

`bin/tweet` writes `_tweets/YYYY-MM-DD-slug.md`, processes any attached media,
and commits the result as `Tweet: <title>`. It does not push.

```sh
bin/tweet "Some text"
bin/tweet "Some text" --image ~/Pictures/photo.jpg
bin/tweet --video ~/Videos/clip.mp4              # title comes from the file name
bin/tweet --video clip.mp4 --image thumbnail.png # image becomes the poster
```

- Images are resized to at most 1600px and stripped of metadata with ImageMagick
  into `assets/images/tweets/`.
- Videos are re-encoded to H.264/AAC with ffmpeg into `assets/videos/` (Git
  LFS). A poster is generated with `bin/poster` unless `--image` is given.
- A 1200x630 social card (`og:image`) is generated with `bin/card` into
  `assets/images/tweets/cards/`.

`bin/poster <video>` and `bin/card <image>` can also be run on their own to
regenerate a poster or card.

A tweet's page has no headline: the text is the content, and the title only
feeds the browser tab, the feed and alt text. Media-only tweets show no text.

### CV and resume

Edit `_data/cv.yml` for the `/about/` page. The PDF linked from it lives at
`assets/documents/Josh_Frye_Resume.pdf`; replace that file to update it.

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`, which builds with
`JEKYLL_ENV=production` and publishes `_site/` to GitHub Pages. It can also be
run by hand with `workflow_dispatch`.

There is no Cloudflare or other CDN in front of the site. GitHub Pages serves it
directly, so server-side redirects and `_redirects`/`_headers` files are not
available; use a meta-refresh stub page for redirects.

### Domain and DNS

DNS for `joshfrye.com` is managed at GoDaddy. The apex points at GitHub Pages
and `www` redirects to it:

| Type  | Name  | Value                |
| ----- | ----- | -------------------- |
| A     | `@`   | `185.199.108.153`    |
| A     | `@`   | `185.199.109.153`    |
| A     | `@`   | `185.199.110.153`    |
| A     | `@`   | `185.199.111.153`    |
| CNAME | `www` | `joshfng.github.io.` |

The `CNAME` file at the repo root holds the custom domain. In the repo's
**Settings → Pages**, **Source** is **GitHub Actions**, the custom domain is
`joshfrye.com`, and **Enforce HTTPS** is on.
