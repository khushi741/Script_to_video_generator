"""
Progressive Smartboard + Photorealistic Moving AI Teacher Renderer (Pillow + FFmpeg).
Left stage renders progressive, step-by-step animated educational visuals; right stage
seamlessly composites the photorealistic teacher with audio-synced lip & hand motion.
"""

import math
import subprocess
import textwrap
from pathlib import Path
from typing import List, Optional, Tuple

from PIL import Image, ImageDraw, ImageFont

from src.avatars import AvatarAnimator, extract_audio_envelope, load_font
from src.schemas import SceneScript
from core.logger import setup_logger

logger = setup_logger("pillow_renderer")

WIDTH = 1280
HEIGHT = 720
RENDER_FPS = 20

COLOR_BG = "#080D1A"
COLOR_CARD = "#131C31"
COLOR_CARD_BORDER = "#29354D"
COLOR_TEXT = "#F8FAFC"
COLOR_ACCENT = "#38BDF8"
COLOR_MUTED = "#94A3B8"
COLOR_HIGHLIGHT = "#F59E0B"

BOARD_LEFT = 52
BOARD_RIGHT = 836
TEACHER_POS = (854, 42)


def _latex_to_unicode(formula: str) -> str:
    """Converts common LaTeX math tokens into readable Unicode symbols."""
    return (
        formula.strip()
        .replace("\\cdot", "·")
        .replace("\\times", "×")
        .replace("\\Delta", "Δ")
        .replace("\\approx", "≈")
        .replace("\\rightarrow", "→")
        .replace("\\le", "≤")
        .replace("\\ge", "≥")
        .replace("\\sum", "∑")
        .replace("\\int", "∫")
        .replace("\\pi", "π")
        .replace("\\theta", "θ")
        .replace("\\alpha", "α")
        .replace("\\beta", "β")
        .replace("\\lambda", "λ")
        .replace("\\frac{", "(")
        .replace("}{", ") / (")
        .replace("{", "")
        .replace("}", "")
        .replace("\\", "")
    )


def _draw_wrapped_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    xy: Tuple[int, int],
    font: ImageFont.ImageFont,
    fill: str,
    max_chars: int = 44,
    line_spacing: int = 8,
    max_lines: Optional[int] = None,
) -> int:
    """Draws wrapped lines starting at xy and returns the bottom y coordinate."""
    lines = textwrap.wrap(text.strip(), width=max_chars) or [text.strip()]
    if max_lines and len(lines) > max_lines:
        lines = lines[:max_lines]
        if len(lines[-1]) > 3:
            lines[-1] = lines[-1][:-3] + "..."

    x, y = xy
    for line in lines:
        draw.text((x, y), line, font=font, fill=fill)
        bbox = draw.textbbox((x, y), line, font=font)
        y = bbox[3] + line_spacing
    return y


def _draw_background_grid(draw: ImageDraw.ImageDraw) -> None:
    """Adds subtle studio grid lines across the dark obsidian backdrop."""
    for gx in range(0, WIDTH, 48):
        draw.line([(gx, 0), (gx, HEIGHT)], fill="#0D1426", width=1)
    for gy in range(0, HEIGHT, 48):
        draw.line([(0, gy), (WIDTH, gy)], fill="#0D1426", width=1)


def _draw_header(draw: ImageDraw.ImageDraw, title: str, badge: str) -> int:
    """Draws the top accent bar, badge, and scene heading on the smartboard."""
    draw.rectangle([0, 0, WIDTH, 6], fill=COLOR_ACCENT)
    badge_font = load_font(15, bold=True)
    title_font = load_font(32, bold=True)

    badge_text = badge.upper()
    draw.rounded_rectangle([BOARD_LEFT, 30, BOARD_LEFT + len(badge_text) * 11 + 26, 62], radius=8, fill=COLOR_CARD, outline=COLOR_ACCENT, width=2)
    draw.text((BOARD_LEFT + 13, 36), badge_text, font=badge_font, fill=COLOR_ACCENT)

    bottom_y = _draw_wrapped_text(draw, title, (BOARD_LEFT, 76), title_font, COLOR_TEXT, max_chars=36, max_lines=2)
    draw.line([(BOARD_LEFT, bottom_y + 8), (BOARD_RIGHT, bottom_y + 8)], fill=COLOR_CARD_BORDER, width=2)
    return bottom_y + 24


