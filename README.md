# Aspen/Pitkin County Airport

A single interactive winter diorama of Aspen’s Sardy Field. The amber-lit terminal opens onto check-in, baggage sorting and an underground gallery. The airport shares its snowy valley with the Atlantic Aviation hangar, control tower, Highway 82, aspen stands, Buttermilk ski runs and moving chairs. The terrain, buildings, vehicles, aircraft, textures and lighting are generated through code.

The terminal exterior follows the mapped footprint of the operating building. Three staggered roof sections carry its solar daylight ridges, and the dark gabled entrances combine timber, glazing, stone piers and burgundy signs. The landside section exposes the miniature’s working interior. [Terminal camera](https://ronald-rump-regional.vercel.app/?view=terminal) · [Departures entrance](https://ronald-rump-regional.vercel.app/?view=departures) · [Original architect](https://www.ccyarchitects.com/work/pitkin-county-airport) · [Airport apron photograph, page 44](https://www.aspenairport.com/wp-content/uploads/2020/09/3.20.19_PowerPoint-Presentation.pdf#page=44) · [Departures entrance photograph](https://www.aspenpublicradio.org/government/2025-10-22/the-aspen-pitkin-county-airport-bond-question-explained).

[Watch a simulated arrival](previews/aspen-in-motion.mp4) · [Alpenglow](previews/aspen-alpenglow.png) · [Boarding](previews/aspen-boarding.png) · [Terminal levels](previews/aspen-terminal-levels.png)

## Run locally

Use Node.js 20.19+ or 22.12+ with npm. From this directory run:

```sh
npm start
```

The launcher installs the locked dependencies and starts Vite, including both read-only data endpoints. `npm test` runs the timing, runway separation, source, projection and weather checks. `npm run build` creates the production frontend. Vercel serves the frontend plus the functions in `api/`.

## Explore

The public site opens in [Mixed mode](https://ronald-rump-regional.vercel.app/?mode=mixed). [Real only](https://ronald-rump-regional.vercel.app/?mode=real) keeps the same diorama and draws fresh reported aircraft only. Mixed adds labeled simulated regional jets, general aviation, apron servicing and a snow exercise. Playback speed applies only to the simulation. Live observations always use wall time.

Drag to orbit, scroll or pinch to zoom, or double-click/tap a surface for a closer look. Click a callsign to follow it. **Flights** groups the airport schedule and matched tracks into Arrivals and Departures. Each flight appears once, with the nearest upcoming times first after active tracks. Expand either list for later flights. The board separates other nearby aircraft, unmatched ground traffic, simulated flights, exceptions and completed movements. Select a reported aircraft to follow it, frame all nearby traffic, or jump to a simulated event. **Tower** places the viewer inside the cab. Tap its radar screen, change range, or select **Track** to look toward an aircraft. The radio and engine sounds are locally synthesized. Mixed mode has simulated tower and ground calls; in Real only the speaker enables modeled ambient sound. The app does not retransmit a live air traffic radio channel.

**Tour** follows nearby aircraft and cuts between the runway, apron and mountain activity. The controls recede during playback. Move the pointer, touch the scene or use the keyboard to bring them back. Choose a camera or press Escape to leave the tour. **Apron** frames an occupied stand when available. **Terminal** opens a second row with curb, check-in, baggage and plant room cameras.

Tap the light beside the traffic switch to change between alpenglow, night, daylight and an approximate sun elevation based on Aspen time. Lighting and scenery are artistic. The wide shot preserves the cutaway while close and aircraft cameras extend the horizon using the supplied USGS survey. Road vehicles, skiers and lift riders are decorative in both traffic modes.

## A winter evening

A squall moves through the western ridge and across the approach. During the modeled closure the snowplow and rotary broom sweep complementary runway strips and Operations One inspects the surface. Snow follows the equipment footprint, and the waiting departure is released after the convoy clears. Other aircraft continue on their own ground or airborne paths.

Tracked bags and their passengers travel between the terminal and their assigned aircraft. A tipped bag occasionally stops the sorter, and a staff member clears the jam. Two identifiable electric tugs exchange drivers and charging duties. Engine-warmed patches, rubber and boot impressions persist after their sources move away. Deicing fluid is consumed as the spray traverses the wing and replenished at the truck’s service point. Event links permit close inspection without waiting through the full 456-second operating cycle.

## Where the data comes from

The app reads the existing [Aspen Flight Tracker](https://ase-flight-tracker.vercel.app) through a fixed, read-only server proxy. The tracker supplements [adsb.fi](https://adsb.fi/) with [adsb.lol](https://www.adsb.lol/) ([ODbL](https://opendatacommons.org/licenses/odbl/1-0/)) for scheduled arrivals during coverage gaps. It does not connect to the tracker’s private journal or require the collector’s credentials. The 32-nautical-mile feed includes overflights as well as Aspen arrivals and departures. A scheduled flight is placed on the board; a fresh position report is necessary to render it in Real only. The viewer buffers 6–22 seconds to interpolate between reported positions, depending on collector latency. Projection beyond the last observation is capped at four seconds. Aircraft models expire 45 seconds after the original position report. A hollow, time-labeled marker can show an inbound flight’s last known position for up to three minutes. While following, a stationary translucent silhouette preserves the camera framing between reports up to 100 seconds old. It is excluded from live counts, sound and runway activity. The flight board keeps its last report time for up to 40 minutes, unless the arrival is completed, canceled or diverted. A schedule entry alone never generates a plane. An airborne contact without reported altitude stays off the 3D map. Aircraft types without reliable identification are explicitly identified as unknown. Weather readouts use timestamped [KASE METAR observations](https://aviationweather.gov/data/metar/).

The optional owner shortcut enables additional scheduled-airline position reports. Open it once in each browser to enable a private, read-only session. Its fragment is cleared before startup. The server validates access and issues a Secure, HttpOnly, same-site cookie. Keep the shortcut private. This route bypasses shared caches and falls back to public reports when unavailable. The app does not use predicted positions from the subscription. Use this display for personal visualization only.

The aircraft catalog uses FAA dimensions for 141 ICAO types. Identifiable configurations include rear-engine regional jets, underwing airliners, high-wing singles, turboprops, business jets and rotorcraft. The reported ICAO type and model name are displayed together.

The original latitude, longitude, altitude and speed remain in the observed records and traffic scope. The miniature selectively compresses ground distances and vertical relief so the runway, terminal, valley and distant flights fit one hand-crafted composition. Its runway axis, field elevation, airport arrangement and connector geometry are anchored to Aspen data. The cutaway rooms, mountain silhouettes, building finishes, winter weather sequence and ground jobs are artistic reconstructions. Snow removal, delays and radio calls in Mixed are simulated events.

[FAA Aspen airport diagram](https://www.faa.gov/aero_docs/dtpp/2612/05889AD.PDF) · [FAA aircraft dimensions](https://www.faa.gov/airports/engineering/aircraft_char_database) · [USGS 3DEP](https://www.usgs.gov/3d-elevation-program) · [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The published numeric source credits are in `public/aspen/credits.txt`. The optional voice-bank generator uses macOS `say` and FFmpeg.
