Get-Clipboard | Set-Content -Path "README.md" -Encoding UTF8
git add .
git commit -m "README: описание, технологии, структура"
git push origin main --force
