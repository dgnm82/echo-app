# 3.5C care/home preview — LOCAL installer checkpoint

**Waveshare ESP32-S3-Touch-LCD-3.5-C only.** Firmware `413bd291faa51db699308cb4f87648e9445fe0d1` (C4), C3 `0ddca125fddc64eb031b4f0d681a413b9e0b3585`; phone pin `f5f8eaa7f2ed5d7cb1fc4ce148c8de00857e148c`. DIO / 80MHz / 16MB, unchanged W4 partition bytes. Local-only: **not deployed or pushed**.

**Production linked. Corresponding engine booted in QEMU with HAL stubs. NOT verified on the board.** QEMU does not validate real LCD/touch/audio/power peripherals.

## Recommend four-part UPDATE — keep saves and NVS

Use **UPDATE — care/home preview** in `flash/index.html` on an HTTPS/local-development installer in Chrome/Edge desktop. Not the 2-inch installer or Start fresh. Use a USB-C data cable. Download mode: hold BOOT, tap RESET, release BOOT. Holding PWR about6s turns off, not download mode.

| Offset | Part | Bytes | SHA256 |
|---|---|---:|---|
| `0x0` | `echo_35c_core_preview_bootloader.bin` | 22320 | `8b8944b0d8d59ae07f5a535289d7b97dd6dccf2d276ed12607a020913e428d9e` |
| `0x8000` | `echo_35c_core_preview_partitions.bin` | 3072 | `3d99bd6ff8f3e1f2fcc437f788f6a38da209864e0cc1dca10180b99c18fabb3c` |
| `0x20000` | `echo_35c_core_preview_app.bin` | 714960 | `920f3ccaa0699ddb26878be2c853e1222a5e0fd4fa5d578e676a3360a1f15a95` |
| `0x330000` | `echo_35c_core_preview_core.bin` | 6291456 | `63a6b0d98aeff752ed6f9f6cd6e527c9163f2c75981e5a8cc98b58d2d75accbb` |

`flash/manifest_35c_companion.json` has these four parts; `flash/SHA256SUMS_core_preview` authenticates them. None of their4KiB erase/write-sector ranges touches **NVS `[0x9000,0x19000)`** or **saves `[0xF80000,0x1000000)`**. No global erase. Device reset is Echo-only and retains child/music; successful new Echo clears the previous book. Game/mission data are preserved but feature-filtered.

Manual four-part update from `flash/` (port selection omitted):

```sh
esptool.py --chip esp32s3 write_flash 0x0 echo_35c_core_preview_bootloader.bin 0x8000 echo_35c_core_preview_partitions.bin 0x20000 echo_35c_core_preview_app.bin 0x330000 echo_35c_core_preview_core.bin
```

## Destructive alternatives — NOT UPDATE

- **Start fresh** adds `echo_35c_blank_saves.bin` at`0xF80000`: irreversibly erases **ALL child/Echo/music/book/progress saves**, unlike firmware Echo-only delete. NVS remains. `manifest_35c_fresh.json` labels this erasure.
- `/workspace/echo/firmware_35c_test/echo_35c_full_core_preview.bin` is a **16MiB FACTORY image** with blank NVS/saves. **Never use it to update W4.** UPDATE does not reference it. Full-image SHA256: `d559b083302274c09ce1ef0d61d2fe595896f9ea8f1db6948ca8b8f7d3f8fc3c`.
- **Bench check** is the unchanged, separate hardware-test build, not the preview; saves/NVS kept.

## Evidence and preview gaps

C3 full host197,331/0 (C3:36,954, including4096 actual-phone scene cases). Final C4 full host/gates are in firmware `docs/CORE_C4.md`; extra C4 ASan/UBSan11,102/0 (11,082 native +20 allocation regressions). Production/QEMU187-symbol +6-module/60-hook link gates, real-core C1–C4 probes, inherited7/7 regressions and no-PSRAM rescue pass. Real c10r/W4 old-app saves and NVS survive app-only migration and a second boot. The staged four-part package also passes unchanged-partition/protected-sector/byte preservation checks; staged `core_preview_report.json` and `core_preview_update_preservation.json` retain evidence. Not a physical-board flash test.

