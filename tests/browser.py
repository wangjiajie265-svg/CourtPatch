from pathlib import Path
import argparse
import json
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("path", type=Path, nargs="?", default=Path("dist/CourtPatch.html"))
parser.add_argument("--channel")
parser.add_argument("--screens", type=Path)
args = parser.parse_args()
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=args.channel)
    page = browser.new_page(offline=True, viewport={"width": 1400, "height": 950})
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: errors.append(req.url) if req.url.startswith("http") else None)
    page.goto(args.path.resolve().as_uri())
    loc = page.locator
    for width in (1400, 1024, 820, 320, 390):
        page.set_viewport_size({"width":width, "height":844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        if args.screens and width in (1400,390):
            args.screens.mkdir(exist_ok=True, parents=True)
            img = "preview.png" if width == 1400 else "mobile.png"
            page.screenshot(path=args.screens / img, full_page=True)
    assert loc("#choices button").count() == 4
    assert loc("#stage .in").count() == 1
    loc("[data-choice='3']").click()
    assert "已达到最少" in loc("#trade").inner_text()
    loc("[data-t='1']").click()
    assert loc(".court").count() == 3
    loc("[data-t='6']").click()
    loc("#original").check()
    assert loc(".court").count() == 3
    loc("#original").uncheck()
    assert loc(".court").count() == 2
    loc("#share").click()
    loc("#diff").click()
    assert "离场" in loc("#message").input_value()
    assert loc("#message").input_value().count("→") == 3
    loc("#remaining").click()
    with page.expect_download() as d:
        loc("#textFile").click()
    assert "第 9 轮" in d.value.path().read_text(encoding="utf8")
    loc("#shareDialog [data-close]").click()
    loc("[data-person='0']").click()
    assert loc("#message").input_value().count("离场") == 6
    loc("#shareDialog [data-close]").click()
    with page.expect_download() as d:
        loc("#download").click()
    payload = d.value.path().read_bytes()
    assert json.loads(payload)["choice"] == 3
    loc("#undo").click()
    assert loc(".court").count() == 3
    loc("#file").set_input_files({"name":"save.json","mimeType":"application/json","buffer":payload})
    loc("[data-choice='3'].on").wait_for()
    loc("[data-absent='0']").click()
    assert loc("#people").inner_text() == "15 / 15"
    loc("[data-closed='2']").click()
    assert loc("#courtCount").inner_text() == "3 / 3"
    page.set_viewport_size({"width":1400, "height":900})
    loc("#setup").click()
    loc("#names").fill("A,B,C,D,E")
    loc("#manual").check()
    loc("#rows").fill("A,B,C,A")
    loc("#form .dark").click()
    assert "重复" in loc("#invalid").inner_text()
    loc("#rows").fill("A,B,C,D\nB,C,D,E")
    loc("#form .dark").click()
    assert loc("#matrix tbody tr").count() == 5
    loc("#from").select_option("1")
    loc("[data-absent='4']").click()
    assert "E → A" in loc(".court").inner_text()
    loc("#setup").click()
    loc("#names").fill("A,B,C,D,E,<img src=x>")
    loc("#form .dark").click()
    assert loc("img").count() == 0
    assert loc("#roster button").count() == 6
    assert not errors, errors
    browser.close()
    print("PASS offline desktop, mobile, interactions and exports")
