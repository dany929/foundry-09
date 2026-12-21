# Foundry-09 / Литейная 09

A walkable winter industrial complex in Three.js and WebGL 2. H27 is a material and lighting study for a dystopian city-building prototype, with an exterior district, a walkable bridge, and an interior machine hall.

![Foundry-09 H27: exterior and material views](docs/preview.jpg)

## Run locally

```sh
python -m http.server 8769 --bind 127.0.0.1 --directory dist
```

Open `http://127.0.0.1:8769/` in a desktop browser with WebGL 2. Three.js and the textures are included. No CDN is required.

- **5:** Original exterior camera.
- **2 / WASD:** Start the bridge walk and move.
- **E:** Open the gate during the walk.
- **6 / 8:** Inspect snow and concrete at the support, or stair edges.

See [DEVELOPMENT.md](DEVELOPMENT.md) for editable modules and standalone HTML packing, and [README.txt](README.txt) for the detailed material notes. The included Three.js files retain their [license](THREE-LICENSE.txt).
