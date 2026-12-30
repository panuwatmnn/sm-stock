"""One PDF a product, named after the product, in one zip.
python3 split_cards.py sm_data.json OUT_FOLDER "Folder name=cards.pdf" ...   (pages without a product code, such as an index, are left out)"""
import json, os, re, shutil, subprocess, sys
data, out, *jobs = sys.argv[1:]
items = {i['sku']: i for i in json.load(open(data))['items']}
if os.path.isdir(out): sys.exit('folder exists: ' + out)
clean = lambda t: re.sub(r'\s+', ' ', re.sub(r'[*?<>|"]', '', t).replace('/', '-').replace(':', '-')).strip(' .')
seen = set()
for job in jobs:
    name, pdf = job.split('=', 1); d = os.path.join(out, name); os.makedirs(d)
    pages = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True, check=True).stdout.split('\f')
    for n, text in enumerate(pages, 1):
        codes = set(re.findall(r'SM-[FG]-CAN-[A-Z]+-\d+', text))
        if len(codes) != 1: continue
        i = items[codes.pop()]; assert i['sku'] not in seen; seen.add(i['sku'])
        title = i['description'].replace('214EVP', '214END').replace('200EVP', '200END') if i['category'] == 'Food Can' else f"{i['description']} - {i['type_size']}"
        subprocess.run(['pdfseparate', '-f', str(n), '-l', str(n), pdf, os.path.join(d, f"{clean(title)} - {i['sku']}.pdf".replace('%', '%%'))], check=True)
    print(name, len(os.listdir(d)))
shutil.make_archive(out, 'zip', os.path.dirname(os.path.abspath(out)), os.path.basename(out)); print(len(seen), 'of', len(items), 'products')
