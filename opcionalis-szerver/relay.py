"""Optional two-player WebSocket relay for private installations of Mythravion 0.10.7.
Run behind an HTTPS reverse proxy, setting MYTH_ORIGIN to the exact web origin of the game.
The standard GitHub Pages distribution uses PeerJS and does not need this service.
"""
import os, asyncio, secrets, json
import websockets.asyncio.server as ws
from websockets.exceptions import ConnectionClosed
rooms={}
async def post(s,kind,**params):
 await s.send(json.dumps(dict(type=kind,**params),separators=(',',':'),ensure_ascii=False))
async def link(s):
 code=None
 pair=None
 try:
  data=json.loads(await asyncio.wait_for(s.recv(),15))
  if not isinstance(data,dict):return
  if data.get('type')=='create':
   for _ in range(32):
    new=str(1000+secrets.randbelow(9000))
    if new not in rooms:break
   else:
    await post(s,'full');return
   code=new
   pair=rooms[code]=[s,None]
   await post(s,'code',number=code)
  elif data.get('type')=='join':
   key=data.get('number')
   room=rooms.get(key) if isinstance(key,str) else None
   if not room or room[1] is not None:
    await post(s,'missing');return
   code,pair=key,room
   pair[1]=s
   await post(s,'connected');await post(pair[0],'connected')
  else:return
  async for message in s:
   body=json.loads(message)
   if not isinstance(body,dict) or body.get('type')!='data' or not isinstance(body.get('body'),dict):return
   other=pair[0] if s is pair[1] else pair[1]
   if other:await post(other,'data',body=body['body'])
 except (ValueError,ConnectionClosed,asyncio.TimeoutError,TypeError):pass
 finally:
  if pair and rooms.get(code) is pair:
   del rooms[code]
   for other in pair:
    if other and other is not s:await other.close()
async def main():
 origin=os.environ.get('MYTH_ORIGIN','http://127.0.0.1:8322')
 async with ws.serve(link,'127.0.0.1',int(os.environ.get('MYTH_PORT','8654')),origins=origin.split(','),max_size=8192,compression=None,ping_interval=20,ping_timeout=60) as server:
  await server.serve_forever()
if __name__=='__main__':asyncio.run(main())
