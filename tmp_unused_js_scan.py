import os, json
root = os.getcwd()

def walk(dirpath):
    results = []
    for entry in os.listdir(dirpath):
        path = os.path.join(dirpath, entry)
        if os.path.isdir(path):
            if entry in ('node_modules', '.git') or (entry == 'backend' and dirpath == root):
                continue
            results.extend(walk(path))
        elif os.path.isfile(path):
            results.append(path)
    return results

files = walk(root)
js_files = [p for p in files if p.endswith('.js')]
text_files = [p for p in files if os.path.splitext(p)[1] in ('.html', '.js', '.md', '.txt', '.py', '.json', '.css', '.bat', '.ps1')]
content = {p: open(p, 'r', encoding='utf8', errors='ignore').read() for p in text_files}
unused = []
for js in js_files:
    name = os.path.basename(js)
    count = 0
    for p, txt in content.items():
        if p == js:
            continue
        if name in txt:
            count += 1
            break
    if count == 0:
        unused.append({'js': js, 'name': name})
print(json.dumps(unused, indent=2))
