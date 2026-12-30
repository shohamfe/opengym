# Third-party notices

openGym — Copyright (C) 2026 Duarte Santos.
openGym's own code is licensed under the **GNU AGPL v3.0** (see [LICENSE](LICENSE)).

## App store exception

As an additional permission under section 7 of the AGPL v3.0, the copyright holder permits
distribution of the openGym mobile application through app store platforms (such as the
Apple App Store and Google Play) whose terms of service would otherwise be incompatible
with the AGPL, provided the corresponding source code remains available under the AGPL at
the project repository. This permission applies to the distribution channel only and does
not otherwise limit the license.

## Body diagram geometry

The muscle outlines the body maps are drawn from (`frontend/src/lib/body-paths.js`) are derived
from [**MuscleMap**](https://github.com/melihcolpan/MuscleMap) by Melih Colpan, used under the
**MIT License** and reproduced below. MuscleMap ships its path data as Swift source rather than
`.svg` files; the paths were converted to a JSON module, its sub-group shapes were dropped, and
nothing else about the artwork was changed.

```
MIT License

Copyright (c) 2026 Melih Colpan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Exercise data & media

The exercise names, instructions (English in `frontend/src/lib/exercises-data.js`, other
languages in `frontend/src/instr/`, regenerated via `scripts/build-instructions.mjs`), images
and animations (fetched into `media/` at build time) come from
[**hasaneyldrm/exercises-dataset**](https://github.com/hasaneyldrm/exercises-dataset)
and are **not** covered by openGym's AGPL license — they remain under that dataset's own terms.
The media files are not distributed in this repository; they are downloaded from the upstream
source on first run. If you redistribute openGym with the media included, review the upstream
license first.

## 3D exercise figures

The 3D player (`frontend/src/player3d/`, unchanged) and the 3D files in `frontend/public/3d/`
come from [**TalktoFit 3D Exercises**](https://github.com/cihataykas/talktofit-3d-exercises)
(commit 8fc05f3) by Mustafa Cihat Aykaş, under the **MIT License**
([text](frontend/src/player3d/LICENSE)). The gym machines among them (`equipment/gym-*`) come
from [**gym3d**](https://github.com/devteamdrew/gym3d) by devteamdrew, also **MIT**
([text](frontend/public/3d/equipment/gym3d-LICENSE.txt)). The TalktoFit name and logo are not
part of the license. `scripts/build-3d.py` copies the files.

## Pregnancy exercise illustrations

The line-art frames in `frontend/public/media/wg/` (bird dog, cat-cow, banded clamshell, band
pull-apart, face pull, wall push-up, landmine press; used for the built-in exercises 9002-9010)
are from [**Workout Guide**](https://github.com/bryllim/workout-guide) by
[Bryl Lim](https://bryllim.com), licensed under
[**CC BY-SA 4.0**](https://creativecommons.org/licenses/by-sa/4.0/). The files are copied
unmodified from the npm package `@bryllim/workout-guide` 1.0.0 (only renamed to
`<slug>-<frame>.png`); the app inverts their colours at display time in the light theme.
Workout Guide's own attribution notes that some of its artwork is adapted from
[Everkinetic](https://github.com/everkinetic/data) (CC BY-SA 4.0).
The built-in exercise texts for 9002-9013 are openGym's own.
