# Echo handheld firmware: flashing and troubleshooting

Legacy 2-inch build: **v0.1.2**. Hold Power about 1 second to wake; the speaker (I2S amp on BCLK 44, LRCLK 18, DIN 43, SD on GPIO17) switches on only while playing. Logs are over USB only.

Legacy 2-inch board: Waveshare ESP32-S3-Touch-LCD-2 in case v2/v3, board rotated 180°, camera unplugged (Option B). Pins come from Nya's `echo_pins_poc_v01.h`. This firmware has not run on real hardware yet, so the hardware test screen is how to check the wiring.

## 3.5-inch board — care/home preview (413bd29)

Recommend **UPDATE — care/home preview**, four parts, preserving saves/NVS. Production linked; matching engine QEMU/HAL-stub boot; **not board verified**. Instructions, SHA256s, evidence, timing access, gaps and board checklist: [FLASH.md](../FLASH.md).

| Button | Parts |
|---|---|
| UPDATE (recommended) | `0x0` bootloader, `0x8000` partitions, `0x20000` app, `0x330000` core; `echo_35c_core_preview_{bootloader,partitions,app,core}.bin` |
| Start fresh (ERASES ALL SAVES) | Four parts plus`0xF80000 echo_35c_blank_saves.bin`; erases child/Echo/music/book/progress, not just one Echo; keeps NVS |
| Bench check | Unchanged separate hardware-test build, not preview; saves/NVS kept |

UPDATE never touches NVS`0x9000..0x19000` or saves`0xF80000..0x1000000`; W4 partition bytes unchanged. Never update with the full16MiB factory image: it blanks NVS/saves. Book/release/recorded sound and visuals/settings remain incomplete; music/quiet/chirp/3D-den/stay/shared rows are read-only preview information. No games/mission offers, data kept.

No-UART timing: **Home/Origin Lock hold3s → release → multiplication → Next → Touch timing**; last completed5s software maxima, not physical finger-to-pixel.

USB-C data cable; download mode: hold BOOT, tap RESET, release BOOT. PWR about6s turns off. Manual update from this folder:

```sh
esptool.py --chip esp32s3 write_flash 0x0 echo_35c_core_preview_bootloader.bin 0x8000 echo_35c_core_preview_partitions.bin 0x20000 echo_35c_core_preview_app.bin 0x330000 echo_35c_core_preview_core.bin
```

## 3.5-inch board — Full-screen preview (touch, layout, font) (v0v9ae test, 9b6eaa7)

