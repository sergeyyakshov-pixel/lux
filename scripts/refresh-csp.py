"""Refresh exact inline-script CSP hashes after editing the winter HTML."""
from pathlib import Path
import re,hashlib,base64
root=Path(__file__).resolve().parent.parent
for name in ['index.html','admin.html']:
 path=root/name
 html=path.read_text()
 hashes=[]
 for attrs,body in re.findall(r'<script\b([^>]*)>([\s\S]*?)</script\s*>',html,re.I):
  if re.search(r'\bsrc\s*=',attrs):continue
  digest=base64.b64encode(hashlib.sha256(body.replace('\r\n','\n').replace('\r','\n').encode()).digest()).decode()
  hashes.append("'sha256-"+digest+"'")
 policy="default-src 'none'; script-src 'self' "+' '.join(hashes)+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src https://hxdlrvrymoffsjebereh.supabase.co wss://hxdlrvrymoffsjebereh.supabase.co; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; upgrade-insecure-requests"
 meta='<meta http-equiv="Content-Security-Policy" content="'+policy+'">'
 html,count=re.subn(r'<meta\s+http-equiv="Content-Security-Policy"\s+content="[^"]*"\s*>',lambda _:meta,html,count=1,flags=re.I)
 if not count:html=re.sub(r'(<meta charset="[^"]+"\s*/?>)',lambda m:m[1]+'\n'+meta,html,count=1,flags=re.I)
 path.write_text(html)
 print(name,len(hashes),'script hashes')
