"""慢慢按也要按得到：手指按著 0.35 秒時，就算剛好有新消息也不能重畫。先執行 node tests/fake.mjs。"""
import asyncio,sys
from playwright.async_api import async_playwright
U='http://127.0.0.1:8123/'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ph=[]
    for i in range(7):
      c=await b.new_context(viewport={'width':390,'height':760},reduced_motion='reduce'); g=await c.new_page(); g.on('pageerror',lambda e:print('錯誤',e)); await g.goto(U); ph.append(g)
    G=ph[0]; await G.click('[data-a=new]'); await G.fill('#nameI','上帝')
    for _ in range(3): await G.click('[data-a=n][data-d="-1"]')
    await G.click('[data-a=create]'); await G.wait_for_selector('.tb'); code=await G.evaluate("document.querySelector('.tb').innerText.match(/\\d{4}/)[0]")
    for i,g in enumerate(ph[1:]):
      await g.goto(U+'?r='+code); await g.fill('#nameI','玩家'+str(i+1)); await g.click('[data-a=dojoin]'); await g.wait_for_selector('.tb')
    await G.wait_for_timeout(4000); await G.evaluate("window.R=0;new MutationObserver(()=>R++).observe(scr,{childList:true})"); await G.wait_for_timeout(8000); red=await G.evaluate('R')
    ok=0;N=25
    for k in range(N):
      x=await G.locator('[data-a=menu]').bounding_box(); await G.mouse.move(x['x']+x['width']/2,x['y']+x['height']/2); await G.mouse.down(); await G.wait_for_timeout(350); await G.mouse.up(); await G.wait_for_timeout(250)
      if await G.locator('[data-a=guideS]').count(): ok+=1; await G.click('[data-a=shut]')
      await G.wait_for_timeout(120)
    print('閒置 8 秒重畫',red,'次；慢慢按',N,'下，成功',ok); await b.close(); return ok==N and red==0
sys.exit(0 if asyncio.run(main()) else 1)
