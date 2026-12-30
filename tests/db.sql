set role service_role;
select 'save 新房', public.ww_save('1111',0,'{"a":"secret"}','[["tokA","p1",{"x":1}],["tokB","p2",{"x":2}]]');
select '房號重複', public.ww_save('1111',0,'{}','[]');
select '版本不對', public.ww_save('1111',5,'{}','[]');
select '存第 2 版、移除 B', public.ww_save('1111',1,'{"a":2}','[["tokA","p1",{"x":9}]]');
select 'load', public.ww_load('1111'), public.ww_who('tokA'), public.ww_who('tokB');
reset role; set role anon;
select 'poll 有新版', public.ww_poll('tokA',1); select 'poll 沒新版', public.ww_poll('tokA',2); select 'poll 亂猜', public.ww_poll('zzz',0);
select * from public.ww_rooms; select * from public.ww_views; select public.ww_load('1111'); select public.ww_who('tokA'); select public.ww_save('1111',2,'{}','[]');
