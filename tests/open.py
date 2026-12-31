"""開場：播完會收乾淨；播到一半點按鈕會直接生效；邀請連結不播。先執行 node tests/fake.mjs。"""
import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']);er=[]
    for w,h in((393,852),(375,667),(1200,800)):
      for u in('http://127.0.0.1:8123/','http://127.0.0.1:8123/solo.html'):
        c=await b.new_context(viewport={'width':w,'height':h});g=await c.new_page();g.on('pageerror',lambda e:er.append(str(e)));await g.goto(u);await g.wait_for_timeout(9000)
        print(w,h,u[-9:],'收乾淨',await g.evaluate("!document.getElementById('ring')&&!ph.className.includes('op')"),'標題可見',await g.is_visible('.ttl'),'超出',await g.evaluate("[document.documentElement.scrollHeight-innerHeight,scr.scrollWidth-scr.clientWidth]"))
        g=await c.new_page();g.on('pageerror',lambda e:er.append(str(e)));await g.goto(u);await g.wait_for_selector('.op',state='attached');await g.wait_for_timeout(700);x=await g.locator('[data-a=new]').bounding_box();await g.mouse.click(x['x']+60,x['y']+20);await g.wait_for_timeout(1000);print('  中途點',await g.inner_text('.bar h1'),await g.locator('#ring').count())
    g=await b.new_page();await g.goto('http://127.0.0.1:8123/?r=1234');await g.wait_for_timeout(300);print('邀請連結',await g.inner_text('.bar h1'),await g.locator('#ring').count());print('錯誤',er)
asyncio.run(main())
