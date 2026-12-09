# Ethiopia Data Visualizer: Apps, Posts, and Datasets

Since the goal is a simple, glorified data visualizer, build it as a **static site**: download each dataset once, clean it to CSV/JSON, and render it with Chart.js or Plotly (Leaflet for maps). No backend is needed, and you only re-fetch when the data updates.

## The apps to build

### 1. Ethiopia vs East Africa explorer

A dropdown for the indicator and checkboxes for countries (Ethiopia, Kenya, Rwanda, Tanzania, Uganda, etc.) that draw a line chart.

- **Data:** World Bank API, no key needed. Example: `https://api.worldbank.org/v2/country/ETH;KEN;RWA/indicator/NY.GDP.MKTP.KD.ZG?format=json&per_page=100`
- **Useful indicator codes:** `NY.GDP.MKTP.KD.ZG` (GDP growth), `SP.POP.TOTL` (population), `IT.NET.USER.ZS` (internet users %), `FP.CPI.TOTL.ZG` (inflation), `SP.DYN.LE00.IN` (life expectancy), `SE.ADT.LITR.ZS` (literacy), `PA.NUS.FCRF` (official exchange rate, annual)
- **Posts it feeds:**
  - "Ethiopia's internet users: 2005 vs 2024"
  - "Who grew faster in the last decade?"
  - "Life expectancy gains across East Africa"

### 2. Regional choropleth map

Pick an indicator and see Ethiopia's regions shaded by value, with a hover tooltip.

- **Boundaries:** geoBoundaries (geoboundaries.org, ETH ADM1 and ADM2 GeoJSON) or HDX admin boundaries
- **Values:** HDX (data.humdata.org) for food security and displacement, DHS Program for regional health and education stats (free registration), Ethiopian Statistics Service for regional figures
- **Posts:** "Stunting rates by region," "Literacy by region," "Population by region"

### 3. Population pyramid and population growth

An animated or slider-driven pyramid by year, with a projection toggle.

- **Data:** UN World Population Prospects (population.un.org/wpp, free CSV download), or World Bank age-structure indicators
- **Posts:** "Ethiopia's median age is \~19," "Population when you were born vs now"

### 4. Trade and exports explorer

A treemap or bar chart of top exports (coffee, sesame, gold, flowers) and a table of top partner countries.

- **Data:** Harvard Atlas of Economic Complexity (atlas.cid.harvard.edu, CSV download) or OEC. UN Comtrade has a free API but with rate limits.
- **Posts:** "Where Ethiopian coffee goes," "Ethiopia's top 10 exports," "Who we buy from vs who we sell to"

### 5. Agriculture dashboard

Production of coffee, teff, wheat, and maize over time, with area harvested and yield.

- **Data:** FAOSTAT bulk download (fao.org/faostat, "Crops and livestock products," filter to Ethiopia)
- **Posts:** "Teff production growth," "Wheat self-sufficiency push," "Coffee yield trend"

### 6. Rainfall and temperature viewer

Pick a city (Addis, Bahir Dar, Mekelle, Hawassa, Dire Dawa) and see monthly rainfall and temperature over the years.

- **Data:** Open-Meteo historical API, free and no key: `https://archive-api.open-meteo.com/v1/archive?latitude=9.03&longitude=38.74&start_date=2000-01-01&end_date=2024-12-31&daily=precipitation_sum,temperature_2m_mean`
- **Posts:** "Addis rainy season, 20 years compared," "Hottest years on record in Dire Dawa"

### 7. Birr exchange rate tracker

A line chart with event annotations (the 2024 float, for example).

- **Data:** National Bank of Ethiopia publishes daily rates, but not in a clean API, so you would scrape or manually collect. For a quick start, use the World Bank annual series (`PA.NUS.FCRF`) and add recent monthly data from NBE.
- **Caveat:** This is the hardest dataset to automate, so build it after the others.
- **Posts:** "Birr vs USD over 10 years," "Before and after the float"

### 8. Energy and electricity

Electricity access, hydropower share, and renewable generation over time.