Replaces v0v9ad as the Full-screen preview installer option, alongside the care/home preview above. **v0v9ae test: the Echo It Back screens are redrawn to match the phone: the dusk sky, one even row of pads, note rows under the header, a speech bubble for every line (the Ancient too), progress beads, the sparkle, the picture start tiles and the Ancient touch; the device now follows phone b34e4dea (the phone's saved-Echo reload fix and test fix need no device change); v0v9ad test: the lag is fixed (chirp sounds now load into memory up front, so the SD card is no longer read while the game is drawing) and the intro and warm-up scenes draw their art again (the art is now packed into the build); v0v9ac test: offered names are 7 letters or fewer and show at full size; a longer typed name uses a smaller font so it still fits; Book sits in the header on both screen sizes; boards without the extra memory chip show a friendly screen instead of crashing and rebooting; the build keeps more free internal memory, and a check fails the build if free memory drops under 16 KB. The offered names that changed are Sprocket to Rocket, Marigold to Blossom, Marmalade to Pumpkin, Cinnamon to Nutmeg, Jellybean to Cupcake, Thrumble to Thunder, and Quackaby to Waddle. Pairs, Echo It Back, intro and MusicFX are unchanged: Pairs listening stages and talent card, the full Echo It Back with Ancient Echoes, the first-Echo warmup and care tip, and in-game music touches. Catch and Run is unchanged: in Catch, Echo follows with a spring, gold items zig-zag, the same column never comes three times in a row, and catches line up with Echo's head. In Run, gold sits on the jump peak, Meadow Dash obstacles land on the music's beat with or without the card, and talents unlock like on the phone. Moonlight Glide stays off the beat, same as the phone. SD music is unchanged: with a FAT32 microSD card (exFAT not supported) that has /ECHO/card.json at its root, the device plays title music, home loops by family, day or twilight, and glow level, and all 15 game themes from the card; music crossfades over about 4 seconds between tracks; quiet mode halves card sounds instead of muting them; care, game and button sound effects, Echo-in-a-Box and Jam Pad notes, the home-look and goodbye sounds, and the pet hum while stroking also play from the card. With no card or a broken card file, the title is silent (same as the phone), and sound effects and notes play chiptune blips; quiet mode mutes the chiptune. Download [echo-card-2026.11.23-1.zip](https://github.com/dgnm82/echo-app/releases/download/echo-card-2026.11.23-1/echo-card-2026.11.23-1.zip) (SHA256 `1324847047a52dc8d62cc59eccdcb99cfb87061de11b9d87598ccfc4ca7ad5aa`) and unzip it onto the card so the card has `/ECHO/card.json`. Do not rename files. USB serial `ECHO-CARD?` replies absent, ok, or bad; it never shows on a child screen. This build also starts the card on the 3.5C board, which earlier builds did not. Home fix is unchanged: long chat lines show whole in one bubble; the Echo stands on the grass, branch and room floor; food appears when you feed the Echo. Intro and chat fix is unchanged: intro screens no longer show the home scene underneath; chat text wraps and opens on its first page. All sounds go through 32 kHz output. Also unchanged: the name-keyboard letters and end-card extra lines are full size. Includes Games 2: the family lines game replaces the old Dig runner: Den Dig, Nest Weave or Yarn Tumble by family, with the same rules, tuning, art and words; the Play list fits all six games on one screen; the first two Dig games are warm-ups, then the child's music-level dial sets Dig's difficulty, and the short-run easier rule applies to every game; a v1 save's progress is kept on an app-only update. Still open: no Echo in the game at 320; plain backdrop instead of a scene; no in-game talk bubbles; the dial only drives Dig; the first dial value is the band's starting value; hotspot glow may sit slightly off; no decline stamp; Home bubble flush under the header; touch lag, run legs and finger offset, and title animation; phone b34e4dea. Firmware 9b6eaa7, Echo It Back redraw, lag fix, warm-up art, memory headroom, 7-letter names, and Book in the header.** **UPDATE — Full-screen preview (touch, layout, font)** writes four parts and preserves saves/NVS. **Start fresh — Full-screen preview** adds blank saves at `0xF80000` and **ERASES ALL SAVES**. DIO / 80 MHz / 16 MB. **Not board verified.** Checksums: [FLASH.md](../FLASH.md) (Full-screen preview section) and `SHA256SUMS_visual_v0v9ae`. Download the SD card zip: [echo-card-2026.11.23-1.zip](https://github.com/dgnm82/echo-app/releases/download/echo-card-2026.11.23-1/echo-card-2026.11.23-1.zip).

| Button | Parts |
|---|---|
| UPDATE — Full-screen preview (touch, layout, font) | `0x0` bootloader, `0x8000` partitions, `0x20000` app, `0x330000` core; `echo_35c_visual_v0v9ae_{bootloader,partitions,app,core}.bin` |
| Start fresh — Full-screen preview (ERASES ALL SAVES) | The four parts plus `0xF80000 echo_35c_blank_saves.bin`; erases child/Echo/music/book/progress; keeps NVS |

UPDATE never touches NVS `0x9000..0x19000` or saves `0xF80000..0x1000000`. Never update a device that should keep saves with a 16 MiB factory image: it blanks NVS and saves. The existing care/home preview, W4, bench, and 2-inch entries are unchanged.

Manual keep-saves update from this folder:

```sh
esptool.py --chip esp32s3 write_flash 0x0 echo_35c_visual_v0v9ae_bootloader.bin 0x8000 echo_35c_visual_v0v9ae_partitions.bin 0x20000 echo_35c_visual_v0v9ae_app.bin 0x330000 echo_35c_visual_v0v9ae_core.bin
```

The rest of this note is for the 2-inch board.

## Flash (one click)
1. Open https://dgnm82.github.io/echo-app/flash/ in **Chrome or Edge on a computer**.
2. Plug in the USB-C on the top edge with a **data** cable. Click **Connect**, pick **USB JTAG/serial debug unit**, and allow the erase the first time.
3. When it says "Installation complete", unplug and replug, or press **R** with a paperclip.

**If no port shows up, or it hangs at "Connecting":** put the board in download mode. Hold **B** (pinhole, BOOT), tap **R** (pinhole, RESET), release B, then click Connect again. After flashing, tap R to start the new firmware.

**Manual flash:**
```
esptool.py --chip esp32s3 write_flash 0x0 echo_fw_v0.1.2.bin
```
(The bin is in this folder; it's a merged image at offset 0.)

## What you should see
- **ECHO splash** (1.5 s) with a small green square in the **top-left** corner. If the square is bottom-right, the picture is upside down: see Screen below.
- **Hardware test:** hold the **B button**, or touch the screen, while the splash shows. In the test screen:
  - every part shows **OK** or **--** with a note;
  - it shows the button name and the ladder **mV**, the touch point and a crosshair, the battery voltage, and the IMU tilt (a green dot moves as you lean the case);
  - **A** plays a 3-note chime, **B** buzzes, **L/R** change the glow colour, **Vol+/-** change the volume, and a tap gives a tick and a soft buzz. **Hold B** to leave.
- **Demo:** Pipsong the fox at home. Tap Pipsong to pet: hearts, a pink glow and a soft buzz. Tap the **note bubble** (or press **A**) for Echo It Back.
  - In Echo It Back, Pipsong sings and you tap the coloured pads back. **L/R** gives fewer or more notes (tiers 1-4); **Done** or **B** goes home.
  - **Hold Power** (about 1 s) to sleep. To wake it, hold **Power** (GPIO7) for about 1 s again. The other buttons don't wake it.
  - A boot after a crash is fine; after 3 crashes in a row it opens the test screen in **safe mode** (no sound, glow or motor).

## Troubleshooting (use the test screen)
| Symptom | Check |
|---|---|
| Black screen, but the backlight glows | SPI wires on the FPC. If the image is noisy, lower `LCD_PCLK_HZ` to 40 MHz in `main/echo_pins.h`. |
| Picture upside down / touch in the wrong place | Flip `LCD_ROTATE_180` in `echo_pins.h`; it changes the screen and touch together. |
| "Touch --  no ACK" | The CST816D sleeps until touched: tap once and it should turn OK. If it never does, check the I2C pins 47/48. |
| "Buttons --  idle xxxx mV" (should be about 3300) | The ladder isn't on GPIO2 or the 10k pull-up is missing. The ladder buttons don't wake the unit in v0.1.2: only holding **Power** (its own wire on **GPIO7**) for about 1 second wakes it. |
| A button reads as the wrong one | Compare the mV shown with the ladder steps in `echo_pins.h` (L 300, R 595, A 1055, B 1650, Vol+ 2269, Vol- 2721). Power isn't on the ladder any more (it's its own button on GPIO7), so a reading below about 150 mV means a ladder wiring fault, not a button. Two buttons at once read as nonsense: this is normal for a ladder. |
| No sound | MAX98357A: BCLK **GPIO44** (RX pad), LRCLK **GPIO18**, DIN **GPIO43** (TX pad), **SD on GPIO17** (P1-5), VIN on VBAT, GND. v0.1.2 drives SD high only while sound plays (it is low when idle and in sleep), so a meter on SD reads ~0 V between sounds: that's normal. No sound at all: check SD is on P1-5, not swapped with a neighbour, and that BCLK/DIN aren't swapped. "Speaker OK" only means I2S is running, so listen. Try **Vol+**. |
| Brief click at power-on | Shouldn't happen with v0.1.2: the amp's SD pin (**GPIO17**) is held low from reset (board 10k pull-down, then the firmware) and only goes high while sound plays; BCLK on GPIO44 (RX) stays still during boot, so the ROM log on GPIO43 (TX = DIN) can't reach the speaker. 44/18/43 is the correct wiring. A click on **every** reset suggests **BCLK and DIN are swapped** (BCLK on 43/TX, DIN on 44/RX): swap them. A click when sound starts or stops: check the SD wire is on GPIO17. |
| No glow | NeoPixel data on **GPIO15**, powered from **3V3** (not VBAT). The optional pixel power switch is on **GPIO21** (active low: low = pixels on); without the switch fitted the pixels still work, wired straight to 3V3. The colours run as GRB. The chain order is 0 top-right, 1 right, 2 bottom, 3 left, 4 top-left. |
| "Motor --" | DRV2605L at 0x5A on I2C 47/48. The motor is an ERM on the DRV's OUT+/OUT-. |
| "IMU --" | The QMI8658C (0x6B) is on the board; a miss here points to the I2C bus itself. |
| Battery reads 0 or odd | BAT_ADC is GPIO5 through the 200k/100k divider (×3). There's no fuel gauge, so the reading jumps a little under load. |
| Drains while "off" | The board's red LED still draws a little in deep sleep. v0.1.2 holds the amp in shutdown (SD on **GPIO17** low) and puts the haptic driver (DRV2605L) in standby during sleep. If it still drains fast while off, check the wiring: amp SD really on GPIO17, and the pixel power switch on GPIO21 if fitted. |

## Logs
Connect with any serial monitor on the same USB port (115200 baud; the rate doesn't matter for USB-JTAG), or run `idf.py monitor`. Every part logs OK/MISS at boot, along with button presses, touches and Pipsong's lines.

## Source
The firmware source is kept in a private repository. Every pin is in `main/echo_pins.h`. Art and data are converted from this app at build time by `tools/convert_assets.py`.
