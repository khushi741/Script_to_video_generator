"""
AI Instructor Avatar Registry, Photorealistic Mesh Lip-Sync & Hand-Motion Animator,
and Studio Video Thumbnail Generator.
"""

import math
import re
import subprocess
import textwrap
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

AVATARS_DIR = Path(__file__).resolve().parent.parent / "assets" / "avatars"

AVATAR_REGISTRY: Dict[str, Dict[str, Any]] = {
    "aria": {
        "id": "aria",
        "name": "Dr. Aria",
        "role": "STEM Educator",
        "tagline": "Clear, structured academic explanations",
        "accent": "#38BDF8",
        "voice_en": "en-US-AriaNeural",
        "voice_hi": "hi-IN-SwaraNeural",
        "mouth_x": 0.505,
        "mouth_y": 0.296,
        "eye_y": 0.224,
        "hands": [(0.18, 0.64, 0.16, 0.16), (0.80, 0.64, 0.16, 0.16)],
    },
    "atlas": {
        "id": "atlas",
        "name": "Prof. Atlas",
        "role": "Physics & CS Mentor",
        "tagline": "Intuitive derivations & visual models",
        "accent": "#F59E0B",
        "voice_en": "en-US-ChristopherNeural",
        "voice_hi": "hi-IN-MadhurNeural",
        "mouth_x": 0.500,
        "mouth_y": 0.296,
        "eye_y": 0.232,
        "hands": [(0.50, 0.62, 0.20, 0.16)],
    },
    "nova": {
        "id": "nova",
        "name": "Prof. Nova",
        "role": "Tech & Math Tutor",
        "tagline": "Crisp, high-energy concept walkthroughs",
        "accent": "#A855F7",
        "voice_en": "en-GB-SoniaNeural",
        "voice_hi": "hi-IN-SwaraNeural",
        "mouth_x": 0.495,
        "mouth_y": 0.334,
        "eye_y": 0.262,
        "hands": [(0.48, 0.58, 0.18, 0.15), (0.86, 0.58, 0.15, 0.14)],
    },
}