- **Data:** Our World in Data (ourworldindata.org, every chart has a "Download" button with CSV), or World Bank `EG.ELC.ACCS.ZS` (access to electricity)
- **Posts:** "Electricity access: then vs now," "Ethiopia's power mix"

### 9. Health and education snapshot

Child mortality, vaccination, school enrollment, and a simple small-multiples layout.

- **Data:** World Bank API, WHO GHO API (`ghoapi.azureedge.net/api`), UNICEF Data, UNESCO UIS
- **Posts:** "Under-5 mortality has fallen by X% since 2000"

### 10. Addis Ababa growth (nice to have)

Map layers showing building footprints and roads.

- **Data:** Google Open Buildings and OpenStreetMap. This is heavier, so you may want to skip it at first.

## Suggested build order

| Phase | Apps | Why |
| --- | --- | --- |
| 1 | #1, #3, #8 | All from clean, ready-made APIs/CSVs, so you get working charts quickly |
| 2 | #4, #5, #9 | Bulk CSV downloads and light cleaning |
| 3 | #2, #6 | Need GeoJSON joins and API calls |
| 4 | #7, #10 | Messier or heavier data |

## One content workflow for all of them

1. Pick one chart from an app and screenshot or export it.
2. Write a takeaway headline with a number, such as "Ethiopia's population will pass 170M by 2035."
3. Put the source and year in the caption and link the app in the comments.
4. Post one chart weekly under a recurring name like "Ethiopia in Data."

## Notes

- Always check each dataset's license and cite it. World Bank, OWID, and HDX are generally open, but confirm for each file.
- Keep a `sources.json` in your repo with the URL, date downloaded, and license for every dataset. It makes updates and citations much easier.
- Conflict data (ACLED) is better left out of a first version because it needs careful framing.

## LinkedIn post setup

### Recurring series

Post under one recurring name, such as **"Ethiopia in Data"**, once a week on the same day and time. Pick the day your audience is most active (Tuesday to Thursday mornings usually work) and check your own analytics after a month to adjust.

### Post anatomy

| Part | What to do |
| --- | --- |
| Hook (first 2 lines) | One surprising number or claim, since LinkedIn cuts the post after about 2 lines. Example: "Ethiopia's internet users grew 10x in 15 years." |
| Body (3 to 5 short lines) | What the chart shows, one insight, and one line on why it matters. Keep paragraphs to 1 or 2 sentences. |
| Question | A specific question to invite comments. Example: "Which of these surprised you most?" Avoid generic "Thoughts?" |
| Source line | "Source: World Bank, 2024." Always include the source and year. |
| Hashtags | 3 at most, such as #Ethiopia #DataVisualization #AfricaTech. |
| First comment | The link to the live app. Links in the post body tend to reduce reach. |

### Post formats to rotate

1. **Single chart image:** the default weekly post, one chart and one takeaway.
2. **Carousel (5 to 8 slides):** a topic deep dive, for example "Ethiopia's economy in 6 charts." Swipeable posts did best on your Fidel Tools launch, so use them for your bigger moments.
3. **Short screen recording or GIF (10 to 20 seconds):** shows the app being used, such as switching countries or hovering a region on the map.
4. **"How I built it" post:** the stack, one lesson learned, and a link to the repo. This is the one that speaks to your software engineering followers.

### Example post (Ethiopia vs East Africa explorer)

> Ethiopia's internet users grew about 10x in 15 years.
>
> I built a free tool that compares Ethiopia with Kenya, Rwanda, Tanzania, and Uganda across 20+ indicators. This chart shows internet users as a share of the population.
>
> Which country's trend surprised you most?
>
> Source: World Bank, 2024. #Ethiopia #DataVisualization #AfricaTech
>
> (Link to the app in the first comment.)

Check the real numbers in the data before posting, and adjust the headline to match.

## Screenshots to take

### General rules

- Use a **1200 x 1500 px** (4:5) or **1080 x 1080 px** (1:1) canvas, which takes more feed space on mobile than a wide image.
- Hide browser chrome (address bar, tabs, bookmarks), or crop to just the chart.
- Use one consistent color palette and font across every post so it is recognizable in the feed.
- Make text large enough to read on a phone. If you have to squint at your own screenshot, it is too small.
- Put a headline on the image itself, and add a small footer with the source and your app name or URL.
- Prefer light mode for charts. Dark mode can look good but often hurts readability on mobile.

