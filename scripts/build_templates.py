"""Build our own pixel references directly from PoE2DB game art."""
import base64, concurrent.futures, io, json, pathlib, urllib.request
from PIL import Image
raw=pathlib.Path("troops.js").read_text(encoding="utf-8")
units=json.loads(raw.split("const UNITS = ",1)[1].split(";\n",1)[0])
def load(u):
    urls=[u["image"].replace("/SmallPortrait","/MediumPortrait"),u["image"]]
    for url in urls:
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"POE2-Army-Planner/1.0","Referer":"https://poe2db.tw/"})
            with urllib.request.urlopen(req,timeout=15) as response:
                data=response.read(3000000)
            image=Image.open(io.BytesIO(data)).convert("RGB")
            pixels=image.resize((24,20),Image.Resampling.LANCZOS).tobytes()
            return {"id":u["id"],"rgb":base64.b64encode(pixels).decode(),"source":url,"size":list(image.size)}
        except Exception:
            pass
    return {"id":u["id"],"error":"reference image unavailable"}
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
    refs=list(pool.map(load,units))
good=[x for x in refs if "rgb" in x]
result={"width":24,"height":20,"generatedFrom":"PoE2DB game portraits","templates":good,"missing":[x["id"] for x in refs if "error" in x]}
pathlib.Path("portrait-templates.json").write_text(json.dumps(result,separators=(",",":")),encoding="utf-8")
print("REFERENCE_SUMMARY",len(good),"of",len(units),"portraits",flush=True)
for ref in good:
    print("PORTRAIT_JSON:"+json.dumps(ref,separators=(",",":")),flush=True)
if len(good)<60:
    raise SystemExit("Not enough original portraits downloaded")