**Care/home preview; book/release/recorded sound incomplete.** Not complete core-phone parity. Warm-up is omitted at the preserved post-commit `orFinish` seam. No games/launch chips/invites, substitute care rewards, need-decay rebalance, mission offers or camera. Full book/farewell/postcards/away-treasure/second-card UI, recorded clips/loops and saved music playback remain C5/C6. Legacy book data remain physically stored on UPDATE, but pre-owner book replay/migration is not delivered here; bounded album capacity is not yet chosen.

C1 Unicode/reading/visual, C2 care/Alive/nap/Bye/bond-up choreography/touch sampling, and C3 thumbnail/wipe/effect/parallax/recorded-hotspot gaps remain. Grown-up music/quiet/chirp/3D-den/stay/shared rows are explicitly **read-only preview information** pending real audio/renderer/farewell dependencies, not fake working switches. Full planned settings acceptance is not closed. Active names/age/always-yes/holiday/weather/clock and coherent continuation are implemented.

Offline decay/daily rules require trusted time. Configure the fixed UTC offset (PST−480 minutes); no automatic IANA/DST transitions. Unset RTC never fabricates elapsed time; cooldown conservatively restarts60s on reboot. Ordinary care has an inherited30s checkpoint window: abrupt power loss may lose the most recent uncheckpointed action. Critical sleep/settings/new-Echo/delete/ceremony commit/reload reconciliation is tested; physical power-loss testing remains.

## Daniel's board checklist

1. Back up saves if needed. On W4 note child/Echo names, bond, music and settings. Use **four-part UPDATE**, not factory/Start fresh; verify retained identity/music after reset. Book playback remains incomplete.
2. Check Clock/PST, Home, pet/feed/hug/sit/nap/Bye/wake. Open settings mid-hold: no delayed reward. Check crop, touch alignment/stale/missed touches, scene travel/hotspots.
3. Change name/age/weather; sleep normally, wake/reset, confirm persistence. Holiday should stop away drain and end on next open. Uncheckpointed hard-unplug actions are not promised durable.
4. Confirm no Play/game launch/invitation, mission offer, coming-soon placeholder or fake care replacement. Bench check is separate.
5. **Touch timing, no UART:** Home/Origin **Lock hold3s → release → solve multiplication → Next → Touch timing**. Wait at least5s. Last completed5s-window maxima: lock wait, input/update, draw, present (µs); touch report sample age and changed-report→present-return (ms). UI navigation is included; tap/B returns. Software values exclude sensor-before-report and LCD scanout;0 means no changed sample in that window, not zero physical latency.
6. Only with expendable data: Echo-only delete must retain child/music; successfully finish a new Echo to clear its old book. Do not use all-saves-erasing Start fresh for that test.

## Part SHA256s

```text
8b8944b0d8d59ae07f5a535289d7b97dd6dccf2d276ed12607a020913e428d9e  echo_35c_core_preview_bootloader.bin
3d99bd6ff8f3e1f2fcc437f788f6a38da209864e0cc1dca10180b99c18fabb3c  echo_35c_core_preview_partitions.bin
920f3ccaa0699ddb26878be2c853e1222a5e0fd4fa5d578e676a3360a1f15a95  echo_35c_core_preview_app.bin
63a6b0d98aeff752ed6f9f6cd6e527c9163f2c75981e5a8cc98b58d2d75accbb  echo_35c_core_preview_core.bin
```

# 3.5C Full-screen preview (touch, layout, font) — v0v9ae test

