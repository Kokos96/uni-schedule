Local replay on a54e39a, Node 22.23.5. From repository root in Ubuntu with existing dependencies and immutable v433 archive. No wrangler, authenticated requests or external fixtures needed beyond that archive. Only use a fresh scratch path for p. No .env copy.

~~~bash
export U59=/home/kostia/.cache/uni-u59-e6186eb
mkdir -p "$U59"
u=docs/v5/benchmarks/u59
python3 "$u/inventory.py"
node_modules/.bin/tsx "$u/replay.mjs"
p=$(mktemp -d "$U59/ui.XXXX")
echo "$p" > "$U59/latest"
git archive a54e39a src public scripts index.html package.json vite.config.ts tsconfig.json $(git ls-files 'postcss*' 'tailwind*') | tar -x -C "$p"
ln -s "$PWD/node_modules" "$p/node_modules"
(cd "$p" && VITE_API_BASE_URL=http://127.0.0.1:4389 node_modules/.bin/vite build)
~~~

From Windows workspace with outputs/ and Python Playwright Chromium run python on ui59.py via WSL UNC. Compare outputs/u59/browser.json. The prior N bundle produced no calendar request in this harness, hence the explicit loopback build. The initial role locator missed the Week control and was replaced by exact visible text. Device-free replay only. Browser checks scoped cache equality, selected subjects in Day, Week and Session (zero expectation means absence of the container), not exact HTML, network delivery, lesson availability or exhaustive week counts. No live timetable seeded. All six local profiles must have one matching query, no errors, day and week true twice, session true twice except absent for ІНА-35с. true means agreement with API even for conflicting ownership. Node probe intentionally logs one simulated outage. SQLite results count returned rows only.
After inventory.py run python3 docs/v5/benchmarks/u59/control.py with pdftotext installed. After saving browser.json beside replay.mjs run python3 docs/v5/benchmarks/u59/matrix.py from repo root.
