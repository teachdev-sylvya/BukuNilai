cd /home/claude/bukunilai && { cat src/head.html; echo '<script>{'; cat src/core.js src/views.js src/wali.js src/admin.js; echo '}</script>'; echo '</body></html>'; } > index.html && node -e "
const h=require('fs').readFileSync('index.html','utf8');const m=h.match(/<script>\{([\s\S]*)\}<\/script>\s*<\/body>/);new Function(m[1]);console.log('syntax ok',h.length)"
