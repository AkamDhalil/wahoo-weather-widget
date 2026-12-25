# Wahoo Weather

Tells you what to wear today in Charlottesville, VA (UVA). Uses live forecasts from [Open-Meteo](https://open-meteo.com), which needs no API key.

- Recommends an outfit by layer (Base, Mid, Outer, Extras) for the current part of the day: morning, afternoon or evening.
- Shows today's clothes on a clothesline (dashed = optional) and a bar for how far along the day is.
- Says what to take off, swap or add later, but only when the next part of the day is 10°F or more warmer or cooler.
- Notes for umbrella and wind. Sunscreen hangs on the line in the morning and afternoon whenever the day's UV reaches 3.
- Simulation mode for testing other weather (rain, cold snaps, heat, time of day).

## Mac desktop widget (Übersicht)

1. Install [Übersicht](https://tracesof.net/uebersicht/).
2. Copy `outfit.widget/` into `~/Library/Application Support/Übersicht/widgets/`.
3. It shows in the top-left corner and refreshes every 30 minutes. Point at the card and click the gear under the moon for the simulator; this may need interaction turned on in Übersicht's preferences.

It uses your Mac's location. macOS asks once; you can change it in System Settings › Privacy & Security › Location Services › Übersicht.

## iPhone widget (Scriptable)

1. Install [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) (free) and open it once.
2. Put `iphone/WahooWeather.js` in iCloud Drive › Scriptable. Without iCloud, tap **+** in Scriptable, paste the script in and name it WahooWeather.
3. In Scriptable, tap **WahooWeather** to preview it with live weather or a simulated preset.
4. Home screen: long-press › **+** › Scriptable › Small, Medium or Large. Then Edit Widget › Script: WahooWeather.

Small keeps the temperature, sky, labeled clothes and one note. Large adds bigger clothes, the day's high and low, every choice for each layer, and the rain jacket tip.

**Location:** both widgets use your current location, rounded to about half a mile, which is sent to Open-Meteo to get the forecast. If location is off it uses the last place it knew, then Charlottesville. Set `USE_MY_LOCATION` to `false` to always use Charlottesville.

**Custom art:** put PNGs in iCloud Drive › Scriptable › `WahooArt/`. The file names it looks for are listed at the top of the script:
- sky icons such as `sun.png` and `rain.png`
- clothing such as `hoodie.png` and `puffer.png`

Colors are at the top of the script.

## Files

| Path | What |
| --- | --- |
| `outfit.widget/index.jsx` | Übersicht desktop widget (JSX) |
| `iphone/WahooWeather.js` | Scriptable iPhone widget (same outfit logic) |