### Shots per app

| App | Screenshots to capture |
| --- | --- |
| Ethiopia vs East Africa explorer | (1) Default view, Ethiopia plus 3 neighbors on one indicator. (2) A close-up of the line where Ethiopia overtakes or lags a neighbor, with a callout. (3) The dropdown open, to show how many indicators exist. |
| Regional map | (1) Full country map with the legend visible. (2) Hover tooltip open on one region. (3) A zoomed view of the highest and lowest regions. |
| Population pyramid | (1) Pyramid for a past year next to a projected year. (2) The year slider mid-drag. |
| Trade explorer | (1) Treemap of top exports. (2) Top partner countries table or bar chart. |
| Agriculture dashboard | (1) Coffee, teff, wheat, and maize production lines together. (2) One crop's yield trend. |
| Rainfall and temperature | (1) Addis monthly rainfall for a recent year. (2) A city comparison. |
| Birr tracker | (1) The full line with the float date annotated. (2) A zoom on before and after the float. |
| Energy | (1) Electricity access then vs now. (2) The power mix. |

### Extra assets worth making once

- **A hero image** showing 3 or 4 charts side by side, for your profile Featured section and launch post.
- **A 10 to 15 second screen recording** of the main app, which is usually what makes people click.
- **A GitHub or repo screenshot** (stars, README, tech stack) for "how I built it" posts.
- **A simple 16:9 cover image** with the series name and a logo, to reuse on every carousel's first slide.

### Tools

- Browser screenshot: built-in dev tools ("Capture node screenshot") or a tool like CleanShot or Lightshot.
- Layout and headlines: Canva or Figma, using the same template each week.
- Screen recording to GIF: ScreenToGif (Windows), Kap (Mac), or OBS and then convert.

## How to market it

### Before launch (1 to 2 weeks)

1. Build the first app, the Ethiopia vs East Africa explorer, so you have a live link.
2. Prepare 3 weeks of posts in advance, so you stay consistent when work gets busy.
3. Update your profile: add the app to the **Featured** section, and mention it in your headline or About.
4. Write a short README and a clean landing page so people who click know what it is in 5 seconds.

### Launch week

1. Post the launch as a **"I built this"** post, with a short demo recording or carousel.
2. Put the link in the **first comment**.
3. Reply to every comment within the first hour, and keep replying for the first 24 hours.
4. Send the post directly to 5 to 10 people in the Ethiopian tech and data community and ask for honest feedback, not likes. Early comments boost reach.
5. Cross-post a shortened version to X, Telegram tech groups, and relevant Slack or Discord communities.

### Ongoing (weekly)

- One chart post per week under the "Ethiopia in Data" series name.
- Once a month, one "how I built it" or carousel post.
- Reuse each chart in other places: a Telegram channel, a short thread, and a repo README.
- Track every post in a simple sheet: date, topic, format, impressions, reactions, comments. After 6 to 8 posts, double down on the formats and topics that clearly outperform.

### Reaching the right audiences

| Audience | Why they matter | How to reach them |
| --- | --- | --- |
| Ethiopian diaspora | Highest comment and share rate on Ethiopia content | Post when they are awake (US and Europe mornings), and ask questions about home |
| Local tech community | Direct feedback and word of mouth | Tag people who gave feedback, and join Ethiopian tech groups |
| Data and development people | Credibility and potential collaborations | Cite sources properly and tag the organizations behind the data (World Bank, FAO, HDX) |
| Journalists and researchers | They can cite or link to the tool | Make the data downloadable and the sources clear, and send them a short note about the tool |
| Your software engineering network | Your existing followers | Lean on "how I built it" posts and open-source the code |

### Connecting it to Fidel Tools

Both projects tell the same story: building open-source tools for Ethiopian data and language. Mention each in the other's posts ("From the same builder as Fidel Tools"), and link them in your profile Featured section. That gives people one reason to follow you rather than two unrelated ones.

