"""用真的瀏覽器開多支手機玩：真人上帝一局、換上帝、AI 上帝一局。先執行 node tests/fake.mjs。"""
import asyncio,random,sys,os
from playwright.async_api import async_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8123/'; OUT='/tmp/shots'; os.makedirs(OUT,exist_ok=True); random.seed(4)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']); errs=[]; shots=set()
    async def phone(w=390,h=760):
      c=await b.new_context(viewport={'width':w,'height':h},reduced_motion='reduce'); g=await c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); await g.goto(U); return g
    async def shot(g,n):
      if n in shots:return
      shots.add(n); await g.wait_for_timeout(150); await g.screenshot(path=f'{OUT}/{n}.png'); o=await g.evaluate("[scr.scrollWidth,scr.clientWidth]"); 
      if o[0]>o[1]+1:errs.append(f'{n} 太寬 {o}')
    async def C(g,s,t=3000):
      try:await g.click(s,timeout=t);return True
      except Exception:return False
    ph=[await phone(360 if i==1 else 390,640 if i==1 else 760) for i in range(9)]; G=ph[0]
    await G.click('[data-a=new]'); await G.fill('#nameI','小明'); await shot(G,'new'); await G.click('[data-a=n][data-d="-1"]')
    for r,d in (('騎士',-1),('獵人',1),('守衛',1)):await G.click(f'[data-a=role][data-r="{r}"][data-d="{d}"]')
    await G.click('summary'); await G.evaluate("scr.scrollTop=9999"); await shot(G,'rules'); await G.click('[data-a=create]'); await G.wait_for_selector('.mid big'); code=await G.inner_text('.mid big')
    for i,g in enumerate(ph[1:]):
      await g.goto(U+'?r='+code); await g.fill('#nameI','友'+'甲乙丙丁戊己庚辛'[i]); 
      if i==0:await shot(g,'join')
      await g.click('[data-a=dojoin]'); await g.wait_for_selector('.gc')
    await G.wait_for_selector('[data-a=start]:not([disabled])'); await shot(G,'lobby_god'); await shot(ph[1],'lobby_player')
    async def ph_of(g):return await g.evaluate("document.querySelector('.bar h1')?.textContent||''")
    async def hold(g,n=None):
      r=await g.locator('#hold').bounding_box(); await g.mouse.move(r['x']+150,r['y']+r['height']-22); await g.mouse.down(); await g.wait_for_timeout(420); t=await g.inner_text('#front h3')
      if n:await shot(g,n)
      await g.mouse.up(); return t
    async def game(god):
      players=[g for g in ph if g is not god]
      await (god or G).click('[data-a=start]')
      for g in players:
        await g.wait_for_selector('#seen'); role=await hold(g,'card'); await C(g,'[data-a=ready]')
      if god:await shot(god,'god_deal'); await god.click('[data-a=next]')
      for rnd in range(400):
        h=await ph_of(G); print(rnd,h,round(__import__('time').time())%1000,flush=True)
        if rnd in (12,60):await G.screenshot(path=OUT+f'/dbg{rnd}.png'); print((await G.inner_text('#sh'))[:300])
        if '結束' in h:return
        for g in players:
          t=await ph_of(g)
          if not t:continue
          if '夜' in t:
            await shot(g,'night_player')
            if god and random.random()<.35:continue
            if await g.locator('[data-v=none]').count():
              await shot(g,'witch'); await C(g,'[data-v=none]',600); await C(g,'[data-a=nok]:not([disabled])',600);continue
            s=g.locator('.st:not([disabled])'); n=await s.count()
            if n:
              try:await s.nth(random.randrange(n)).click(timeout=600)
              except Exception:continue
              await g.wait_for_timeout(40); await C(g,'[data-a=nok]:not([disabled])',600); await g.wait_for_timeout(40)
              if await g.locator('''button:has-text("看過了")''').count():await shot(g,'seer'); await C(g,'''button:has-text("看過了")''',600)
          elif '出局' in t:
            if await g.locator('[data-a=shoot]').count():await shot(g,'shoot')
            s=g.locator('.st:not([disabled])')
            if await s.count():await s.first.click(); await C(g,'[data-a=shoot]:not([disabled])',600)
            else:await C(g,'[data-a=noshoot]',300)
          elif '發言' in t or t=='遺言':
            await shot(g,'talk_player')
            if await g.locator('[data-a=done]').count():await shot(g,'talk_me'); await C(g,'[data-a=done]',600)
          elif t=='投票':
            s=g.locator('.st:not([disabled])')
            if await s.count():await s.nth(random.randrange(min(3,await s.count()))).click(); await shot(g,'vote'); await C(g,'[data-a=vote]:not([disabled])',600)
          elif t=='投票結果':await shot(g,'tally')
        if god:
          t=await ph_of(god)
          if '夜' in t:
            await shot(god,'god_night')
            for x in range(await god.locator('[data-a=gni]').count()):
              if (await god.locator('[data-a=gni] .tg').nth(x).inner_text()).startswith('還沒選') and await C(god,f'[data-a=gni]>>nth={x}',500):
                await shot(god,'god_pick'); 
                if await god.locator('#pks .chip').count() and random.random()<.8:await god.locator('#pks .chip').first.click(); await C(god,'[data-a=pkok]',800)
                else:await C(god,'[data-a=pkno]',800)
                await god.wait_for_timeout(60)
                if not await god.locator('#sh').is_hidden():await C(god,'#sh',300)
          elif '確認' in t:await shot(god,'god_check')
          elif '天' in t and '發言' not in t:await shot(god,'god_dawn')
          elif '發言' in t:await shot(god,'god_talk')
          elif t=='投票':
            await god.locator('.cd .chip').nth(random.randrange(3)).click()
            for i in range(await god.locator('.tb .st:not([disabled])').count()):await god.locator('.tb .st:not([disabled])').nth(i).click()
            await shot(god,'god_vote');await C(god,'[data-a=gopen]',800)
          await C(god,'#scr [data-a=next]',800)
        else:
          for g in players[:2]:
            if await g.locator('[data-a=next]').count():await g.wait_for_timeout(2600); await C(g,'[data-a=next]',500);break
        await G.wait_for_timeout(950)
      errs.append('打不完 '+h)
    await game(G); await G.wait_for_timeout(1200); await shot(G,'end_god'); await shot(ph[2],'end_player'); print('真人上帝局完成',await G.inner_text('.wn'))
    await G.click('[data-a=god]'); await shot(G,'swap'); await G.click('[data-a=ask]>>nth=1'); await G.wait_for_timeout(300)
    tgt=None
    for _ in range(4):
      for g in ph[1:]:
        if await g.locator('[data-a=gyes]').count():tgt=g
      if tgt:break
      await G.wait_for_timeout(700)
    await shot(tgt,'asked'); await tgt.click('[data-a=gyes]'); await G.wait_for_timeout(1500); print('換上帝：',await G.inner_text('.gc'))
    await G.click('[data-a=lobby]'); await G.wait_for_timeout(1200); await G.click('[data-a=god]'); await G.click('[data-a=aigod]'); await G.wait_for_timeout(1500); print('AI 上帝：',(await G.inner_text('.gc')).replace('\n',' '),await G.inner_text('.mid small>>nth=1')); await shot(G,'lobby_ai')
    await game(None); await G.wait_for_timeout(1200); print('AI 上帝局完成',await G.inner_text('.wn')); await b.close(); print('錯誤',errs, sorted(shots))
asyncio.run(main())
