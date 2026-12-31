"""Optional local visual/runtime smoke test; requires Chrome and websocket-client."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import urllib.request

import websocket

BASE = Path(__file__).resolve().parents[1]
CHROME = os.environ.get("CHROME_PATH", r"C:\Program Files\Google\Chrome\Application\chrome.exe")


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    with tempfile.TemporaryDirectory(prefix="gym-tracker-chrome-") as profile:
        p = subprocess.Popen(
            [CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--no-sandbox",
             "--remote-debugging-port=0", "--remote-allow-origins=*",
             "--user-data-dir=" + profile, "about:blank"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        ws = None
        try:
            portfile = Path(profile) / "DevToolsActivePort"
            for _ in range(100):
                if portfile.exists():
                    break
                time.sleep(.1)
            port = portfile.read_text().splitlines()[0]
            tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list"))
            ws = websocket.create_connection(next(t["webSocketDebuggerUrl"] for t in tabs if t["type"] == "page"), timeout=10)
            n, errors = 0, []

            def cmd(method, params=None):
                nonlocal n
                n += 1
                ws.send(json.dumps({"id": n, "method": method, "params": params or {}}))
                while True:
                    msg = json.loads(ws.recv())
                    if msg.get("method") == "Runtime.exceptionThrown":
                        errors.append(msg["params"])
                    if msg.get("id") == n:
                        if "error" in msg:
                            raise RuntimeError(msg["error"])
                        return msg.get("result", {})

            def js(expr):
                r = cmd("Runtime.evaluate", {"expression": expr, "returnByValue": True})
                if r.get("exceptionDetails"):
                    raise RuntimeError(r["exceptionDetails"])
                return r["result"].get("value")

            cmd("Runtime.enable")
            cmd("Page.enable")
            cmd("Emulation.setDeviceMetricsOverride", {"width":1280, "height":900, "deviceScaleFactor":1, "mobile":False})
            cmd("Page.navigate", {"url": (BASE / "index.html").as_uri()})
            time.sleep(1.5)
            print("Desktop", js("JSON.stringify({title:document.title,text:document.body.innerText.slice(0,1800),viewport:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]})"))
            print("Buttons", js("JSON.stringify([...document.querySelectorAll('button')].map(b=>({text:b.innerText,id:b.id,aria:b.getAttribute('aria-label')})).slice(0,50))"))
            assert js("document.body.innerText.length") > 200, "App did not render"
            assert js(r"state.goals.some(g=>/swim/i.test(g.name)&&/5,?000|5\s*km/i.test(g.target))"), "5 km swim goal missing"
            assert js("state.goals.some(g=>/muscle.up/i.test(g.name))"), "Muscle-up goal missing"
            assert js("state.goals.some(g=>/toes.to.bar/i.test(g.name))"), "Toes-to-bar goal missing"
            # Record actual work using the UI and verify that edits persist.
            def click(selector):
                js(f"document.querySelector({json.dumps(selector)}).click()")

            def fill(selector, value):
                js(f"(()=>{{const e=document.querySelector({json.dumps(selector)});e.value={json.dumps(value)};e.dispatchEvent(new Event('input',{{bubbles:true}}));}})()")

            # Exercise real DOM drag/drop handlers, then the accessible move dialog.
            js("""(() => {
                const c=document.querySelector('.session-card[data-s="swim-a"]');
                const d=document.querySelector('.day[data-day="5"]');
                const transfer=new DataTransfer();
                c.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:transfer}));
                d.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:transfer}));
                d.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));
            })()""")
            assert js("actualPlan()[5].some(s=>s.id==='swim-a')"), "Drag did not move swim to Saturday"
            assert js("state.template[1].some(s=>s.id==='swim-a')"), "Drag unexpectedly changed the recurring template"
            click('.session-card[data-s="swim-a"] [data-act="open-move"]')
            js("""(() => {
                const e=document.querySelector('#move-day');
                e.value='1';e.dispatchEvent(new Event('change',{bubbles:true}));
                document.querySelector('#move-position').value='';
                document.querySelector('#move-form button[type=submit]').click();
            })()""")
            assert js("actualPlan()[1].some(s=>s.id==='swim-a')"), "Move dialog failed to return swim to Tuesday"
            assert js("actualPlan()[1].at(-1).id==='swim-a'"), "Move dialog did not place session at end of day"
            print("PASS: calendar drag/drop and accessible move dialog; template unchanged")

            assert js("actualPlan()[0][0].exercises.some(x=>x.name==='Bulgarian split squat')")
            assert js("actualPlan()[2][0].exercises.some(x=>x.id==='hack-squat')")
            assert js("actualPlan()[4][0].exercises.some(x=>x.name==='Hip thrust')")
            click('[data-act="select"][data-s="gym-upper"]')
            click('[data-act="add-row"][data-x="leg-press"]')
            fill('[data-field="log"][data-x="leg-press"][data-k="reps"]', "8")
            fill('[data-field="log"][data-x="leg-press"][data-k="weight"]', "100")
            click('[data-act="complete"]')
            assert js("metrics().done") == 1
            assert js("metrics().sets") == 1
            assert not js("moveSession(2,'gym-upper',1)"), "Completed session should not move"
            assert js("actualPlan()[2].some(s=>s.id==='gym-upper')"), "Completed session moved"
            click('[data-act="select"][data-s="swim-a"]')
            click('[data-act="add-row"][data-x="swim-main-a"]')
            fill('[data-field="log"][data-x="swim-main-a"][data-k="distance"]', "1000")
            fill('[data-field="log"][data-x="swim-main-a"][data-k="minutes"]', "40")
            assert js("metrics().meters") == 1000
            assert js("swimMeter(state.goals.find(g=>g.id==='swim-goal')).includes('1,000 / 5,000 m')")
            click('[data-act="tab"][data-tab="review"]')
            assert js("reviewText().includes('1000')") 
            old_week = js("week")
            click('[data-act="create-next"]')
            assert js("metrics().sets") == 0
            assert js(f"metrics({json.dumps(old_week)}).sets") == 1
            assert js("validState(JSON.parse(localStorage.getItem(KEY)))")
            cmd("Page.reload")
            time.sleep(.8)
            assert js(f"metrics({json.dumps(old_week)}).meters") == 1000
            assert js(f"metrics({json.dumps(old_week)}).done") == 1
            print("PASS: strength/swimming logs, completion, next-week copy, backup validation, reload persistence")
            # Simulate a backup saved by the previous version, with one custom goal.
            js("""(() => {
                const prior=JSON.parse(localStorage.getItem(KEY));
                delete prior.settings.goalRevision;
                prior.goals=prior.goals.filter(g=>!['muscle-up-goal','toes-to-bar-goal'].includes(g.id));
                prior.goals.find(g=>g.id==='swim-goal').target='Improve swimming endurance and efficiency.';
                prior.goals.find(g=>g.id==='handstand-goal').target='Custom 10-second goal';
                localStorage.setItem(KEY,JSON.stringify(prior));
            })()""")
            cmd("Page.reload")
            time.sleep(.8)
            assert js(r"/5,?000|5\s*km/i.test(state.goals.find(g=>g.id==='swim-goal').target)")
            assert js("state.goals.find(g=>g.id==='handstand-goal').target") == "Custom 10-second goal"
            assert js("state.goals.some(g=>g.id==='muscle-up-goal')")
            assert js("state.goals.some(g=>g.id==='toes-to-bar-goal')")
            assert js(f"metrics({json.dumps(old_week)}).meters") == 1000
            print("PASS: old default goals migrate; custom goal and training history remain intact")
            cmd("Emulation.setDeviceMetricsOverride", {"width":390, "height":844, "deviceScaleFactor":2, "mobile":True})
            time.sleep(.2)
            print("Phone", js("JSON.stringify({viewport:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]})"))
            assert js("document.documentElement.scrollWidth <= innerWidth + 1"), "Mobile page overflows horizontally"
            for tab in ("progress", "plan", "review", "settings", "week"):
                click(f'[data-act="tab"][data-tab="{tab}"]')
                assert js("document.documentElement.scrollWidth <= innerWidth + 1"), f"{tab} overflows on mobile"
            click('.session-card[data-s="swim-b"] [data-act="open-move"]')
            js("""(() => {
                const e=document.querySelector('#move-day');
                e.value='4';e.dispatchEvent(new Event('change',{bubbles:true}));
                document.querySelector('#move-form button[type=submit]').click();
            })()""")
            assert js("actualPlan()[4].some(s=>s.id==='swim-b')"), "Mobile move dialog failed"
            assert not errors, f"Runtime errors: {errors}"
            print("PASS: desktop/mobile render, no uncaught JS errors")
        finally:
            if ws:
                ws.close()
            p.terminate()
            p.wait(timeout=10)


if __name__ == "__main__":
    main()