### Other channels

- **GitHub:** a good README with screenshots, a live demo link, and a "data sources" section.
- **Product Hunt or Hacker News ("Show HN"):** one-time launch posts for the bigger apps.
- **Reddit:** r/ethiopia, r/dataisbeautiful, and r/datascience, following each community's self-promotion rules.
- **Local media and newsletters:** a short pitch to Ethiopian tech blogs and newsletters once you have 3 or 4 apps live.

## Realistic expectations

Based on your recent posts (about 340 to 1,750 impressions and 14 to 27 reactions), plan for:

| Outcome | Impressions | Reactions | Comments |
| --- | --- | --- | --- |
| Typical post | 500 to 2,000 | 15 to 40 | 1 to 5 |
| Good post | 2,000 to 5,000 | 50 to 120 | 5 to 15 |
| Breakout (about 1 in 10 to 15) | 8,000+ | 200+ | 20+ |

Expect about **+50 to 200 followers** over 3 months of weekly posting. These are rough estimates, and the biggest levers you control are consistency, a strong hook, and replying to comments quickly.

## Weekly checklist

- [ ] Pick the chart and write the takeaway headline with a number
- [ ] Take and clean up the screenshot (4:5 or 1:1, large text, source footer)
- [ ] Write the hook, 3 to 5 lines, and a specific question
- [ ] Post at your best time, and add the link in the first comment
- [ ] Reply to every comment in the first hour
- [ ] Log the numbers after 48 hours and note what worked

## Posting cadence

**Post 2 times a week, 3 at most, for at least 8 to 12 weeks.** With around 1,000 followers and a solo build schedule, consistency matters more than volume. A separate companion doc, "Ethiopia in Data: Posting Schedule and Engagement Tracker," holds the week-by-week plan, checklists, and tracking tables.

### Weekly rhythm

| Day | Post | Effort |
| --- | --- | --- |
| Tuesday or Wednesday (morning) | **Chart post:** one chart, one takeaway, from the "Ethiopia in Data" series | Low, about 30 to 45 minutes once the app exists |
| Thursday (optional) | **Builder post:** a short "how I built it," a lesson learned, or a progress update | Low to medium |

Once every 4 to 6 weeks, replace one slot with a **carousel** or a **demo recording**. These take more work but are your best shot at a breakout.

### Why this cadence

- **Under 2 posts a week:** LinkedIn gives little momentum, and people forget the series exists.
- **Over 3 posts a week:** each post splits reach with the previous one, your batch of chart ideas runs out fast, and comments (your weak spot) get harder to keep up with.
- **Gaps of 1 to 2 days between posts** give each one time to finish distributing. Posts keep gaining impressions for several days.

### Phasing it to the build

1. **While building:** 1 post a week, a progress teaser or "building this" update, to warm up the audience.
2. **Launch week:** 3 posts: the launch, a demo recording or carousel, and a follow-up with a notable chart from the app.
3. **After launch:** settle into 2 a week. Each new app gets its own mini-launch week.

### Rules of thumb

- Don't post what you haven't prepared. Keep a queue of 3 finished posts so a busy week doesn't break the streak.
- Block 30 minutes after posting to reply to comments in the first hour. That matters more than adding a third post.
- Reassess after 8 posts. Compare impressions and comments by format and topic, then shift toward what works.
- A missed week is fine. A visible 2-week gap hurts less than posting something weak.

### Your baseline (from recent posts)

| Post | Age when checked | Impressions | Reactions | Comments |
| --- | --- | --- | --- | --- |
| Fidel Tools launch (multi-image) | 1 week | 1,746 | 27 | 2 |
| Fidel Tools weekly update (v0.3.0) | 1 day | 339 | 14 | 1 |

Use these as the starting point to beat. Log every new post in the tracker doc and compare against them.

## Pick one main goal

Likes and impressions are only a means. Choose the main goal for the first 12 weeks, because each one favors different posts and different numbers to watch.

