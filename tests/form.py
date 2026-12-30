"""角色設定亂按：總數永遠等於人數，而且永遠是能玩的配置。"""
import asyncio,random
from playwright.async_api import async_playwright
random.seed(2)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for f,k in(('solo.html','wwsolo1'),('','wwnet1')):
      g=await b.new_page(viewport={'width':390,'height':760},reduced_motion='reduce');er=[];g.on('pageerror',lambda e:er.append(str(e)));await g.goto('http://127.0.0.1:8123/'+f);await g.click('[data-a=new]');await g.wait_for_timeout(300)
      out=await g.evaluate("""async k=>{const e=await import('./engine.js');let bad=0,n=0,seen=new Set();for(let i=0;i<4000;i++){const a=[...document.querySelectorAll('[data-a=role]:not([disabled]),[data-a=n]:not([disabled])')].filter(x=>x.dataset.a==='role'||Math.random()<.05);a[Math.floor(Math.random()*a.length)].click();const c=JSON.parse(localStorage.getItem(k)).set;n++;if(e.badCfg(c))bad++;seen.add(JSON.stringify(c.roles))}return[n,bad,seen.size]}""",k)
      while await g.locator('[data-a=n][data-d="-1"]:not([disabled])').count():await g.click('[data-a=n][data-d="-1"]')
      for _ in range(2):await g.click('[data-a=n][data-d="1"]')
      await g.evaluate("scr.scrollTop=document.querySelector('.labr').offsetTop-70");await g.wait_for_timeout(200);await g.screenshot(path=f'/tmp/form{1 if f else 0}.png');print(f or 'index','按了、錯的、不同配置',out,er)
asyncio.run(main())