def load_font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    """Loads a clean sans-serif TrueType font if available, else default bitmap font."""
    candidates = (
        [
            "C:/Windows/Fonts/segoeuib.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ]
        if bold
        else [
            "C:/Windows/Fonts/segoeui.ttf",
            "C:/Windows/Fonts/arial.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ]
    )
    for font_path in candidates:
        if Path(font_path).exists():
            try:
                return ImageFont.truetype(font_path, size=size)
            except Exception:
                continue
    return ImageFont.load_default()


def get_avatar(avatar_id: Optional[str]) -> Dict[str, Any]:
    """Returns avatar metadata for a given id, falling back to 'aria'."""
    key = (avatar_id or "aria").strip().lower()
    meta = dict(AVATAR_REGISTRY.get(key, AVATAR_REGISTRY["aria"]))
    meta["image_path"] = str(AVATARS_DIR / f"{meta['id']}.png")
    meta["stage_path"] = str(AVATARS_DIR / f"{meta['id']}_stage.png")
    return meta


def list_avatars() -> List[Dict[str, Any]]:
    """Lists all available presenter avatars."""
    return [
        {
            "id": meta["id"],
            "name": meta["name"],
            "role": meta["role"],
            "tagline": meta["tagline"],
            "accent": meta["accent"],
            "voice_en": meta["voice_en"],
            "voice_hi": meta["voice_hi"],
            "image_url": f"/api/avatars/{meta['id']}/image",
        }
        for meta in AVATAR_REGISTRY.values()
    ]


def create_circular_portrait(
    avatar_id: Optional[str],
    size: int = 160,
    border_color: str = "#38BDF8",
    border_width: int = 4,
    pulse_extra: int = 0,
) -> Image.Image:
    """Renders an anti-aliased circular portrait with studio ring."""
    meta = get_avatar(avatar_id)
    img_path = Path(meta["image_path"])

    canvas_size = size + pulse_extra * 2
    out = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(out)

    if pulse_extra > 0:
        ring_rgba = tuple(int(border_color.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4)) + (80,)
        draw.ellipse([0, 0, canvas_size - 1, canvas_size - 1], outline=ring_rgba, width=3)

    inner_size = size - border_width * 2
    if img_path.exists():
        portrait = Image.open(img_path).convert("RGBA")
        portrait = ImageOps.fit(portrait, (inner_size, inner_size), Image.Resampling.LANCZOS)
    else:
        portrait = Image.new("RGBA", (inner_size, inner_size), "#1E293B")

    mask = Image.new("L", (inner_size * 2, inner_size * 2), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.ellipse([0, 0, inner_size * 2 - 1, inner_size * 2 - 1], fill=255)
    mask = mask.resize((inner_size, inner_size), Image.Resampling.LANCZOS)

    cx = pulse_extra
    cy = pulse_extra
    draw.ellipse([cx, cy, cx + size - 1, cy + size - 1], fill="#0B1221", outline=border_color, width=border_width)
    out.paste(portrait, (cx + border_width, cy + border_width), mask)
    return out


def _parse_srt_intervals(srt_path: Optional[Path], max_duration: float) -> List[Tuple[float, float]]:
    """Extracts spoken (start, end) intervals in seconds from an SRT file."""
    if not srt_path or not srt_path.exists():
        return [(0.2, max(0.5, max_duration - 0.3))]
    pattern = re.compile(r"(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})")
    intervals: List[Tuple[float, float]] = []
    try:
        text = srt_path.read_text(encoding="utf-8", errors="ignore")
        for m in pattern.finditer(text):
            sh, sm, ss, sms, eh, em, es, ems = map(int, m.groups())
            start = sh * 3600 + sm * 60 + ss + sms / 1000.0
            end = eh * 3600 + em * 60 + es + ems / 1000.0
            if end > start:
                intervals.append((max(0.0, start), min(max_duration, end)))
    except Exception:
        pass
    return intervals or [(0.2, max(0.5, max_duration - 0.3))]


def extract_audio_envelope(
    audio_path: Optional[Path],
    duration: float,
    fps: int = 20,
    ffmpeg_bin: Optional[str] = None,
    srt_path: Optional[Path] = None,
) -> List[float]:
    """
    Computes a syllable-rate speech amplitude envelope (0.0..1.0) from MP3 audio
    using FFmpeg PCM decoding, with noise-gating so mouths close cleanly between words.
    """
    total_frames = max(1, int(round(duration * fps)))
    if audio_path and Path(audio_path).exists() and ffmpeg_bin:
        try:
            sample_rate = 8000
            cmd = [
                ffmpeg_bin, "-v", "quiet",
                "-i", str(audio_path),
                "-ac", "1", "-ar", str(sample_rate),
                "-f", "s16le", "pipe:1",
            ]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30)
            if res.returncode == 0 and len(res.stdout) > 100:
                samples = np.frombuffer(res.stdout, dtype=np.int16).astype(np.float32) / 32768.0
                chunk = max(1, int(sample_rate / fps))
                raw_env: List[float] = []
                for f_idx in range(total_frames):
                    s0 = f_idx * chunk
                    s1 = min(len(samples), s0 + chunk)
                    if s0 >= len(samples):
                        raw_env.append(0.0)
                    else:
                        rms = float(np.sqrt(np.mean(samples[s0:s1] ** 2)))
                        raw_env.append(rms)

                arr = np.array(raw_env, dtype=np.float32)
                p95 = float(np.percentile(arr, 95)) if len(arr) > 0 else 1.0
                scale = max(p95, 0.04)
                norm = np.clip(arr / scale, 0.0, 1.0)
                gated = np.where(norm < 0.14, 0.0, np.power((norm - 0.14) / 0.86, 0.85))
                out_env: List[float] = []
                prev = 0.0
                for v in gated.tolist():
                    val = 0.65 * v + 0.35 * prev if v >= prev else 0.45 * v + 0.55 * prev
                    out_env.append(round(min(1.0, val), 4))
                    prev = val
                return out_env
        except Exception:
            pass

    intervals = _parse_srt_intervals(srt_path, duration)
    env: List[float] = []
    for i in range(total_frames):
        t = i / fps
        speaking = any(s <= t <= e for s, e in intervals)
        if speaking:
            syllable = max(0.0, math.sin(t * 15.0) * 0.55 + 0.45)
            env.append(round(syllable, 4))
        else:
            env.append(0.0)
    return env


def _bilinear_sample(arr: np.ndarray, src_y: np.ndarray, src_x: np.ndarray) -> np.ndarray:
    """Fast vectorized bilinear image sampling for smooth distortion-free warping."""
    h, w, _ = arr.shape
    x0 = np.clip(np.floor(src_x).astype(np.int32), 0, w - 2)
    y0 = np.clip(np.floor(src_y).astype(np.int32), 0, h - 2)
    x1 = x0 + 1
    y1 = y0 + 1

    fx = (src_x - x0)[..., None]
    fy = (src_y - y0)[..., None]

    top = arr[y0, x0] * (1.0 - fx) + arr[y0, x1] * fx
    bot = arr[y1, x0] * (1.0 - fx) + arr[y1, x1] * fx
    out = top * (1.0 - fy) + bot * fy
    return np.clip(out, 0, 255).astype(np.uint8)


class AvatarAnimator:
    """
    Renders seamless waist-up photorealistic teacher frames (410x548 RGBA)
    using texture-preserving bilinear mesh warping for natural lip articulation,
    eyelid blinks, posture sway, and subtle real-hand teaching motion.
    """

    STAGE_W = 410
    STAGE_H = 548

    def __init__(self, avatar_id: Optional[str]):
        self.meta = get_avatar(avatar_id)
        self.accent = self.meta["accent"]
        self.name_font = load_font(18, bold=True)
        self.role_font = load_font(12, bold=False)

        stage_path = Path(self.meta["stage_path"])
        fallback_path = Path(self.meta["image_path"])
        chosen = stage_path if stage_path.exists() else fallback_path
        if chosen.exists():
            base = Image.open(chosen).convert("RGB")
            base = ImageOps.fit(base, (self.STAGE_W, self.STAGE_H), Image.Resampling.LANCZOS)
        else:
            base = Image.new("RGB", (self.STAGE_W, self.STAGE_H), "#0B1221")

        self.base_arr = np.asarray(base, dtype=np.float32)
        w, h = self.STAGE_W, self.STAGE_H
        self.yy, self.xx = np.mgrid[0:h, 0:w].astype(np.float32)

        # Calibrated lip/jaw mesh fields
        mx = w * float(self.meta.get("mouth_x", 0.50))
        my = h * float(self.meta.get("mouth_y", 0.30))
        ey = h * float(self.meta.get("eye_y", 0.23))

        # Lower jaw drop (pulls chin/lower lip smoothly downward, leaving upper lip anchored)
        jdx = (self.xx - mx) / 26.0
        jdy = (self.yy - (my + 12.0)) / 24.0
        self.jaw_mask = np.clip(1.0 - (jdx ** 2 + jdy ** 2), 0.0, 1.0) ** 1.5
        self.jaw_mask[self.yy < my + 1.0] = 0.0

        # Upper lip micro lift
        udx = (self.xx - mx) / 18.0
        udy = (self.yy - (my - 3.0)) / 9.0
        self.upper_lip_mask = np.clip(1.0 - (udx ** 2 + udy ** 2), 0.0, 1.0) ** 1.6
        self.upper_lip_mask[self.yy > my + 1.0] = 0.0

        # Organic oral shadow region positioned just below upper teeth/lip seam
        cdx = (self.xx - mx) / 13.0
        cdy = (self.yy - (my + 5.0)) / 5.2
        self.oral_shadow_mask = np.clip(1.0 - (cdx ** 2 + cdy ** 2), 0.0, 1.0) ** 1.4

        # Eyelid blink warp masks (left & right eyes)
        self.eye_mask = np.zeros((h, w), dtype=np.float32)
        for ex_frac in (0.435, 0.565):
            ex = w * ex_frac
            edx = (self.xx - ex) / 16.0
            edy = (self.yy - (ey - 2.0)) / 9.0
            em = np.clip(1.0 - (edx ** 2 + edy ** 2), 0.0, 1.0) ** 1.5
            em[self.yy > ey + 5.0] = 0.0
            self.eye_mask = np.maximum(self.eye_mask, em)

        # Real-hand motion field over the teacher's photographed hands/forearms
        self.hand_weights: List[np.ndarray] = []
        for hx_f, hy_f, hrx_f, hry_f in self.meta.get("hands", []):
            hx, hy = w * hx_f, h * hy_f
            hrx, hry = w * hrx_f, h * hry_f
            hdx = (self.xx - hx) / hrx
            hdy = (self.yy - hy) / hry
            hw = np.clip(1.0 - (hdx ** 2 + hdy ** 2), 0.0, 1.0) ** 1.6
            self.hand_weights.append(hw)

        # Soft studio edge-feathered mask so teacher blends invisibly into studio backdrop
        edge_x = np.clip(np.minimum(self.xx / 68.0, (w - 1 - self.xx) / 48.0), 0.0, 1.0) ** 1.2
        edge_y = np.clip(np.minimum(self.yy / 48.0, (h - 1 - self.yy) / 44.0), 0.0, 1.0) ** 1.2
        alpha_arr = (edge_x * edge_y * 255.0).astype(np.uint8)
        self.stage_alpha = Image.fromarray(alpha_arr)

    def build_teacher_stage(self, amp: float, t_sec: float) -> Image.Image:
        """
        Renders a seamless photorealistic teacher frame (410x548 RGBA) with
        texture-preserving lip sync, blinking, real-hand motion, and a subtle nameplate.
        """
        src_y = self.yy.copy()
        src_x = self.xx.copy()

        # 1. Bilinear mesh lip sync (pure image warp + natural oral shading)
        if amp > 0.07:
            jaw_drop = 6.8 * amp
            lip_lift = 1.3 * amp
            src_y -= jaw_drop * self.jaw_mask
            src_y += lip_lift * self.upper_lip_mask

        # 2. Natural eyelid blink (~150ms every 3.5s)
        blink_phase = t_sec % 3.5
        if 3.22 <= blink_phase <= 3.37:
            blink_strength = math.sin(((blink_phase - 3.22) / 0.15) * math.pi)
            src_y -= (8.5 * blink_strength) * self.eye_mask

        # 3. Expressive real-hand & forearm motion (warping the photographed hands!)
        hand_energy = 0.25 + 0.95 * amp
        for idx, hw in enumerate(self.hand_weights):
            phase = t_sec * (2.6 + idx * 0.45) + idx * 1.4
            dy_hand = math.sin(phase) * (10.0 * hand_energy)
            dx_hand = math.cos(phase * 0.75) * (5.5 * hand_energy)
            # Invert offset in source coords so image moves in (+dx, -dy) visual direction
            src_y += dy_hand * hw
            src_x -= dx_hand * hw

        # 4. Subtle upper-body breathing & speaking head sway
        sway_x = math.cos(t_sec * 1.4) * (1.2 + 2.2 * amp)
        sway_y = math.sin(t_sec * 2.1) * (1.5 + 2.5 * amp)
        src_x -= sway_x
        src_y -= sway_y

        warped_rgb = _bilinear_sample(self.base_arr, src_y, src_x)

        # Apply subtle organic mouth interior shadow proportional to speech opening
        if amp > 0.10:
            shade = 1.0 - (0.48 * amp) * self.oral_shadow_mask[..., None]
            warped_rgb = np.clip(warped_rgb.astype(np.float32) * shade, 0, 255).astype(np.uint8)

        stage = Image.fromarray(warped_rgb).convert("RGBA")
        stage.putalpha(self.stage_alpha)

        # Subtle floating presenter nameplate near lower-right shoulder (no volume bars)
        draw = ImageDraw.Draw(stage)
        badge_x0, badge_y0, badge_x1, badge_y1 = 22, self.STAGE_H - 72, 232, self.STAGE_H - 14
        draw.rounded_rectangle(
            [badge_x0, badge_y0, badge_x1, badge_y1],
            radius=12,
            fill=(8, 13, 26, 215),
            outline=self.accent if amp > 0.12 else "#334155",
            width=2,
        )
        draw.text((badge_x0 + 14, badge_y0 + 8), self.meta["name"], font=self.name_font, fill="#F8FAFC")
        draw.text((badge_x0 + 14, badge_y0 + 32), self.meta["role"], font=self.role_font, fill="#94A3B8")

        return stage


def generate_video_thumbnail(
    topic: str,
    output_png: Path,
    avatar_id: Optional[str] = "aria",
    scenes_count: int = 4,
    language: str = "en",
) -> Path:
    """Generates a 1280x720 studio thumbnail featuring the presenter avatar and topic."""
    meta = get_avatar(avatar_id)
    accent = meta["accent"]
    w, h = 1280, 720

    img = Image.new("RGB", (w, h), "#060B17")
    draw = ImageDraw.Draw(img)

    for gx in range(0, w, 48):
        draw.line([(gx, 0), (gx, h)], fill="#0D1528", width=1)
    for gy in range(0, h, 48):
        draw.line([(0, gy), (w, gy)], fill="#0D1528", width=1)

    draw.rectangle([0, 0, w, 10], fill=accent)
    draw.rounded_rectangle([54, 54, w - 54, h - 54], radius=28, fill="#0D1526", outline="#1E293B", width=2)

    badge_font = load_font(20, bold=True)
    lang_label = "HINDI" if language == "hi" else "ENGLISH"
    badge_text = f"LUMIERE STUDIO  ·  {scenes_count} SCENES  ·  {lang_label}"
    draw.rounded_rectangle([96, 98, 96 + len(badge_text) * 12 + 36, 138], radius=10, fill="#16213A", outline=accent, width=2)
    draw.text((114, 106), badge_text, font=badge_font, fill=accent)

    title_font = load_font(56, bold=True)
    lines = textwrap.wrap(topic.strip() or "AI Explainer Video", width=22)[:4]
    ty = 176
    for line in lines:
        draw.text((96, ty), line, font=title_font, fill="#F8FAFC")
        bbox = draw.textbbox((96, ty), line, font=title_font)
        ty = bbox[3] + 14

    pill_font = load_font(24, bold=True)
    sub_font = load_font(18, bold=False)
    draw.rounded_rectangle([96, 520, 680, 616], radius=16, fill="#131E35", outline="#334155", width=2)
    mini_portrait = create_circular_portrait(meta["id"], size=66, border_color=accent, border_width=3)
    img.paste(mini_portrait, (114, 535), mini_portrait)
    draw.text((196, 540), f"Taught by {meta['name']}", font=pill_font, fill="#F8FAFC")
    draw.text((196, 574), f"{meta['role']}  ·  AI Voice & Visuals", font=sub_font, fill="#94A3B8")

    hero_portrait = create_circular_portrait(meta["id"], size=360, border_color=accent, border_width=8, pulse_extra=18)
    img.paste(hero_portrait, (w - hero_portrait.width - 96, (h - hero_portrait.height) // 2), hero_portrait)

    output_png = Path(output_png)
    output_png.parent.mkdir(parents=True, exist_ok=True)
    img.save(output_png, format="PNG")
    return output_png