| Goal | Best post types | Number to watch |
| --- | --- | --- |
| Grow followers and reach | Chart posts, carousels, commenting on others' posts | New followers per week, impressions |
| Get app users | Demo recordings, launch posts | Link clicks, site visits |
| Get job, consulting, or collaboration leads | Builder posts, "why I'm building this" posts | Inbound messages, profile views |
| Grow the open-source project | Builder posts, dataset releases | GitHub stars, forks, issues |

Write the chosen goal at the top of the tracker doc and review it at the monthly review.

## Daily engagement habit

Commenting on other people's posts often brings more profile visits and followers than your own posts do at this account size, and it builds the relationships that amplify your launches.

- Spend **15 minutes a day** leaving thoughtful comments (a real point, a data fact, or a good question, never just "great post") on posts from Ethiopian tech, development, and data accounts that are bigger than yours.
- Keep a list of 15 to 20 accounts to check: local tech leaders, diaspora creators, data journalists, development economists, and the organizations behind your data sources.
- Comment in the first hour after those accounts post, when your comment is most visible.
- Reply to everyone who comments on your own posts, and visit their profiles.
- Connect with people who engage with you, with a short personal note.

## Track clicks, not just likes

- Add a free, privacy-friendly analytics tool such as Plausible or GoatCounter to every app.
- Tag every link you post with UTM parameters, for example `?utm_source=linkedin&utm_medium=post&utm_campaign=week3-launch`.
- Log clicks and visits next to impressions in the tracker. A post with 20 likes and 150 clicks is worth more than one with 80 likes and 5 clicks.

## Make the product easy to share

- **Shareable charts:** every chart gets its own URL, a "Download PNG" button with your logo and URL in the footer, and a "Download CSV" button. Each download carries your name outward.
- **Good link previews:** set an Open Graph image and title per chart so pasted links look good in LinkedIn, Telegram, and WhatsApp.
- **Mobile-first and fast:** most LinkedIn clicks come from phones, so test every app on a phone before launch.
- **SEO basics:** give each chart a plain-language page title and short description, such as "Ethiopia inflation rate by year," so search can send traffic long after the post is forgotten.
- **Methodology and sources page:** list every dataset, its license, the download date, and any cleaning steps. Credibility is the main asset, and one wrong number can cost more trust than ten good posts earn.
- **Dates and calendars:** decide how to handle the Ethiopian fiscal year (July to June) and the Ethiopian calendar so comparisons stay correct, and say which you use on each chart.
- **Publish the cleaned datasets** on GitHub, Kaggle, or HDX. It earns citations and backlinks, and it makes a natural open-source post.

## Content ideas that add reach

- **Bilingual posts (Amharic and English):** even an Amharic line in the caption or a bilingual chart title sets the series apart, reaches readers the English-only posts miss, and ties directly into Fidel Tools.
- **News-timed posts:** a chart posted the day inflation figures, a budget, an IMF review, or coffee prices make the news often beats an evergreen one. Keep a short news calendar, and leave one flexible slot each week for reactive posts.
- **A personal story post:** a short post or video on why you, a software engineer, are building Ethiopian data and language tools. People follow people, and this gives the series a reason to exist.
- **Amplifier partnerships:** find 2 or 3 people (a diaspora creator, a local tech community, a data journalist) and offer them a chart on a topic they care about.
- **Reuse every chart** on Telegram, X, and the repo README, so each one works three times.
- **Own your audience:** collect emails or start a short monthly newsletter, so you keep your audience if LinkedIn reach drops.

## Priority order for these additions

1. Daily commenting habit
2. UTM links and analytics on every app
3. Shareable charts with branded PNG downloads and link previews
4. Methodology and sources page
5. Bilingual captions and news-timed posts
6. Published datasets and a newsletter

The companion tracker doc has the daily checklist, a clicks and goals table, and a news calendar for these.

## App building guide

This section covers how to build every app in the same way, so each new one is faster to make and looks like part of one product.

### Principles

1. **Mobile first.** Most LinkedIn clicks, and most Ethiopian internet use, happen on phones. Design the phone layout first, then scale up to tablet and desktop.
2. **Static and fast.** No backend. Pre-process data into small JSON or CSV files, ship them with the site, and render in the browser.
3. **One shared design.** Same colors, fonts, spacing, and chart style across all apps.
4. **Shareable by default.** Every chart has its own URL, a PNG download, and a CSV download.
5. **Trustworthy.** Every chart shows its source and year, and every app links to the methodology page.
6. **Simple beats fancy.** One chart, one control, one takeaway per view.

