# Third-party notices

## LiquidGlass

The liquid-glass optics in `src/scripts/gl/glyphs.ts` (headlines and panels) are adapted from
[LiquidGlass](https://github.com/ybouane/liquidglass) by [@ybouane](https://github.com/ybouane),
published under the MIT License. The repository states "MIT" without a copyright line,
so the notice below names the author by their handle.

```
MIT License

Copyright (c) ybouane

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

## gl-transitions

The transition between chapters (`src/scripts/gl/glyphs.ts`, `transitionMaterial`) is adapted from
`Pixelize.glsl` in [gl-transitions](https://github.com/gl-transitions/gl-transitions) (author gre),
published under the MIT License:

```
MIT License

Copyright (c) 2017-present gl-transitions contributors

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

## shaders (Shader Effects Inc.)

An earlier version of the chapter transition followed the model of the `FlutedGlass` effect in [shaders](https://github.com/shader-effects-inc/shaders):
repeating rounded bars that refract what is behind them, with a highlight on each bar. The library
itself is not bundled (it targets WebGPU); the effect was rewritten in GLSL for this site's WebGL 2
compositor. Published under the MIT License:

```
MIT License

Copyright (c) 2026 Shader Effects Inc.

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

## 3D models (Khronos glTF Sample Assets)

From [KhronosGroup/glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets), reduced to
their geometry (textures and other attributes removed, simplified, quantized) for `public/models/`:

- `speaker.glb`: **BoomBox**, CC0 1.0 (public domain dedication).
- `lamp.glb`: **LightsPunctualLamp**, © 2021 DGG, licensed under
  [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Modified
  (geometry only, simplified).

## More 3D models and a glyph (timeline)

- **Cesium Man** (`public/models/walker.glb`), © Cesium, CC BY 4.0, from the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan). Modified: textures and unused animation tracks removed, numbers stored more compactly (quantized).
- **building-small-a** (`public/models/house.glb`) from the [Kenney City Builder starter kit](https://github.com/KenneyNL/Starter-Kit-City-Builder), CC0. Reduced to its shape.
- **generic-hand / right** (`public/models/hand.glb`) from the [W3C WebXR input profiles](https://github.com/immersive-web/webxr-input-profiles), W3C Software and Document License. Modified: reduced to its shape, numbers stored more compactly (quantized).
- **@ glyph** (`src/scripts/gl/at-glyph.json`) from Droid Sans Bold, Apache License 2.0, via the three.js typeface fonts.
- **televisionModern, laptop, speaker** (`public/models/tv.glb`, `laptop.glb`, `speaker2.glb`) from the Kenney Furniture Kit, CC0 (via the [ETdoFresh/kenney.nl](https://github.com/ETdoFresh/kenney.nl) mirror). Reduced to shape.
- **Fence** (`public/models/fence.glb`) from Quaternius' Cyberpunk pack, CC0 (via [trebeljahr/quaternius-showcase](https://github.com/trebeljahr/quaternius-showcase)). Reduced to shape.
- **Globe land mask** (`src/scripts/gl/earth-mask.ts`): reduced and inverted from the three.js `earth_specular_2048` texture (MIT repository), derived from NASA Blue Marble imagery (public domain).

## The films of the games (`public/film/`, and the pictures of the same names in `src/assets/work/`)

All three are recordings of the owner's own games. None of the files the games are made of is on this site.

**Ichir** (`ichir.mp4`, `ichir-1.mp4` to `-4`):

- **Face:** [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit), © 2020 USC Institute for Creative Technologies, MIT License (same terms as printed above).
- **Body:** [MakeHuman](http://www.makehumancommunity.org/), CC0.
- **Motion:** "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
- **Stars:** [d3-celestial](https://github.com/ofrohn/d3-celestial), © 2015 Olaf Frohn, BSD 3-Clause License. Only its star catalogue was used, to draw the sky in the film; none of its code is on this site.
- **Milky Way:** NASA/Goddard Space Flight Center Scientific Visualization Studio. Gaia DR2: ESA/Gaia/DPAC.

**The untitled game** (`untitled.mp4`, `untitled-1.mp4` to `-4`):

- **Bodies:** "Reom", from [CharMorph-db](https://github.com/Upliner/CharMorph-db), mesh by ComplexAce, morphs and textures by Hope, licensed under [Creative Commons Attribution](https://creativecommons.org/licenses/by/4.0/). Modified: face and build shaped anew, skin repainted, clothes and gear made for the game.
- **Movement:** [AGLS](https://www.patreon.com/JakubW) (Adventure Game Locomotion System) by Jakub W (Jakub Wos), used with his permission.
- **Milky Way:** [The Milky Way panorama](https://www.eso.org/public/images/eso0932a/) by ESO/S. Brunier, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), shown by the add-on [Sky3D](https://github.com/TokisanGames/Sky3D) (MIT License).
- **Town plan:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, Open Database License 1.0.
- **Models and textures:** [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), CC0.

**Belote** (`belote.mp4`, `belote-1.mp4` to `-4`): its characters began as **Ellie Rig**, **Rain Rig** and **Snow Rig**, © Blender Foundation, [studio.blender.org](https://studio.blender.org), licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Modified: proportions, clothes, hair, colours, fewer triangles.

## The pictures of the apps (`src/assets/work/`)

Screenshots of the owner's own apps.

- **Warsh Mushaf:** the text and the font on its pages are © King Fahd Glorious Quran Printing Complex, used with its written authorization.
- **Seken:** the homes are samples, not real offers. Their photos are from [Unsplash](https://unsplash.com/license).
- **The three Tasufra apps:** the posters, album covers and book covers in the pictures belong to their owners (studios, labels and publishers). They are not covered by any licence of this repository. Nothing here suggests that their owners know or support this site.

- **Ark Home:** the photo of the living room is [by Andy Bob on Unsplash](https://unsplash.com/photos/modern-living-room-with-beige-sofa-and-contemporary-lamp-e29s9vkVUIg), [Unsplash License](https://unsplash.com/license). Cropped.
- **B&M Rim, Jaavar Jak, El Wessit and Livrar:** the products, brands and shops in the pictures belong to their owners. Nothing here suggests that they know or support this site.

## The pictures of the websites (`src/assets/work/page-*.webp`)

Screenshots of live sites.

- **Larkab** (`page-larkab-1`): the photos belong to the newspapers whose articles it lists, among them Sahara Médias and Financial Afrik.
- **Overcode** (`page-overcode-1`): the names, logos and products of its clients belong to them.

They are not covered by any licence of this repository. Nothing here suggests that their owners know or support this site.

## The logo of Overcode (`src/assets/partners/`)

The name and the logo of Overcode belong to Overcode. They stand on the home page and beside the apps made with it, unchanged and in their own colours, because it is a partner of Ark Labs. They are not covered by any licence of this repository.

## The hands that play cards (`public/hands/`, `public/film/hands.mp4`)

The owner's own work, except:

- **three.js** r188, © 2010–2026 three.js authors, MIT License. It is packed into `hands.js`; the text of its licence lies beside it, in `three-licence.txt`, and must stay with every copy.
- **Shape of the hands:** started from the body of [MakeHuman](https://github.com/makehumancommunity/makehuman), CC0. Changed: fitted to a hand of the owner's, made finer, with new nails and skin.
- **Card faces:** the [English pattern](https://commons.wikimedia.org/wiki/Category:SVG_English_pattern_playing_cards) by Dmitry Fomin, CC0. **Card back:** from [Public Domain and CC0 Playing Cards](https://github.com/AustinGabriel/Public-Domain-and-CC0-Playing-Cards) by Austin Gabriel, CC0.

## The bag (`src/assets/work/tasufra-back.webp`, `tasufra-front.webp`)

Made for this site by `scripts/tasufra/build.py`, in [Blender](https://www.blender.org). Nothing in it comes from anyone else.

## The villa (`public/models/villa.glb`)

Made for this site by `scripts/villa/build.py`, in [Blender](https://www.blender.org). Nothing in it comes from anyone else.
