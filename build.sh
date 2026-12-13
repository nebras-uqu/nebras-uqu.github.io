#!/bin/sh
# بناء نسخة مضغوطة من ملفات المنصة ورفع رقم الإصدار
# الاستخدام: sh build.sh 7   (رقم الإصدار الجديد)
set -e
cd "$(dirname "$0")"
V="${1:?اكتب رقم الإصدار}"
npx --yes esbuild app.js --minify --target=es2020 --charset=utf8 --outfile=app.min.js
npx --yes esbuild plan.js --minify --charset=utf8 --outfile=plan.min.js
npx --yes esbuild style.css --minify --charset=utf8 --loader:.css=css --outfile=style.min.css
sed -i -E "s/\?v=[0-9]+/?v=$V/g; s/var V='[0-9]+'/var V='$V'/" index.html
sed -i -E "s/const VERSION = '[0-9]+'/const VERSION = '$V'/" sw.js
echo "$V" > version.txt
echo "تم: الإصدار $V"