### Mobile-first design rules

| Area | Rule |
| --- | --- |
| Layout | Design for a **360 px wide** screen first (a common low-end Android size). Use a single column, then add columns at wider breakpoints (for example 768 px and 1024 px). |
| Viewport | Include `<meta name="viewport" content="width=device-width, initial-scale=1">`, and use relative units (`rem`, `%`, `vw`) and CSS grid or flexbox. |
| Touch targets | Make buttons, dropdowns, checkboxes, and chart legend items at least **44 to 48 px** tall with space between them. |
| Controls | Keep controls to the top or bottom of the chart in a simple stack. Use native `<select>` menus and large toggles instead of tiny checkboxes or hover-only menus. |
| No hover dependence | Tooltips must work on tap, since phones have no hover. Show the selected value in a visible label as well. |
| Charts | Make charts responsive (they resize to the container width), keep labels at 12 px or larger, show fewer ticks on small screens, and limit lines or bars to 4 to 6 series at once. |
| Maps | Give maps pinch-zoom and a clear tap-to-select, and show the region name and value in a card below the map rather than a tiny tooltip. |
| Orientation | The chart should still be readable in portrait mode. Don't require landscape. |
| Text | Body text at least 16 px, high contrast, short sentences. |
| Navigation | A simple top bar with the app name and a menu. No deep nesting. |

### Performance budget (low bandwidth and low-end devices)

Data is expensive and connections are often slow, so treat speed as a feature.

- Aim for under about **300 to 500 KB** of total first-load transfer for a typical app page (check this and tighten it as you learn).
- Load only the data for the current view, and lazy-load the rest.
- Compress data: trim columns you don't use, round numbers, and serve gzip or Brotli (most free hosts do this automatically).
- Prefer a light chart library (Chart.js) over heavy ones where possible. Load Plotly or map libraries only on the pages that need them.
- Use system fonts or one small web font with `font-display: swap`. If you use an Ethiopic font (such as Noto Sans Ethiopic) for Amharic, subset it or load it only where Amharic text appears.
- Avoid large images. Use SVG for logos and icons.
- Show a loading skeleton or message right away, so the page never looks blank.
- Cache data files with long cache headers and a version in the file name.
- Test on a throttled connection (Chrome DevTools "Slow 4G") and a real mid-range Android phone.

### Visual design system