def _render_title_slide(draw: ImageDraw.ImageDraw, scene: SceneScript, progress: float) -> None:
    vd = scene.visual_data or {}
    title = str(vd.get("title") or scene.title)
    subtitle = str(vd.get("subtitle") or "")
    accent_text = str(vd.get("accent_text") or "LUMIERE STUDIO")

    draw.rectangle([0, 0, WIDTH, 6], fill=COLOR_ACCENT)
    draw.rounded_rectangle([BOARD_LEFT, 82, BOARD_RIGHT, 560], radius=24, fill=COLOR_CARD, outline=COLOR_CARD_BORDER, width=2)

    accent_font = load_font(18, bold=True)
    title_font = load_font(44, bold=True)
    sub_font = load_font(22, bold=False)

    draw.text((BOARD_LEFT + 40, 136), accent_text.upper(), font=accent_font, fill=COLOR_HIGHLIGHT)
    next_y = _draw_wrapped_text(draw, title, (BOARD_LEFT + 40, 182), title_font, COLOR_TEXT, max_chars=24, line_spacing=12, max_lines=3)
    if subtitle and progress >= 0.14:
        _draw_wrapped_text(draw, subtitle, (BOARD_LEFT + 40, next_y + 20), sub_font, COLOR_MUTED, max_chars=38, line_spacing=10, max_lines=3)


def _render_bullets_slide(draw: ImageDraw.ImageDraw, scene: SceneScript, progress: float) -> None:
    vd = scene.visual_data or {}
    heading = str(vd.get("heading") or scene.title)
    bullets = [str(b) for b in (vd.get("bullets") or []) if str(b).strip()]
    if not bullets:
        bullets = [scene.narration[:180]]

    items = bullets[:4]
    visible_count = max(1, min(len(items), int(math.floor(progress * len(items) * 1.15)) + 1))

    y = _draw_header(draw, heading, "Key Concepts")
    bullet_font = load_font(21, bold=False)
    num_font = load_font(18, bold=True)

    for idx, item in enumerate(items[:visible_count], start=1):
        is_current = idx == visible_count and progress < 0.92
        card_top = y
        outline_col = COLOR_ACCENT if is_current else COLOR_CARD_BORDER
        fill_col = "#17233C" if is_current else COLOR_CARD
        draw.rounded_rectangle([BOARD_LEFT, card_top, BOARD_RIGHT, card_top + 74], radius=12, fill=fill_col, outline=outline_col, width=2)
        draw.ellipse([BOARD_LEFT + 18, card_top + 19, BOARD_LEFT + 54, card_top + 55], fill=COLOR_ACCENT if is_current else "#334155")
        draw.text((BOARD_LEFT + 30, card_top + 24), str(idx), font=num_font, fill=COLOR_BG if is_current else COLOR_TEXT)
        _draw_wrapped_text(draw, item, (BOARD_LEFT + 72, card_top + 20), bullet_font, COLOR_TEXT, max_chars=45, line_spacing=6, max_lines=2)
        y += 88
        if y > 515:
            break


def _render_equation_slide(draw: ImageDraw.ImageDraw, scene: SceneScript, progress: float) -> None:
    vd = scene.visual_data or {}
    y = _draw_header(draw, scene.title, "Formula & Intuition")

    eq_text = _latex_to_unicode(str(vd.get("equation") or scene.title))
    eq_font = load_font(38, bold=True)
    var_font = load_font(20, bold=False)

    draw.rounded_rectangle([BOARD_LEFT, y + 8, BOARD_RIGHT, y + 128], radius=16, fill=COLOR_CARD, outline=COLOR_ACCENT, width=3)
    _draw_wrapped_text(draw, eq_text, (BOARD_LEFT + 28, y + 40), eq_font, COLOR_HIGHLIGHT, max_chars=28, max_lines=2)
    y += 150

    variables = vd.get("variables") or {}
    if isinstance(variables, dict):
        items = list(variables.items())[:4]
        visible_vars = max(0, min(len(items), int(math.floor(max(0.0, progress - 0.12) * len(items) * 1.35)) + 1))
        for sym, desc in items[:visible_vars]:
            if y > 520:
                break
            line = f"{_latex_to_unicode(str(sym))}  →  {desc}"
            y = _draw_wrapped_text(draw, line, (BOARD_LEFT + 4, y), var_font, COLOR_TEXT, max_chars=50, line_spacing=6, max_lines=1)

    explanation = vd.get("explanation")
    if explanation and progress >= 0.55 and y < 520:
        _draw_wrapped_text(draw, str(explanation), (BOARD_LEFT + 4, y + 10), var_font, COLOR_MUTED, max_chars=50, line_spacing=6, max_lines=2)


