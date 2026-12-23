"""Exercise real keyboard, mouse and emulated touch inputs in disposable contexts."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import hashlib
import os

path = Path("docs/index.html").resolve()
url = os.getenv("RIDEPILOT_URL", path.as_uri())
expected = hashlib.sha256(path.read_bytes()).hexdigest()


def check(browser, mobile):
    size = {"width": 390, "height": 844} if mobile else {"width": 1280, "height": 760}
    ctx = browser.new_context(viewport=size, has_touch=mobile, is_mobile=mobile)
    page = ctx.new_page()
    page.set_default_timeout(45000)
    failures = []
    page.on("pageerror", lambda e: failures.append(str(e)))
    page.on("console", lambda m: failures.append(m.text[:300])
            if m.type == "error" and "favicon" not in m.location.get("url", "") else None)
    res = page.goto(url, timeout=90000)
    if url.startswith("https://"):
        assert res.ok and hashlib.sha256(res.body()).hexdigest() == expected
    wait = page.wait_for_function

    def tap(id):
        print("control",id,flush=True)
        button = page.locator("#" + id)
        if mobile:
            button.tap()
        else:
            button.click()

    wait("active && first && study.visible && state.s===3028 && renderer.info.render.triangles>0")
    assert page.evaluate("Math.abs(L-5772.37)<0.02 && A===0 && B===L")
    print(size, page.title(), page.locator("#stamp").inner_text(), flush=True)
    if mobile:
        tap("rolling")
    else:
        page.keyboard.press("c")
    wait("speed>1 && state.s>3028.1")
    tap("before")
    wait("legacy.visible && !study.visible")
    tap("after")
    wait("study.visible && !legacy.visible")
    tap("shower")
    wait("state.rain && wet>0.04")
    tap("hold")
    tap("save")
    tap("back")
    tap("again")
    tap("clean")
    tap("mini")
    assert page.locator("#longmap").is_visible()
    tap("nav")
    tap("full")
    wait("slot===fullSlot && state.s===0 && study.visible && first")
    if mobile:
        # Hold a finger down on the throttle, then lift it.
        pos = page.locator("#gas").bounding_box()
        touch = ctx.new_cdp_session(page)
        point = {"x": pos["x"]+pos["width"]/2, "y": pos["y"]+pos["height"]/2}
        touch.send("Input.dispatchTouchEvent", {"type":"touchStart","touchPoints":[point]})
        wait("keys.w && speed>0.8")
        touch.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]})
        wait("!keys.w")
    else:
        page.keyboard.down("w")
        wait("speed>0.8")
        page.keyboard.up("w")
    tap("cruise")
    wait("speed>1.5")
    tap("stop")
    wait("autoStop && autoStop[1]==='便利商店'")
    tap("pause")
    tap("save")
    saved = page.evaluate("load(fullSlot).s")
    assert 0 < saved < 266
    assert page.evaluate("load(studySlot).s>3028 && fullSlot==='ridepilot.tw4.01'")
    print("Full save verified. Reloading",flush=True)
    page.reload(timeout=90000)
    tap("full")
    tap("continueFull")
    wait("slot===fullSlot")
    assert page.evaluate("state.s") == saved
    assert not failures, failures
    print("PASS", "touch" if mobile else "desktop", "saved", saved, "errors", failures, flush=True)
    ctx.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ["CHROME"],
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    for touch in [True, False]:
        check(browser, touch)
    browser.close()
