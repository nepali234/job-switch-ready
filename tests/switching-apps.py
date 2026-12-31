# Plays out leaving the 2027 app and coming back, from every page, at the folded iPhone Duo's size (466x678).
# Serve the repo on port 8123, then: xvfb-run -a -s "-screen 0 1400x1200x24" python3 tests/switching-apps.py webkit   (or: chrome)
# WebKit is what every iPhone browser uses: apt install webkit2gtk-driver xvfb, pip install selenium, WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1.
import sys,time,json,os
ENG=sys.argv[1]; U="http://localhost:8123/2027/"
W,H=466,678
class C:
  def __init__(s):
    from playwright.sync_api import sync_playwright
    s.p=sync_playwright().start(); s.b=s.p.chromium.launch(executable_path="/usr/bin/google-chrome")
    s.c=s.b.new_context(viewport=dict(width=W,height=H),has_touch=True,is_mobile=True,device_scale_factor=2,timezone_id="America/Los_Angeles"); s.g=s.c.new_page(); s.er=[]; s.g.on("pageerror",lambda e:s.er.append(str(e)))
  def go(s,u): s.g.goto(u)
  def reload(s): s.g.reload()
  def js(s,x): return s.g.evaluate("()=>{"+x+"}")
  def size(s,w,h): s.g.set_viewport_size(dict(width=w,height=h))
  def shot(s,f): s.g.screenshot(path=f)
  def end(s): print("errors",s.er); s.b.close(); s.p.stop()
class K:
  def __init__(s):
    from selenium import webdriver
    from selenium.webdriver.webkitgtk.options import Options
    from selenium.webdriver.webkitgtk.service import Service
    o=Options(); o.binary_location='/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser'; o.add_argument('--automation')
    s.d=webdriver.WebKitGTK(options=o,service=Service('/usr/bin/WebKitWebDriver')); s.d.set_window_size(W,H); s.go("about:blank"); a=s.js("return [innerWidth,innerHeight]"); s.off=(W-a[0],H-a[1]); s.size(W,H)
  def go(s,u): s.d.get(u)
  def reload(s): s.d.refresh()
  def js(s,x): return s.d.execute_script(x)
  def size(s,w,h): s.d.set_window_size(w+s.off[0],h+s.off[1])
  def shot(s,f): s.d.save_screenshot(f)
  def end(s): s.d.quit()