def _render_graph_slide(draw: ImageDraw.ImageDraw, scene: SceneScript, progress: float) -> None:
    vd = scene.visual_data or {}
    title = str(vd.get("title") or scene.title)
    y_top = _draw_header(draw, title, "Quantitative Plot")

    plot_left, plot_top, plot_right, plot_bottom = BOARD_LEFT + 60, y_top + 16, BOARD_RIGHT - 28, 520
    draw.rounded_rectangle([BOARD_LEFT, plot_top - 14, BOARD_RIGHT, plot_bottom + 42], radius=16, fill=COLOR_CARD, outline=COLOR_CARD_BORDER, width=2)

    draw.line([(plot_left, plot_bottom), (plot_right, plot_bottom)], fill=COLOR_MUTED, width=3)
    draw.line([(plot_left, plot_top), (plot_left, plot_bottom)], fill=COLOR_MUTED, width=3)

    x_min = float(vd.get("x_min", 0.0))
    x_max = float(vd.get("x_max", 10.0))
    if x_max <= x_min:
        x_max = x_min + 10.0
    expr = str(vd.get("function_expr") or "x")

    safe_ns = {"__builtins__": {}, "sin": math.sin, "cos": math.cos, "exp": math.exp, "sqrt": math.sqrt, "abs": abs, "log": math.log}
    xs = [x_min + (x_max - x_min) * i / 80.0 for i in range(81)]
    pts_val: List[Tuple[float, float]] = []
    for x in xs:
        try:
            val = float(eval(expr, safe_ns, {"x": x}))
            if math.isfinite(val):
                pts_val.append((x, val))
        except Exception:
            continue

    if len(pts_val) < 2:
        pts_val = [(x, x) for x in xs]

    y_vals = [p[1] for p in pts_val]
    y_min, y_max = min(y_vals), max(y_vals)
    if y_max <= y_min:
        y_max = y_min + 1.0

    def to_px(xv: float, yv: float) -> Tuple[int, int]:
        px = int(plot_left + ((xv - x_min) / (x_max - x_min)) * (plot_right - plot_left))
        py = int(plot_bottom - ((yv - y_min) / (y_max - y_min)) * (plot_bottom - plot_top))
        return px, py

    curve_pts = [to_px(xv, yv) for xv, yv in pts_val]
    draw_frac = min(1.0, max(0.08, (progress - 0.05) / 0.65))
    drawn_pts = curve_pts[: max(2, int(round(len(curve_pts) * draw_frac)))]
    draw.line(drawn_pts, fill=COLOR_ACCENT, width=5)
    tip_x, tip_y = drawn_pts[-1]
    draw.ellipse([tip_x - 7, tip_y - 7, tip_x + 7, tip_y + 7], fill=COLOR_HIGHLIGHT)

    label_font = load_font(18, bold=True)
    draw.text((plot_right - 70, plot_bottom + 8), str(vd.get("x_label") or "x"), font=label_font, fill=COLOR_HIGHLIGHT)
    draw.text((plot_left - 28, plot_top - 4), str(vd.get("y_label") or "y"), font=label_font, fill=COLOR_HIGHLIGHT)


