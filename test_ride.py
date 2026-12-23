"""Real-time WebKit cruise through the former 3.540 km style transition."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

path = Path("docs/index.html").resolve()
url = os.getenv("RIDEPILOT_URL", path.as_uri())
with sync_playwright() as pw:
    browser = pw.webkit.launch()
    page = browser.new_page(**pw.devices["iPhone 13"])
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    res = page.goto(url, timeout=90000)
    if url.startswith("https://"):
        assert res.ok and res.body() == path.read_bytes()
    page.set_viewport_size(dict(width=390, height=664))
    page.wait_for_function("study.visible && first && cockpit.visible && state.s===3028")
    tap = lambda key: page.locator("#" + key).tap(timeout=10000)
    page.evaluate("""() => {
        window.rideChecks = {samples:0, failures:0, minGap:999}
        function checkFrame(){
            const stats=window.rideChecks
            stats.samples++
            if(!first || !active || legacy.visible || !study.visible || !cockpit.visible ||
               !surfaces.some(({a,mesh,uniforms:u})=>mesh.visible && a<=state.s && a+96>state.s &&
                              u.damage.value && u.canopy.value) ||
               Math.abs(camera.position.y-road(state.s+.18).y-1.39)>.01) stats.failures++
            for(const c of forward)stats.minGap=Math.min(stats.minGap,Math.abs(c.s-state.s))
            if(state.s<3550) requestAnimationFrame(checkFrame)
        }
        requestAnimationFrame(checkFrame)
    }""")
    print(url, page.locator("#stamp").inner_text(), page.locator("#rolling").bounding_box())
    tap("rolling")
    for distance in [3033, 3536, 3550]:
        page.wait_for_function(f"state.s>={distance}",timeout=180000)
        print(page.evaluate("[state.s, speed, active, study.visible, legacy.visible, rideChecks]"))
        if os.getenv("RIDE_SHOTS"):
            page.screenshot(path=Path(os.environ["RIDE_SHOTS"])/f"km{distance}.png", scale="css")
    tap("rolling")
    assert page.evaluate("!cruise && !speed && !rideChecks.failures && rideChecks.minGap>=7 && rideChecks.samples>100")
    for key, check in [("bars","!cockpit.visible"),("bars","cockpit.visible"),
                       ("view","!first && bike.visible"),("view","first && cockpit.visible")]:
        tap("hold")
        tap(key)
        page.wait_for_function(check+" && active")
    page.set_viewport_size(dict(width=844,height=335))
    page.evaluate("""() => {
        document.body.style.setProperty('--left','47px')
        document.body.style.setProperty('--right','47px')
        document.body.style.setProperty('--bot','21px')
        resizeGame()
    }""")
    tap("full")
    page.wait_for_function("state.s===0 && active && first && study.visible")
    tap("hidetoggle")
    tap("rolling")
    page.wait_for_function("state.s>5")
    print("landscape",page.locator("#stamp").inner_text(),page.locator("#rolling").bounding_box())
    tap("rolling")
    assert page.evaluate("state.s>5 && !speed && !cruise && first && active")
    assert not errors, errors
    print("PASS WebKit touch")
    browser.close()
