"""Tests for Pillow + FFmpeg fallback renderer and OSError handling in VideoAssembler."""

from pathlib import Path
from unittest.mock import patch

from src.assemble import VideoAssembler
from src.schemas import SceneScript


def test_render_scene_falls_back_on_winerror(tmp_path: Path):
    assembler = VideoAssembler()
    scene = SceneScript(
        scene_id=1,
        title="Convex Optimization",
        narration="Convex optimization minimizes convex functions over convex sets efficiently.",
        visual_type="bullets",
        visual_data={
            "heading": "Core Properties",
            "bullets": [
                "Local minimum is always a global minimum",
                "Lagrange multipliers handle constraints",
            ],
        },
    )

    with patch.object(
        VideoAssembler,
        "_execute_manim",
        return_value=(False, "Manim execution blocked or failed: [WinError 4551] An Application Control policy has blocked this file"),
    ):
        out_mp4, ok, msg = assembler.render_scene(
            scene=scene,
            target_duration=3.0,
            output_dir=tmp_path,
            scene_index=1,
        )

    assert ok is True, msg
    assert out_mp4.exists()
    assert out_mp4.stat().st_size > 0
    assert "fallback" in msg.lower()


def test_pillow_renderer_supports_all_visual_types(tmp_path: Path):
    from src.pillow_renderer import render_scene_with_pillow

    assembler = VideoAssembler()
    ffmpeg_bin = assembler.get_ffmpeg_binary()
    assert ffmpeg_bin

    samples = [
        ("title", {"title": "Intro", "subtitle": "Sub", "accent_text": "Unit 1"}),
        ("bullets", {"heading": "Points", "bullets": ["Point A", "Point B"]}),
        ("equation", {"equation": r"F = m \cdot a", "variables": {"F": "Force"}, "explanation": "Second law"}),
        ("graph", {"title": "Curve", "function_expr": "x**2", "x_min": 0, "x_max": 5}),
        ("diagram", {"title": "Flow", "diagram_type": "flow", "elements": ["Input", "Model", "Output"]}),
    ]

    for idx, (vtype, vdata) in enumerate(samples, start=1):
        scene = SceneScript(
            scene_id=idx,
            title=f"Scene {idx}",
            narration="Sample narration text for testing scene rendering.",
            visual_type=vtype,
            visual_data=vdata,
        )
        out_mp4 = tmp_path / f"scene_{idx}.mp4"
        ok, msg = render_scene_with_pillow(scene, 2.0, out_mp4, ffmpeg_bin)
        assert ok is True, f"{vtype} failed: {msg}"
        assert out_mp4.exists() and out_mp4.stat().st_size > 0


def test_avatar_thumbnail_and_srt_sync_render(tmp_path: Path):
    from src.avatars import generate_video_thumbnail
    from src.pillow_renderer import render_scene_with_pillow

    thumb = generate_video_thumbnail(
        topic="Quantum Computing Basics",
        output_png=tmp_path / "thumb.png",
        avatar_id="atlas",
        scenes_count=5,
        language="en",
    )
    assert thumb.exists() and thumb.stat().st_size > 0

    srt = tmp_path / "scene.srt"
    srt.write_text("1\n00:00:00,200 --> 00:00:01,800\nWelcome to quantum bits.\n", encoding="utf-8")

    assembler = VideoAssembler()
    scene = SceneScript(
        scene_id=1,
        title="Qubits",
        narration="Welcome to quantum bits.",
        visual_type="title",
        visual_data={"title": "Qubits", "subtitle": "Superposition"},
    )
    out_mp4 = tmp_path / "avatar_scene.mp4"
    ok, msg = render_scene_with_pillow(
        scene=scene,
        target_duration=2.5,
        output_mp4=out_mp4,
        ffmpeg_bin=assembler.get_ffmpeg_binary(),
        avatar_id="nova",
        srt_path=srt,
    )
    assert ok is True, msg
    assert out_mp4.exists() and out_mp4.stat().st_size > 0