**Waveshare ESP32-S3-Touch-LCD-3.5-C only.** Firmware `9b6eaa7` (Echo It Back redraw, lag fix, warm-up art, memory headroom, 7-letter names, and Book in the header; v0v9ae test: the Echo It Back screens are redrawn to match the phone: the dusk sky, one even row of pads, note rows under the header, a speech bubble for every line (the Ancient too), progress beads, the sparkle, the picture start tiles and the Ancient touch; the device now follows phone b34e4dea (the phone's saved-Echo reload fix and test fix need no device change); v0v9ad test: the lag is fixed (chirp sounds now load into memory up front, so the SD card is no longer read while the game is drawing) and the intro and warm-up scenes draw their art again (the art is now packed into the build); v0v9ac test: offered names are 7 letters or fewer and show at full size; a longer typed name uses a smaller font so it still fits; Book sits in the header on both screen sizes; boards without the extra memory chip show a friendly screen instead of crashing and rebooting; the build keeps more free internal memory, and a check fails the build if free memory drops under 16 KB. The offered names that changed are Sprocket to Rocket, Marigold to Blossom, Marmalade to Pumpkin, Cinnamon to Nutmeg, Jellybean to Cupcake, Thrumble to Thunder, and Quackaby to Waddle. Pairs, Echo It Back, intro and MusicFX are unchanged: Pairs listening stages and talent card, the full Echo It Back with Ancient Echoes, the first-Echo warmup and care tip, and in-game music touches. Catch and Run is unchanged: in Catch, Echo follows with a spring, gold items zig-zag, the same column never comes three times in a row, and catches line up with Echo's head. In Run, gold sits on the jump peak, Meadow Dash obstacles land on the music's beat with or without the card, and talents unlock like on the phone. Moonlight Glide stays off the beat, same as the phone. SD music is unchanged: with a FAT32 microSD card (exFAT not supported) that has /ECHO/card.json at its root, the device plays title music, home loops by family, day or twilight, and glow level, and all 15 game themes from the card; music crossfades over about 4 seconds between tracks; quiet mode halves card sounds instead of muting them; care, game and button sound effects, Echo-in-a-Box and Jam Pad notes, the home-look and goodbye sounds, and the pet hum while stroking also play from the card. With no card or a broken card file, the title is silent (same as the phone), and sound effects and notes play chiptune blips; quiet mode mutes the chiptune. Download [echo-card-2026.11.23-1.zip](https://github.com/dgnm82/echo-app/releases/download/echo-card-2026.11.23-1/echo-card-2026.11.23-1.zip) (SHA256 `1324847047a52dc8d62cc59eccdcb99cfb87061de11b9d87598ccfc4ca7ad5aa`) and unzip it onto the card so the card has `/ECHO/card.json`. Do not rename files. A brand-name 16 or 32 GB FAT32 microSDHC is recommended; 64 GB+ cards often ship exFAT, which is not supported. USB serial `ECHO-CARD?` replies absent, ok, or bad; it never shows on a child screen. This build also starts the card on the 3.5C board, which earlier builds did not. Home fix is unchanged: long chat lines show whole in one bubble; the Echo stands on the grass, branch and room floor; food appears when you feed the Echo. Intro and chat fix is unchanged: intro screens no longer show the home scene underneath; chat text wraps and opens on its first page. All sounds go through 32 kHz output. Also unchanged: the name-keyboard letters and end-card extra lines are full size. Includes Games 2: the family lines game replaces the old Dig runner: Den Dig, Nest Weave or Yarn Tumble by family, with the same rules, tuning, art and words; the Play list fits all six games on one screen; the first two Dig games are warm-ups, then the child's music-level dial sets Dig's difficulty, and the short-run easier rule applies to every game; a v1 save's progress is kept on an app-only update. Still open: no Echo in the game at 320; plain backdrop instead of a scene; no in-game talk bubbles; the dial only drives Dig; the first dial value is the band's starting value; hotspot glow may sit slightly off; no decline stamp; Home bubble flush under the header; touch lag, run legs and finger offset, and title animation; phone b34e4dea). DIO / 80 MHz / 16 MB, unchanged W4/care-home-preview partition bytes. Replaces v0v9ad as the Full-screen preview installer option; the care/home preview, bench, and other existing entries are unchanged.

**NOT verified on the board.**

## Recommend four-part UPDATE — keep saves and NVS

Use **UPDATE — Full-screen preview (touch, layout, font)** in `flash/index.html` on an HTTPS or local-development installer in Chrome/Edge desktop. Not the 2-inch installer, not the care/home preview buttons, and not Start fresh. Use a USB-C data cable. Download mode: hold BOOT, tap RESET, release BOOT. Holding PWR about 6s turns off, not download mode.

| Offset | Part | Bytes | SHA256 |
|---|---|---:|---|
| `0x0` | `echo_35c_visual_v0v9ae_bootloader.bin` | 22320 | `84db85da12b3f5f11c3ac47634a71a4b9a6a7cf295116bc622cfedab73950cab` |
| `0x8000` | `echo_35c_visual_v0v9ae_partitions.bin` | 3072 | `3d99bd6ff8f3e1f2fcc437f788f6a38da209864e0cc1dca10180b99c18fabb3c` |
| `0x20000` | `echo_35c_visual_v0v9ae_app.bin` | 1046128 | `626f859e08d0ced0702a0e51099059bcd7b5adbd65da9f281b0d9590800adc25` |
| `0x330000` | `echo_35c_visual_v0v9ae_core.bin` | 6291456 | `3c4e7e2fc0371694337844631d5e86c6cb27f4d9b286f01a5cf5e172c73c100d` |

`flash/manifest_35c_visual_v0v9ae.json` has these four parts; `flash/SHA256SUMS_visual_v0v9ae` authenticates them. None of their 4 KiB erase/write-sector ranges touches **NVS `[0x9000,0x19000)`** or **saves `[0xF80000,0x1000000)`**. No global erase.

SD card: download [echo-card-2026.11.23-1.zip](https://github.com/dgnm82/echo-app/releases/download/echo-card-2026.11.23-1/echo-card-2026.11.23-1.zip) (SHA256 `1324847047a52dc8d62cc59eccdcb99cfb87061de11b9d87598ccfc4ca7ad5aa`). Unzip onto a FAT32 microSD card so the card has `/ECHO/card.json` at its root. Do not rename files. exFAT is not supported.

Manual four-part update from `flash/` (port selection omitted):

```sh
esptool.py --chip esp32s3 write_flash 0x0 echo_35c_visual_v0v9ae_bootloader.bin 0x8000 echo_35c_visual_v0v9ae_partitions.bin 0x20000 echo_35c_visual_v0v9ae_app.bin 0x330000 echo_35c_visual_v0v9ae_core.bin
```

## Destructive alternatives — NOT UPDATE

- **Start fresh — Full-screen preview (erases all saves)** adds `echo_35c_blank_saves.bin` at `0xF80000`: irreversibly erases **ALL child/Echo/music/book/progress saves**, unlike firmware Echo-only delete. NVS remains. `manifest_35c_visual_v0v9ae_fresh.json` labels this erasure.
- `/workspace/echo/firmware_35c_test/parts_v0v9ae_9b6eaa7/echo_35c_v0v9ae_9b6eaa7_merged.bin` is a **16 MiB FACTORY image** with blank NVS/saves. It is **not staged in `flash/`**. **Never use it to update a device that should keep saves.** UPDATE does not reference it. Full-image SHA256: `8c86798de3eb779a1275e36da678d841ca232928be93cb60bd19a6de7db54827`.

The care/home preview **Start fresh** button still installs the care/home preview, not this build.

## Part SHA256s

```text
84db85da12b3f5f11c3ac47634a71a4b9a6a7cf295116bc622cfedab73950cab  echo_35c_visual_v0v9ae_bootloader.bin
3d99bd6ff8f3e1f2fcc437f788f6a38da209864e0cc1dca10180b99c18fabb3c  echo_35c_visual_v0v9ae_partitions.bin
626f859e08d0ced0702a0e51099059bcd7b5adbd65da9f281b0d9590800adc25  echo_35c_visual_v0v9ae_app.bin
3c4e7e2fc0371694337844631d5e86c6cb27f4d9b286f01a5cf5e172c73c100d  echo_35c_visual_v0v9ae_core.bin
043e238a765f7cfbc62596a50e53c8ffb6b188a99357b0ebede251725d67589f  echo_35c_blank_saves.bin
1324847047a52dc8d62cc59eccdcb99cfb87061de11b9d87598ccfc4ca7ad5aa  echo-card-2026.11.23-1.zip
```