def _render_diagram_slide(draw: ImageDraw.ImageDraw, scene: SceneScript, progress: float) -> None:
    vd = scene.visual_data or {}
    title = str(vd.get("title") or scene.title)
    y_top = _draw_header(draw, title, "Concept Flow")

    elements = [str(e) for e in (vd.get("elements") or []) if str(e).strip()]
    if not elements:
        elements = ["Input", "Process", "Output"]

    items = elements[:4]
    count = len(items)
    active_count = max(1, min(count, int(math.floor(progress * count * 1.15)) + 1))

    gap = 22
    total_w = BOARD_RIGHT - BOARD_LEFT
    box_w = int((total_w - gap * (count - 1)) / count)
    box_h = 180
    box_y = y_top + 60
    node_font = load_font(18, bold=True)

    for idx, label in enumerate(items[:active_count]):
        is_current = idx == active_count - 1 and progress < 0.92
        bx = BOARD_LEFT + idx * (box_w + gap)
        draw.rounded_rectangle(
            [bx, box_y, bx + box_w, box_y + box_h],
            radius=14,
            fill="#17233C" if is_current else COLOR_CARD,
            outline=COLOR_HIGHLIGHT if is_current else COLOR_ACCENT,
            width=3,
        )
        _draw_wrapped_text(draw, label, (bx + 12, box_y + 50), node_font, COLOR_TEXT, max_chars=max(8, box_w // 13), max_lines=4)
        if idx < active_count - 1:
            ax1 = bx + box_w + 3
            ax2 = bx + box_w + gap - 3
            ay = box_y + box_h // 2
            draw.line([(ax1, ay), (ax2, ay)], fill=COLOR_HIGHLIGHT, width=4)
            draw.polygon([(ax2, ay), (ax2 - 8, ay - 5), (ax2 - 8, ay + 5)], fill=COLOR_HIGHLIGHT)


def _render_fallback_slide(draw: ImageDraw.ImageDraw, scene: SceneScript, _progress: float = 1.0) -> None:
    y = _draw_header(draw, scene.title, "Overview")
    body_font = load_font(24, bold=False)
    draw.rounded_rectangle([BOARD_LEFT, y + 10, BOARD_RIGHT, 560], radius=16, fill=COLOR_CARD, outline=COLOR_CARD_BORDER, width=2)
    _draw_wrapped_text(draw, scene.narration[:280], (BOARD_LEFT + 28, y + 40), body_font, COLOR_TEXT, max_chars=44, line_spacing=12, max_lines=6)


def _render_board_image(scene: SceneScript, progress: float) -> Image.Image:
    """Renders the background + smartboard at a given quantized progress step."""
    board = Image.new("RGB", (WIDTH, HEIGHT), COLOR_BG)
    draw = ImageDraw.Draw(board)
    _draw_background_grid(draw)

    renderers = {
        "title": _render_title_slide,
        "bullets": _render_bullets_slide,
        "equation": _render_equation_slide,
        "graph": _render_graph_slide,
        "diagram": _render_diagram_slide,
    }
    renderer_fn = renderers.get(scene.visual_type, _render_fallback_slide)
    try:
        renderer_fn(draw, scene, progress)
    except Exception as e:
        logger.warning(f"Styled Pillow layout failed ({e}); using generic slide layout.")
        board = Image.new("RGB", (WIDTH, HEIGHT), COLOR_BG)
        draw = ImageDraw.Draw(board)
        _draw_background_grid(draw)
        _render_fallback_slide(draw, scene, progress)
    return board


def render_scene_with_pillow(
    scene: SceneScript,
    target_duration: float,
    output_mp4: Path,
    ffmpeg_bin: Optional[str],
    avatar_id: str = "aria",
    srt_path: Optional[Path] = None,
    audio_path: Optional[Path] = None,
) -> Tuple[bool, str]:
    """
    Renders a single SceneScript into an H.264 MP4 split-stage video where the
    photorealistic AI teacher teaches alongside a progressively animated smartboard.
    """
    if not ffmpeg_bin:
        return False, "FFmpeg binary unavailable for Pillow fallback renderer."

    output_mp4 = Path(output_mp4)
    output_mp4.parent.mkdir(parents=True, exist_ok=True)

    duration = max(2.0, float(target_duration))
    envelope = extract_audio_envelope(
        audio_path=audio_path,
        duration=duration,
        fps=RENDER_FPS,
        ffmpeg_bin=ffmpeg_bin,
        srt_path=srt_path,
    )
    animator = AvatarAnimator(avatar_id=avatar_id)

    fade_out_start = max(0.5, duration - 0.4)
    vf = f"fade=t=in:st=0:d=0.4,fade=t=out:st={fade_out_start:.2f}:d=0.35,format=yuv420p"

    cmd = [
        ffmpeg_bin, "-y",
        "-f", "rawvideo",
        "-pix_fmt", "rgb24",
        "-s", f"{WIDTH}x{HEIGHT}",
        "-r", str(RENDER_FPS),
        "-i", "pipe:0",
        "-t", f"{duration:.2f}",
        "-vf", vf,
        "-r", "24",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        str(output_mp4),
    ]

    try:
        proc = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )
        assert proc.stdin is not None

        # Cache quantized smartboard renders (20 steps max across scene) for fast encoding
        last_step = -1
        cached_board: Optional[Image.Image] = None
        total_frames = max(1, len(envelope))

        for idx, amp in enumerate(envelope):
            t_sec = idx / RENDER_FPS
            progress = idx / max(1, total_frames - 1)
            step = int(progress * 18)
            if step != last_step or cached_board is None:
                cached_board = _render_board_image(scene, progress)
                last_step = step

            frame = cached_board.copy()
            teacher_stage = animator.build_teacher_stage(amp=amp, t_sec=t_sec)
            frame.paste(teacher_stage, TEACHER_POS, teacher_stage)
            proc.stdin.write(frame.tobytes())

        proc.stdin.close()
        stderr_out = proc.stderr.read().decode("utf-8", errors="ignore") if proc.stderr else ""
        rc = proc.wait(timeout=120)
        if rc != 0:
            return False, f"FFmpeg animated teacher encoding failed: {stderr_out[-300:]}"
        return True, "Used fallback: Progressive smartboard + photorealistic teacher"
    except Exception as e:
        return False, f"Animated teacher renderer error: {e}"
