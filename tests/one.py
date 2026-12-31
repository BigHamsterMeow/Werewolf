"""一支手機切換真人：沒有 AI、部分 AI，真人上帝和 AI 上帝都玩到結束。"""
import asyncio,random,os,sys
from playwright.async_api import async_playwright
random.seed(int(os.environ.get('SEED','3')));src=open(os.path.join(os.path.dirname(__file__),'solo.py')).read();exec(src[src.index('MOCK='):src.index('async def main')]);OUT='/tmp/one';os.makedirs(OUT,exist_ok=True)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']);er=[];shots=set()
    COMB=[(random.randrange(2),random.choice([0,0,1,2,3,99])) for _ in range(int(os.environ.get('R','0')))]
    for gi,(god,ai) in enumerate(COMB or [(1,0),(0,0),(0,3),(1,3),(1,99)][:int(os.environ.get('N','5'))]):
      g=await b.new_page(viewport={'width':390,'height':760},reduced_motion='reduce');g.set_default_timeout(6000);g.on('pageerror',lambda e:er.append(str(e)));g.on('console',lambda m:er.append(m.text) if m.type=='error' and 'ERR_' not in m.text else None);await g.add_init_script(MOCK);await g.goto('http://127.0.0.1:8123/solo.html')
      async def shot(n):
        if n not in shots:shots.add(n);await g.wait_for_timeout(200);await g.screenshot(path=f'{OUT}/{n}.png')
      async def C(s,t=600):
        try:await g.click(s,timeout=t);return True
        except Exception:return False
      await g.click('[data-a=new]');await g.fill('#nameI','小明');await g.click(f'[data-a=aig][data-v="{0 if god else 1}"]')
      while ai<99 and int((await g.locator('.stp b').nth(1).inner_text()).split()[0])>ai:await g.click('[data-a=ain][data-d="-1"]')
      if COMB:
        for _ in range(random.choice([0,0,1,2,4,7,12])):await C('[data-a=n][data-d="1"]')
        await C('summary')
        for _ in range(16):
          l=g.locator('[data-a=role]:not([disabled]),[data-a=opt]:not([disabled])');await l.nth(random.randrange(await l.count())).click()
        cfg=await g.evaluate("JSON.parse(localStorage.wwsolo1).set")
      if os.environ.get('SHER'):
        if not COMB:await C('summary')
        await C('[data-a=opt][data-k=sher][data-v="1"]')
      await shot(f'form{gi}');await g.click('[data-a=create]');await g.wait_for_timeout(700)
      if await g.locator('[data-a=start]').count():await shot(f'lobby{gi}');await g.click('[data-a=start]')
      for step in range(1500):
        await g.wait_for_timeout(60);ov=await g.evaluate('scr.scrollWidth-scr.clientWidth');er+=['太寬'] if ov>1 else [];h=await g.evaluate("document.querySelector('.bar h1')?.textContent||''")
        if '結束' in h:break
        isg=await g.locator('.pg.gm').count()
        if isg:await shot(f'god{gi}_'+h[-2:])
        k=h
        if k=='競選警長':
          await shot(f'run{gi}{isg}')
          if isg:
            n=await g.locator('.tb .st:not([disabled])').count()
            for i in random.sample(range(n),min(n,3)):await g.locator('.tb .st:not([disabled])').nth(i).click();await g.wait_for_timeout(50)
            await shot(f'run{gi}b');await C('#scr [data-a=next]')
          elif not await C(random.choice(['[data-a=runy]','[data-a=runn]']),150):await C('.nxp',200) or await C('.sw .chip>>nth=0',200)
          continue
        if k=='移交警徽':
          await shot(f'badge{gi}{isg}')
          if await g.locator('.tb .st:not([disabled])').count():await g.locator('.tb .st:not([disabled])').first.click();await C('[data-a=bdg]')
          elif not await C('#scr [data-a=next]',150):await C('.nxp',200) or await C('.sw .chip>>nth=0',200)
          await shot(f'badge{gi}{isg}b');continue
        if k=='決定發言順序':
          await shot(f'order{gi}{isg}')
          if not await C(f'[data-a=dir]>>nth={random.randrange(2)}',150):await C('.nxp',200) or await C('.sw .chip>>nth=0',200)
          continue
        if await g.locator('[data-a=quitQ]').count() and random.random()<.2:await shot(f'quit{gi}');await C('[data-a=quitQ]');await C('[data-a=boom]');continue
        if '選警長' in h or '警長' in h:await shot(f'el_{h}{gi}{isg}')
        if await g.locator('#seen').count():
          r=await g.locator('#hold').bounding_box();await g.mouse.move(r['x']+150,r['y']+r['height']-20);await g.mouse.down();await g.wait_for_timeout(400);await g.mouse.up();await C('[data-a=ready]')
        elif await g.locator('#mine').count():await g.fill('#mine','我是好人。');await C('[data-a=send]')
        elif await g.locator('[data-a=done]').count():await shot(f'talk{gi}');await C('[data-a=done]')
        elif not isg and await g.locator('button:has-text("看過了")').count():await C('button:has-text("看過了")')
        elif not isg and await g.locator('[data-v=none]').count():await C('[data-v=none]');await C('[data-a=nok]:not([disabled])')
        elif not isg and await g.locator('.st:not([disabled])').count():
          s=g.locator('.st:not([disabled])')
          if '夜' in h:await shot(f'night{gi}')
          if '夜' in h and await g.locator('[data-a=nok]:not([disabled])').count():await C('[data-a=nok]:not([disabled])');continue
          try:await s.nth(random.randrange(await s.count()) if '夜' in h else 0).click(timeout=400)
          except Exception:pass
          await C('[data-a=nok]:not([disabled]),[data-a=vote]:not([disabled]),[data-a=shoot]:not([disabled])')
        elif await g.locator('[data-a=noshoot]').count():await C('[data-a=noshoot]')
        elif await g.locator('.nxp').count():await C('.nxp')
        elif await g.locator('[data-a=gopen]').count():
          await g.locator('.cd .chip').nth(random.randrange(3)).click()
          for i in range(await g.locator('.tb .st:not([disabled])').count()):
            if random.random()<.8:
              e=g.locator('.tb .st:not([disabled])').nth(i);await e.evaluate('e=>e.scrollIntoView({block:"center"})');await e.click()
          await shot(f'gvote{gi}');await C('[data-a=gopen]')
        elif await g.locator('#scr [data-a=next]').count():await C('#scr [data-a=next]')
        elif god and await g.locator('.sw .chip').count():await C('.sw .chip>>nth=0')
      else:er.append(f'卡住 {gi} {h}');await g.screenshot(path=f'{OUT}/stuck{gi}.png')
      await shot(f'end{gi}');print(*( [cfg['n'],'人'] if COMB else []),'真人上帝' if god else 'AI 上帝','AI',ai,h,step,'呼叫',await g.evaluate('__p.length'),flush=True)
      if gi==0 and not COMB:
        await g.click('[data-a=god]');await g.click('[data-a=ask]>>nth=1');await C('.nxp');await g.click('[data-a=gyes]');await g.wait_for_timeout(200);print('換上帝',(await g.inner_text('.gc')).replace('\n',' '));await C('.sw .chip>>nth=0');print('按',await C('[data-a=lobby]',2500));await g.wait_for_timeout(1500);await g.screenshot(path=OUT+'/lb.png');print(await g.inner_text('.bar h1'))
    print('錯誤',er)
asyncio.run(main())
