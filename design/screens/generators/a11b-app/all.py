import json,subprocess,sys
suf=sys.argv[1] if len(sys.argv)>1 else ''; only=sys.argv[2:] 
for b in json.load(open('boards.json')):
    if not b['states'] or (only and b['name'] not in only): continue
    f=[f"../shots/{b['name']}-{s}{suf}.png" for s in b['states']]
    for i in range(0,len(f),8):
        subprocess.run(['python3','sheet.py',f"/root/b/review/{b['name']}-{i//8}{suf}.png","4",*f[i:i+8]])
