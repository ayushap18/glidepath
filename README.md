<div align="center">

# ✈ Glidepath

**37 practice airports. Six aircraft. One perfect landing.**

[**Play online**](https://glidepath-3d.pages.dev/) · [Practice](https://ayushap18.github.io/glidepath/) · [Fly offline](Glidepath-3D-v2.1.0.html) · [Read the instruments](#read-the-instruments) · [Chase 1000](#chase-1000) · [Host a leaderboard](docs/hosting.md)

<img src="docs/images/mumbai-27.jpg" alt="A twin jet crossing the approach lights over Mumbai at sunset, with runway 27 just ahead" width="100%">

<sub>VABB &nbsp; / &nbsp; MUMBAI &nbsp; · &nbsp; RWY 27 &nbsp; · &nbsp; WIND 322° AT 14 KT &nbsp; · &nbsp; DUSK</sub>

</div>

You're 2.48 km from the runway at 142 knots. The wind is pushing you left. The nose points right, the runway looks straight ahead, and the GPS says you're still sliding sideways. Which one do you trust?

**Watch the dashed line.** It shows where you're going. In Glidepath, a good landing starts with knowing the difference between heading and track.

## Take the controls

**[Fly on GitHub Pages](https://ayushap18.github.io/glidepath/)** for instant play. Scores and airport edits are saved in your browser. Choose **Play online** to open the [shared daily challenge](https://glidepath-3d.pages.dev/). Set your callsign in Pilot settings. Only the owner can publish new airports from the online Airport desk.

**Play in one file.** Open [Glidepath-3D-v2.1.0.html](Glidepath-3D-v2.1.0.html) on GitHub, choose **Download raw file**, then open the saved file in a browser. Look for **Glidepath 3D · v2.1.0** in **Pilot settings**. Drag the SKYLINE jet on the flight deck to orbit it on WebGL 2 devices, or select **3D view** to inspect it full screen. The aircraft, scenery and instruments are included. Your logbook and offline scores stay in that browser.

**Start with a demonstration.** Choose **How to fly → Watch demo** to see the approach from the cockpit. Choose **Start flight** to fly from the cockpit. Press <kbd>C</kbd> once for an outside view of your jet.

| Bank or steer | Nose down / up | Thrust up / down | Brakes | Camera | Instruments | Pause |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| ← → | ↑ ↓ | W / S | Space | C | H | Esc / P |

On touchscreens, hold the direction buttons and drag the power slider. In chase view, drag to look around the aircraft and release to return. WebGL 2 enables the full 3D scene. A lighter canvas view runs without it.

## Read the instruments

![Mumbai cockpit preview with the runway through the windscreen, navigation at left, flight instruments in the middle and controls at right](docs/images/cockpit.png)

*Offscreen preview · Mumbai 27 · 150 m to the threshold*

| Panel | Where to look | What to do |
| --- | --- | --- |
| **GPS** | XTK gives your position relative to the centreline. DRIFT gives your sideways speed. | If you're right of centre and drifting left, start easing out of the turn **before** XTK reaches zero. |
| **Flight display** | The pink diamonds point towards the centreline and the 3° descent path. | Keep them near the middle. Hold about 138 kt, level the wings and ease the nose up around 12 ft. |
| **Rollout** | The display switches to a stopping estimate after the wheels touch. | Pull thrust to idle. Brake when the predicted stop reaches the amber stripe. Ease off if you'll stop short. |

Tap the GPS range to switch between **Auto**, **900 m** and **3,600 m**. Tap the rest of the map to pause and open a north-up approach plate. The moving map follows the simulated jet and never needs your device location.

## Chase 1000

| Challenge | Max | Aim for |
| --- | ---: | --- |
| Three turquoise gates | 300 | Fly through their centres at 1,900 m, 1,120 m and 425 m before the runway. |
| Touchdown | 300 | A sink rate of 95 ft/min or less. |
| Alignment | 240 | Aircraft centre within 0.5 m of the centreline at touchdown. |
| Stopping accuracy | 160 | Finish within 2 m of the amber marker. |
| **Parked safely** | **1,000** | **All four scores count.** |

The [scoring code](src/flight.js) rounds each component. The targets above give full credit. Passing a gate near its edge can cost points even when all three lights turn green.

## Practice modes

Choose a mode below the daily challenge. Each mode remembers its setup in this browser. Completed practice runs appear in the logbook. Only the Daily Challenge counts toward ranked attempts, achievements and streaks. Daily landings and first-time career passes earn XP.

- **Free Flight** starts on final at any of 37 airports. Choose lighting and an approach distance of 2.48, 3.6 or 4.8 km.
- **Training** lets you steer while the instructor manages descent and power, practice pitch and flare with automatic steering, or fly all controls with cues.
- **Extreme Weather** adds gusts, reduced visibility and rain. Choose a crosswind squall, monsoon dusk or night storm.
- **Custom Flight** adds wind direction, wind speed, visibility, rain and 3D guidance gates to the Free Flight settings.

## Pilot progress and replays

Open **Profile** to compare your daily and all-time ranks, tries and best scores. **Career** holds licence exams, airline assignments, emergency missions and airport stamps. Practice aircraft remain available while you work toward your career unlocks.

From the landing report, **Cinematic replay** lets you jump to a gate, touchdown or braking marker. **Landing analysis** compares your approach with the reference path. The logbook keeps the latest manual recording in this browser. Instructor demos do not submit scores or overwrite that recording.

## Runway and wind model

The seven default daily approaches use a snapshot of [OurAirports runway data](https://ourairports.com/data/). The game uses the listed true bearing or, for Bengaluru 27R, an estimate from the two runway ends. It offsets the modeled threshold by 482 m for Mumbai 27 and 650 m for Delhi 29L. The modeled strip ends at the opposite pavement end. For custom fields use the midpoint of that segment, its length and its true bearing. The dimensions are for gameplay only. They are not declared landing distances.

Wind, gusts, lighting and scenery are simulated. The wind arrow shows where the air moves relative to the nose. XWIND shows the sideways push relative to the runway. The four approach lights show two red and two white near the target path. More red means low. In the daily A320, manage pitch and power to hold 138 kt. Keep drift below 3.6 m/s and flare to reduce descent below 535 ft/min before touchdown. Touch down between 123 and 153 kt within the first 790 m or 32% of the strip, whichever is shorter.

## Tomorrow's runway

![Flight deck preview showing New Delhi runway 29L, weather, a visual approach plate and the pilot record](docs/images/flight-deck.png)

The challenge changes at **midnight in India**. The standard rotation visits Mumbai → New Delhi → Kochi → Bengaluru → Goa → Chennai → Hyderabad.

<details>
<summary><strong>Schedule your own airport</strong></summary>

1. Open **Airport desk** and choose a date from today through the next 366 days.
2. Use **Sample JSON** or edit [airport-example.json](airport-example.json). Set its `day` to the date you picked. Runway length and width use metres, elevation uses feet and wind speed uses knots.
3. Choose **Import airport JSON**, review the approach and confirm. Upload one UTF-8 JSON file of up to 16 KB.

A dated entry overrides the rotation. Changing today's connected challenge starts a fresh contest and invalidates flights still in progress. Earlier scores remain separate.

</details>

## Run the connected game

Use **Node.js 22.13 or newer** from the repository root. There are no npm packages to install.

```sh
npm test
npm start
```

Open [the local flight deck](http://127.0.0.1:4273). The loopback server gives the operator airport editing access and stores scores in SQLite. Keep this mode local. For a shared board, follow the [hosting guide](docs/hosting.md).

**How a ranked flight works** · The browser records your controls. The server flies them again at 30 steps per second and calculates the score. Each pilot keeps their best completed flight per contest. Earlier scores win daily ties. The Global tab shows one all-time best per pilot, with shared ranks for tied scores. Tries count server-confirmed Daily Challenge starts, including unsuccessful approaches. The daily board resets at midnight IST. Practice and instructor demos stay off the board.

<details>
<summary><strong>Build the standalone game and Worker</strong></summary>

```sh
npm run release
```

The build also writes `dist/server/index.js`. See [hosting, replay limits and source layout](docs/hosting.md) before deploying. The included Worker configuration expects a trusted ingress.

</details>

---

**Simulation only.** Weather, airport layouts and flight behaviour are illustrative. Never use Glidepath for real navigation. [Data, artwork and credits](docs/hosting.md#data-and-credits)
