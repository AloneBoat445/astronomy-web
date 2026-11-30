# Capture frames of one illustration mode, then encode with ffmpeg.
# usage (from tools/renders):
#   npx esbuild renders.js --bundle --loader:.glsl=text --outfile=renders.out.js
#   python capture.py blackhole 6 24
#   ffmpeg -framerate 24 -i frames/blackhole/%04d.png -c:v libx264 -crf 26 -pix_fmt yuv420p -movflags +faststart ../../public/media/blackhole.mp4
import sys, os, asyncio, pathlib
from playwright.async_api import async_playwright

async def main():
    mode, secs, fps = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
    out = pathlib.Path("frames") / mode
    out.mkdir(parents=True, exist_ok=True)
    page_url = pathlib.Path("renders.html").resolve().as_uri() + f"?m={mode}"
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 640, "height": 360})
        await pg.goto(page_url)
        await pg.wait_for_function("document.title==='ready'")
        for i in range(int(secs * fps)):
            await pg.evaluate(f"drawAt({i / fps})")
            await pg.locator("#c").screenshot(path=str(out / f"{i:04d}.png"))
        await b.close()

asyncio.run(main())
