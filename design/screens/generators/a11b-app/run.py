import sys,json,importlib
sys.dont_write_bytecode=True
last=[m for m in ('sheetb','app3','app2','app1') if __import__('os').path.exists(f'/root/b/gen/{m}.py')][0]
importlib.import_module(last)
import lib; json.dump(lib.BOARDS,open('/root/b/gen/boards.json','w'),ensure_ascii=False)
print(len(lib.BOARDS),sum(len(b['states']) for b in lib.BOARDS))
