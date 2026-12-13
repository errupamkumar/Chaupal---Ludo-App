"""On-device end-to-end check of the store build (Phase 2), driven through adb and UI Automator.

Plays the first-launch journey like a new player and checks the release-1.0 promises on a real
emulator or phone: language first, offline-only home, How to play, the one-question-per-screen
game setup (with the player's name), a game against the computer, "Leave this game?" on Back,
continue after leaving, portrait lock, the welcome when the app opens again, continue after the
app is killed, and recovery after Android ends the process in the background. Fails on any app
crash.

    python scripts/e2e_android.py [--apk path/to.apk] [--out folder] [--serial emulator-5554]

Needs adb on PATH (or ANDROID_HOME). Screenshots of each step go to --out.

The phone's animations are switched off while it runs (and back on at the end), as UI tests
usually do: UI Automator can only read a screen once it stops changing, and the game table pulses
for as long as it waits for a move. The app then shows its reduced-motion version.
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

PACKAGE = "com.chaupal.app"
ACTIVITY = f"{PACKAGE}/.MainActivity"
ANIMATION_SCALES = ("animator_duration_scale", "transition_animation_scale", "window_animation_scale")


class Device:
    def __init__(self, serial: str | None, out: Path) -> None:
        sdk = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
        adb = Path(sdk, "platform-tools", "adb.exe" if os.name == "nt" else "adb") if sdk else None
        self.adb = [str(adb) if adb and adb.exists() else "adb"] + (["-s", serial] if serial else [])
        self.out = out
        self.shots = 0

    def run(self, *args: str, check: bool = True) -> str:
        result = subprocess.run(self.adb + list(args), capture_output=True, text=True, encoding="utf-8",
                                errors="replace")
        if check and result.returncode != 0:
            raise RuntimeError(f"adb {' '.join(args)} failed: {result.stderr.strip()}")
        return result.stdout

    def shell(self, command: str, check: bool = True) -> str:
        return self.run("shell", command, check=check)

    def nodes(self) -> list[ET.Element]:
        for _ in range(5):
            # Remove the old dump first: a failed dump (UI not idle yet) must not return a stale screen.
            self.shell("rm -f /sdcard/chaupal-ui.xml", check=False)
            said = self.shell("uiautomator dump /sdcard/chaupal-ui.xml", check=False)
            if "dumped to" in said:
                xml = self.shell("cat /sdcard/chaupal-ui.xml", check=False)
                if "<hierarchy" in xml:
                    return list(ET.fromstring(xml[xml.index("<hierarchy"):]).iter("node"))
            time.sleep(1)
        raise RuntimeError("could not read the screen with uiautomator")

    def find(self, pattern: str) -> ET.Element | None:
        """The smallest on-screen element whose text or label matches (the button, not its card)."""
        regex = re.compile(pattern)
        matches = [
            node
            for node in self.nodes()
            if regex.search(node.get("text", "")) or regex.search(node.get("content-desc", ""))
        ]
        return min(matches, key=area) if matches else None

    def wait_for(self, pattern: str, seconds: float = 30) -> ET.Element:
        deadline = time.time() + seconds
        while time.time() < deadline:
            node = self.find(pattern)
            if node is not None:
                return node
            self.dismiss_system_anr()
            time.sleep(0.7)
        self.screenshot(f"missing-{re.sub(r'[^a-z]+', '-', pattern.lower())[:30]}")
        raise AssertionError(f"'{pattern}' did not appear on screen")

    def tap(self, pattern: str, seconds: float = 30) -> None:
        node = self.wait_for(pattern, seconds)
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds", "")))
        self.shell(f"input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
        time.sleep(1.2)

    def dismiss_system_anr(self) -> None:
        """A slow emulator sometimes shows "System UI isn't responding": not our app; wait."""
        for node in self.nodes():
            if "isn't responding" in node.get("text", "") and "Chaupal" not in node.get("text", ""):
                wait = self.find("^Wait$")
                if wait is not None:
                    x1, y1, x2, y2 = map(int, re.findall(r"\d+", wait.get("bounds", "")))
                    self.shell(f"input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
                    print("  (dismissed a system 'not responding' dialog)")
                return

    def scroll_to(self, pattern: str, swipes: int = 5) -> ET.Element:
        """Swipes up until `pattern` is on screen (content below the fold)."""
        for _ in range(swipes):
            node = self.find(pattern)
            if node is not None:
                return node
            self.shell("input swipe 540 1500 540 700 400")
            time.sleep(1)
        return self.wait_for(pattern, 2)

    def back(self) -> None:
        self.shell("input keyevent 4")
        time.sleep(1.2)

    def screenshot(self, name: str) -> None:
        self.shots += 1
        self.out.mkdir(parents=True, exist_ok=True)
        path = self.out / f"{self.shots:02d}-{name}.png"
        data = subprocess.run(self.adb + ["exec-out", "screencap", "-p"], capture_output=True).stdout
        path.write_bytes(data)

    def evening_sky_showing(self) -> bool:
        """Whether the welcome's evening sky fills the screen, read from the pixels.

        The welcome lasts a few seconds while the app is still starting, when UI Automator cannot
        read the screen yet, so this looks at a strip down the left edge instead: parchment on Home,
        evening colours on the welcome (blue-violet to maroon to orange; not black, which is just
        the window before the app draws).
        """
        # The screen is read on the phone and only the sampled pixels come back (a whole raw
        # screenshot is 8 MB: too slow to catch a greeting that lasts a few seconds).
        width, height = map(int, self.shell("wm size").strip().split()[-1].split("x"))
        x = width // 50
        offsets = [
            (y * width + x) * 4
            for y in range(int(height * 0.40), int(height * 0.90), max(1, height // 25))
        ]
        script = (
            "screencap /sdcard/chaupal-sky.raw; "
            f"head=$(( $(wc -c < /sdcard/chaupal-sky.raw) - {width * height * 4} )); "
            f"for o in {' '.join(map(str, offsets))}; do "
            "dd if=/sdcard/chaupal-sky.raw bs=1 skip=$((head + o)) count=3 2>/dev/null | od -An -tu1; "
            "done"
        )
        dark = total = 0
        for line in self.shell(script, check=False).splitlines():
            values = [int(v) for v in line.split()]
            if len(values) != 3:
                continue
            r, g, b = values
            total += 1
            light = 0.299 * r + 0.587 * g + 0.114 * b
            dark += 25 < light < 160 and (b - g > 25 or r - g > 40)
        return total > 0 and dark / total > 0.8

    def launch(self) -> int:
        output = self.shell(f"am start -W -n {ACTIVITY}")
        match = re.search(r"TotalTime: (\d+)", output)
        return int(match.group(1)) if match else -1

    def crashed(self) -> list[str]:
        log = self.run("logcat", "-d", "-b", "crash", check=False)
        return [line for line in log.splitlines() if PACKAGE in line or "FATAL EXCEPTION" in line]


def area(node: ET.Element) -> int:
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds", "[0,0][0,0]")))
    return (x2 - x1) * (y2 - y1)


def step(name: str) -> None:
    print(f"- {name}", flush=True)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--apk")
    parser.add_argument("--out", default="e2e-screens")
    parser.add_argument("--serial")
    args = parser.parse_args()
    d = Device(args.serial, Path(args.out))

    if args.apk:
        step(f"install {args.apk}")
        d.run("install", "-r", args.apk)
    d.shell(f"pm clear {PACKAGE}")
    d.run("logcat", "-c", check=False)
    d.shell("settings put system accelerometer_rotation 0")
    d.shell("settings put system user_rotation 0")
    for scale in ANIMATION_SCALES:
        d.shell(f"settings put global {scale} 0")

    step("cold start shows the language picker")
    print(f"  cold start: {d.launch()} ms")
    d.wait_for("^English$", 30)
    d.screenshot("language")
    d.tap("^English$")

    step("home: offline games only, with How to play for a new player")
    d.wait_for("^Play with Computer")
    for absent in ("Play Online", "Play with Friends", "Leaderboard", "No internet needed"):
        assert d.find(absent) is None, f"'{absent}' must not show in the store build"
    d.wait_for("New here\\? Learn in 1 minute")
    d.screenshot("home")

    step("How to play, from the new-player button")
    d.tap("New here\\? Learn in 1 minute")
    d.wait_for("^Step 1 of 8")  # one card at a time
    d.tap("^Next card$")
    d.wait_for("Roll a 6 to come out")
    d.screenshot("how-to-play")
    d.back()
    d.wait_for("^Play with Computer")
    d.scroll_to("^How to play$")
    d.screenshot("home-footer")
    d.shell("input swipe 540 700 540 1500 400")

    step("set up a quick game against the computer, one question per screen")
    d.tap("^Play with Computer")
    d.wait_for("^How many computers\\?$")
    d.screenshot("setup-players")
    d.tap("^1 computer")  # a tapped answer moves on by itself
    d.wait_for("^What's your name\\?$")
    d.tap("^Your name$")
    d.shell("input text Ramesh")
    d.shell("input keyevent 111")  # close the keyboard
    time.sleep(1)
    d.screenshot("setup-name")
    d.tap("^Next$")
    d.wait_for("^Pick your colour$")
    d.screenshot("setup-colour")
    d.tap("^Next$")
    d.wait_for("^How clever is the computer\\?$")
    d.tap("^Next$")
    d.wait_for("^How long a game\\?$")
    d.tap("^Quick game")
    d.screenshot("setup-length")
    d.tap("^Start game$")
    d.wait_for("^Roll the dice$")
    d.tap("^Roll the dice$")
    time.sleep(2)
    d.screenshot("game")

    step("portrait stays portrait when the phone is turned")
    d.shell("settings put system user_rotation 1")
    time.sleep(2)
    size = d.shell("wm size").strip().split()[-1]
    w, h = map(int, size.split("x"))
    d.screenshot("turned")
    # The orientation the app is actually drawn in (0 = portrait), on every Android version.
    rotation = re.search(r"SurfaceOrientation: (\d)", d.shell("dumpsys input", check=False))
    d.shell("settings put system user_rotation 0")
    assert rotation is not None, "could not read the screen orientation"
    assert rotation.group(1) == "0", f"screen rotated to {rotation.group(1)} while a game was open"
    print(f"  display {w}x{h}, phone turned, app orientation {rotation.group(1)} (portrait)")

    step("Back asks before leaving; Keep playing stays")
    d.back()
    d.wait_for("Leave this game\\?")
    time.sleep(1)  # let the card finish rising before reading button positions
    d.screenshot("leave-question")
    d.tap("^Keep playing$")
    assert d.find("Leave this game\\?") is None
    d.wait_for("^Roll the dice$|is playing|Tap the glowing")

    step("Leave goes home, where the game can be continued")
    d.back()
    d.tap("^Leave$")
    d.wait_for("^Continue your game")
    d.screenshot("home-continue")

    step("app killed: a welcome by name, and the game is still there after a restart")
    d.shell(f"am force-stop {PACKAGE}")
    print(f"  warm start: {d.launch()} ms")
    deadline = time.time() + 20
    while not d.evening_sky_showing():
        assert time.time() < deadline, "no welcome when the app opened again"
        time.sleep(0.3)
    d.screenshot("welcome")
    sw, sh = map(int, d.shell("wm size").strip().split()[-1].split("x"))
    # A tap anywhere closes it. The welcome may already have closed by itself
    # (it lasts 4 s), so tap where Home has only the painted name, not a button.
    d.shell(f"input tap {sw // 2} {sh // 5}")
    time.sleep(1.5)
    assert not d.evening_sky_showing(), "the welcome did not close on a tap"
    d.tap("^Continue your game")
    d.wait_for("^Roll the dice$|is playing|Tap the glowing")

    step("Android ends the process in the background: the app comes back without crashing")
    d.shell("input keyevent 3")  # Home
    time.sleep(2)
    d.shell(f"am kill {PACKAGE}")
    time.sleep(2)
    d.launch()
    time.sleep(4)
    assert d.shell(f"pidof {PACKAGE}", check=False).strip(), "app is not running after restore"
    d.screenshot("after-process-death")

    crashes = d.crashed()
    assert not crashes, "app crashed:\n" + "\n".join(crashes[:20])
    d.shell("settings put system accelerometer_rotation 1")
    for scale in ANIMATION_SCALES:
        d.shell(f"settings put global {scale} 1")
    print(f"PASS: all steps, screenshots in {d.out}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (AssertionError, RuntimeError) as failure:
        print(f"FAIL: {failure}", file=sys.stderr)
        sys.exit(1)