b=C() if ENG=="chrome" else K()
Q="""const r=document.querySelector('#rail'),v=document.querySelector('#dayview'),l=document.querySelector('.leaf'),m=document.querySelector('.msg');
return {on:document.querySelector('header .on')?.dataset.nav||'mirror',rail:+(r.scrollLeft/r.clientWidth).toFixed(2),y:Math.round(scrollY),day:Math.round(v?.scrollTop||0),leaf:Math.round(l?.scrollTop||0),by:document.querySelector('.leaf .by')?.firstChild.data||'',size:innerWidth+'x'+innerHeight,mode:!document.querySelector('header .on')?'':document.querySelector('[data-mode][aria-pressed=true]')?.dataset.mode||'',grid:document.querySelector('.mini button.on')?.dataset.jump||'',open:document.querySelectorAll('#page details[open]').length,pop:document.querySelector('#sheet').open?document.querySelector('#sheet h2').textContent:'',typing:!!document.querySelector('.yet')}"""
def hide(): b.js("Object.defineProperty(document,'hidden',{value:true,configurable:true});Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
def show(): b.js("delete document.hidden;delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'));dispatchEvent(new Event('focus'))")
PLACES={"note":("mirror",""),"day":("day",""),"day, year part":("day","document.querySelector('#dayview').scrollTop=500"),"agents":("ai-agents",""),"agents task":("ai-agents","scrollTo(0,document.querySelector('#home').offsetHeight)"),"agents grid":("ai-agents","scrollTo(0,document.querySelector('#home').offsetHeight+900)"),"neetcode":("neetcode",""),"neetcode list":("neetcode","scrollTo(0,document.querySelector('#home').offsetHeight+1500)"),"wisdom 1":("wisdom","document.querySelector('.leaf').scrollTop=400"),"wisdom 2":("wisdom","document.querySelector('.onward').click()"),"next goal":("new",""),"my year":("day","document.querySelector('[data-mode=year]').click();document.querySelector('#dayview').scrollTop=60"),
"grid zoomed":("ai-agents","scrollTo(0,document.querySelector('#home').offsetHeight+500);document.querySelector('[data-jump=\"2\"]').click()"),"box open":("ai-agents","scrollTo(0,document.querySelector('#home').offsetHeight+500);document.querySelector('[data-jump=\"2\"]').click();setTimeout(()=>document.querySelector('[data-b=\"2\"] [data-box]').click(),700)"),
"nc open":("neetcode","document.querySelectorAll('#page details')[3].open=true;scrollTo(0,document.querySelector('#home').offsetHeight+700)")}
def fresh(k):
  b.go(U); b.js("localStorage.clear();Storage.prototype.setItem=()=>{}"); b.go(U+"?r="+str(time.time())); time.sleep(1.3)
  i,x=PLACES[k]; 
  for _ in range(20):
    if b.js("return !!document.querySelector('.msg')"): break
    time.sleep(.3)
  time.sleep(.4); b.js("document.querySelector('.msg').click()"); time.sleep(.3)
  b.js(f"dispatchEvent(new Event('pointerdown'));document.querySelector('[data-nav=\"{i}\"]')?.click()" if i!="mirror" else ""); time.sleep(1.6)
  if x: b.js(x); time.sleep(2.2)
  if k=="wisdom 2": b.js("document.querySelector('.leaf').scrollTop=150"); time.sleep(.6)
def same(a,z):
  return a["on"]==z["on"] and abs(z["rail"]-round(z["rail"]))<.01 and a["by"]==z["by"] and all(abs(a[q]-z[q])<=25 for q in("y","day","leaf")) and all(a[q]==z[q] for q in("mode","grid","open","pop","typing"))
def alive(): hide(); time.sleep(.5); show()
def killed(): hide(); time.sleep(.3); b.reload()
def snaps():
  hide()
  for w,h in((678,466),(932,678),(678,932),(W,H)): b.size(w,h); time.sleep(.12)
  time.sleep(.3); show()
def snapkill():
  hide()
  for w,h in((678,466),(932,678)): b.size(w,h); time.sleep(.25)
  b.js("dispatchEvent(new Event('pagehide'))"); b.size(W,H); b.reload()
def bf(): hide(); b.js("dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))"); show()
TS="const t=new Event('%s',{bubbles:true});t.touches=[{clientX:230,clientY:innerHeight-8}];t.changedTouches=t.touches;document.body.dispatchEvent(t);"
def lostfinger():
  b.js(TS%"touchstart"); snaps()
def dragged():
  b.js(TS%"touchstart"+"const m=new Event('touchmove',{bubbles:true});m.touches=[{clientX:230,clientY:innerHeight-160}];m.changedTouches=m.touches;document.body.dispatchEvent(m);if(document.querySelector('#page').innerHTML)scrollBy(0,150);const r=document.querySelector('#rail');r.style.scrollSnapType='none';r.scrollLeft+=280;r.style.scrollSnapType='';"+(TS%"touchcancel").replace("const t","const u").replace("t.touches=[","u.touches=[").replace("t.changedTouches=t.touches","u.changedTouches=u.touches").replace("Event(t)","Event(u)"))
  time.sleep(4); hide(); time.sleep(.8); show()
S={"swipe up, finger lost":lostfinger,"swipe up drags page":dragged,"stays open":alive,"closed by phone":killed,"resized while away":snaps,"resized then closed":snapkill,"frozen":bf}
pick=[x for x in os.environ.get("ONLY","").split(",") if x]
if pick: S={k:v for k,v in S.items() if k in pick}
only=sys.argv[2:] ; bad=0
for n,f in S.items():
  for k in PLACES:
    if only and k not in only: continue
    fresh(k); a=b.js(Q); f(); time.sleep(3.2); z=b.js(Q); ok=same(a,z); bad+=not ok
    if not ok: print(f"FAIL {n:20} {k:15}",{q:(a[q],z[q]) for q in a if a[q]!=z[q]},flush=True)
  print("--",n,"done",flush=True)
print(ENG,"fails:",bad); b.end()
