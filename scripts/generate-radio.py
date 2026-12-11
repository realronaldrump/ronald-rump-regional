"""Regenerate the bundled synthetic tower transmissions on macOS with say and ffmpeg."""
from pathlib import Path
import json
import subprocess
import tempfile
import wave

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "radio"
OUT.mkdir(exist_ok=True)
flights = [
    ("SP", "Silverpine two one eight", "one", "Reed"),
    ("NC", "Northcrest four zero seven", "two", "Sandy"),
    ("AV", "Alpenglow six three two", "three", "Eddy"),
]
lines = [("opening", "Samantha", "Aspen tower. Runway one five in use."),
         ("ground-opening", "Samantha", "Aspen ground, one two one point niner.")]
lines.extend([
    ("weather-west", "Reed", "Aspen tower, Silverpine two one eight. Visibility dropping in snow off the west end."),
    ("snow-closing", "Samantha", "All stations, runway one five, three three closed for snow removal."),
    ("snow-entry", "Eddy", "Aspen tower, Snow Seven and Broom Two entering at the south end."),
    ("snow-hold", "Samantha", "Northcrest four zero seven, hold short. Snow equipment on the runway."),
    ("snow-check", "Flo", "Tower, Operations One. Last sweep complete, checking the runway."),
    ("snow-clear", "Flo", "Operations One and all vehicles clear of the runway."),
    ("snow-open", "Samantha", "Runway one five, three three reopened."),
    ("closed-opening", "Samantha", "Aspen tower. Runway closed for snow removal. Equipment on the field."),
    ("ground-closed", "Samantha", "Aspen ground. Snow crews on the runway. Hold short."),
])
for code, call, gate, pilot in flights:
    messages = [
        ("final", "Samantha", f"{call}, runway one five, cleared to land."),
        ("landback", pilot, f"Cleared to land one five, {call}."),
        ("exit", "Samantha", f"{call}, turn right when able. Contact ground."),
        ("stand", pilot, f"Ramp, {call}, on stand Alpha {gate}."),
        ("push", pilot, f"Ground, {call}, ready for pushback at Alpha {gate}."),
        ("taxi", "Samantha", f"{call}, runway three three, taxi via Alpha. Hold short."),
        ("holdback", pilot, f"Hold short three three, {call}."),
        ("lineup", "Samantha", f"{call}, runway three three, line up and wait."),
        ("takeoff", "Samantha", f"{call}, runway three three, cleared for takeoff."),
        ("takeback", pilot, f"Cleared for takeoff runway three three, {call}."),
        ("departure", "Samantha", f"{call}, contact departure. Good evening."),
    ]
    lines.extend((code + "-" + key, voice, line) for key, voice, line in messages)

with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    rate = 22050
    timeline = {}
    length = 0
    with wave.open(str(tmp / "channel.wav"), "wb") as mix:
        mix.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        for key, voice, phrase in lines:
            subprocess.run(["say", "-v", voice, "-r", "195", "-o", str(tmp / "voice.aiff"), phrase], check=True)
            pcm = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(tmp / "voice.aiff"), "-af",
                "highpass=f=290,lowpass=f=3380,acompressor=threshold=0.095:ratio=4:attack=7:release=75,volume=1.65",
                "-ar", str(rate), "-ac", "1", "-f", "s16le", "-"])
            frames = len(pcm) // 2
            timeline[key] = [round(length / rate, 5), round(frames / rate, 5), phrase]
            mix.writeframes(pcm + bytes(2 * 2205))
            length += frames + 2205
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(tmp / "channel.wav"), "-c:a",
        "aac", "-b:a", "42k", "-movflags", "+faststart", str(OUT / "tower.m4a")], check=True)
    (OUT / "cues.json").write_text(json.dumps(timeline, separators=(",", ":")))