- **Palette:** pick one main color, one accent, and a neutral grey scale. Make sure each chart color is distinguishable for color-blind users (don't rely on red and green alone), and use labels or line styles in addition to color.
- **Typography:** one font family, 2 or 3 sizes, consistent weights.
- **Chart style:** minimal gridlines, direct labels on lines where there is room, a clear title that states the takeaway, a subtitle with the unit and years, and a source footer.
- **Light and dark mode:** support the system setting if it's cheap, with light mode as the default for chart exports.
- **Branding:** a small logo and the app URL in the footer of every chart, since PNG downloads carry it outward.
- **Language:** design the layout so Amharic labels fit, since Ethiopic text can be wider or taller, and keep labels in separate translation files instead of hard-coding them.

### Recommended stack (keep it simple)

| Layer | Suggested choice | Notes |
| --- | --- | --- |
| Framework | Vite with plain JavaScript, or React or Svelte if you already know it | A shared component set helps if there will be 8 or more apps |
| Charts | Chart.js for lines, bars, and pyramids; Plotly or D3 only where needed (treemaps, complex maps) | Pick one default and stay with it |
| Maps | Leaflet with GeoJSON from geoBoundaries | Simplify the GeoJSON to keep it small |
| Styling | Plain CSS with variables, or Tailwind | A small shared stylesheet is enough |
| Data prep | Python (pandas) or Node scripts that download, clean, and write CSV or JSON | Run once per update |
| Hosting | Cloudflare Pages, Netlify, Vercel, or GitHub Pages | All have free tiers and automatic HTTPS |
| Analytics | Plausible or GoatCounter | Privacy-friendly, with UTM support |
| Source control | GitHub, one repo | Open-source it, which is also content for builder posts |

### Project structure

Use one repo with shared code and one folder per app.

- `/data/raw` for downloaded source files (not edited by hand)
- `/data/clean` for processed CSV and JSON files used by the apps
- `/scripts` for the download and clean scripts, one per dataset
- `/shared` for the chart theme, header and footer, PNG and CSV export helpers, and the country and region lookup tables
- `/apps/<app-name>` for each app
- `/sources.json` for the URL, download date, license, and notes for every dataset
- `/docs` for the methodology page and README material

### Data pipeline

1. **Download** with a script, never by hand, so it can be re-run.
2. **Clean:** standardize country codes (ISO3), region names, units, and year formats, and drop unused columns.
3. **Validate:** check for missing years, duplicate rows, and outliers, and compare a few values against the original source.
4. **Write** small JSON or CSV files into `/data/clean`.
5. **Record** the source, download date, and license in `sources.json`.
6. **Rebuild and deploy** whenever the data updates.

Keep the Ethiopian fiscal year (July to June) and calendar issues explicit in the cleaning step, and label what each chart uses.

### Standard features every app should have

- Title that states the takeaway, subtitle with the unit and years, and source footer
- A single main control (for example an indicator dropdown) plus at most one or two secondary ones
- Tap-friendly tooltips and a visible selected-value label
- "Download PNG" with logo and URL, and "Download CSV"
- A "Share" button that copies a link to the current view (use URL parameters for the selected indicator and countries)
- Link to the methodology and sources page
- Open Graph tags (image, title, description) so shared links look good
- Plain-language page title and description for search
- Analytics, with UTM parameters preserved
- Clear loading and error states, including "data failed to load, try again"

### Accessibility

- Sufficient color contrast and no information carried by color alone
- Keyboard-navigable controls and visible focus states
- Text alternatives: a short description of what each chart shows and a link to the underlying data table
- Respect the reduced-motion setting for any animation (such as the pyramid slider)

### Testing before each launch

| Check | How |
| --- | --- |
| Phone layout | Test on a real Android phone (mid-range) and an iPhone if possible, in portrait |
| Slow connection | Chrome DevTools "Slow 4G" and CPU throttling |
| Lighthouse | Run it for mobile and aim for 90+ on performance and accessibility (use it as a guide, not a rule) |
| Share previews | Paste the link into LinkedIn, Telegram, and WhatsApp |
| Data accuracy | Compare 3 to 5 numbers per chart against the original source |
| Exports | Open the downloaded PNG and CSV and check them |
| Broken states | Try empty selections, missing years, and offline loading |

### Suggested build plan per app

For a solo builder, aim for about one week per app at first, and faster as the shared code grows.

| Day | Work |
| --- | --- |
| 1 | Download and clean the dataset, write the pipeline script, update `sources.json` |
| 2 | Build the main chart on mobile layout using the shared theme |
| 3 | Add controls, tooltips, and the share, PNG, and CSV features |
| 4 | Add Open Graph tags, analytics, the methodology entry, and the loading and error states |
| 5 | Test on a phone and a slow connection, verify the numbers, and take the screenshots for posts |
| 6 to 7 | Fix issues, deploy, write and schedule the launch posts |

### Definition of done (per app)

- [ ] Works well at 360 px width, with no horizontal scrolling
- [ ] Touch targets are at least 44 to 48 px, and tooltips work on tap
- [ ] First load is within the performance budget on a throttled connection
- [ ] Every chart has its own URL and works when opened directly from a shared link
- [ ] PNG and CSV downloads work, and the PNG has the logo and URL
- [ ] Source, year, and methodology link shown on every chart
- [ ] Open Graph preview checked in LinkedIn, Telegram, and WhatsApp
- [ ] Analytics and UTM tracking confirmed with a test visit
- [ ] Accessibility basics checked (contrast, keyboard, alt text)
- [ ] Numbers verified against the source
- [ ] Screenshots, demo recording, and launch post ready
