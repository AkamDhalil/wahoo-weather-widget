# Wahoo Weather

Tells you what to wear today in Charlottesville, VA (UVA). Uses live forecasts from [Open-Meteo](https://open-meteo.com), which needs no API key.

- Recommends an outfit by layer (Base, Mid, Outer, Extras) for the current part of the day: morning, afternoon or evening.
- Includes a **Later** section that says what to take off, swap or add, but only when the next part of the day is 10°F or more warmer or cooler.
- Tips for umbrella, rain jacket, wind and UV.
- Simulation mode for testing other weather (rain, cold snaps, heat, time of day).

## Mac desktop widget (Übersicht)

1. Install [Übersicht](https://tracesof.net/uebersicht/).
2. Copy `outfit.widget/` into `~/Library/Application Support/Übersicht/widgets/`.
3. It shows in the top-left corner and refreshes every 30 minutes. Click ⚙️ for the simulator; this may need interaction turned on in Übersicht's preferences.

## iPhone widget (Scriptable)

1. Install [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) (free) and open it once.
2. Put `iphone/WahooWeather.js` in iCloud Drive › Scriptable.
3. In Scriptable, tap **WahooWeather** to preview it with live weather or a simulated preset.
4. Home screen: long-press › **+** › Scriptable › Large. Then Edit Widget › Script: WahooWeather.

**Custom art:** put PNGs in iCloud Drive › Scriptable › `WahooArt/`. The file names it looks for are listed at the top of the script:
- `background.png`
- `sky-sunny.png`, `sky-cloudy.png` and the other `sky-*.png` icons
- clothing icons such as `hoodie.png` and `puffer.png`

Change colors and the font in the `THEME` block.

## Files

| Path | What |
| --- | --- |
| `outfit.widget/index.jsx` | Übersicht desktop widget (JSX) |
| `iphone/WahooWeather.js` | Scriptable iPhone widget (same outfit logic) |
