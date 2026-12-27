import sys,glob
from PIL import Image
# contact sheet: out.png cols files...
o,c=sys.argv[1],int(sys.argv[2]); fs=sys.argv[3:]
im=[Image.open(f).convert('RGB') for f in fs]
rows=[im[i:i+c] for i in range(0,len(im),c)]
W=max(sum(x.width+14 for x in r) for r in rows); H=sum(max(x.height for x in r)+14 for r in rows)
S=Image.new('RGB',(W,H),(120,120,120)); y=0
for r in rows:
    x=0
    for i in r: S.paste(i,(x,y)); x+=i.width+14
    y+=max(i.height for i in r)+14
S.save(o)
