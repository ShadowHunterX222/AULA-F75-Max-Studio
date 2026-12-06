# v0.10.2 — Multi-key reactive input and smoother effects

- Track both global key-down and key-up transitions in the Windows desktop driver.
- Keep every simultaneously held supported key independently active; release each key as soon as the OS reports key-up.
- Clear held-key state when reactive capture stops or the effect is stopped, preventing stuck/ghosted keys.
- Shorten released-key afterglow from 2.5 seconds to 850 ms with a faster decay and prune expired activity from the map.
- Add browser key-up tracking so focused-tab reactive previews also release correctly.
- Precompute pairwise key distances, row/column distances, edge distances and reactive falloff weights once per keyboard layout instead of recalculating them on every frame.
- Preserve the captured USB real-time packet order and inter-report delays.
- Add regression tests for five simultaneous keys, release expiry, desktop key-up IPC and browser key-up tracking.
