// iPad用のページ：index.html にスクリプトを入れて、1つのファイルにする
import fs from 'fs'; const [, , js, out] = process.argv, code = fs.readFileSync(js, 'utf8').replace(/<\/script/gi, '<\\/script'), html = fs.readFileSync('src/index.html', 'utf8');
const meta = '<meta name="claude:search" content="指でなぞるとレールができ、ビー玉を転がして遊ぶ3Dゲーム。ビー玉の目線でも走れます。宙返りやジャンプなどの仕掛け、サンプルのコース、コースの保存があります。">';
const a = html.replace('</title>', () => '</title>\n' + meta).replace('<script src="game.js"></script>', () => '<script>' + code + '</script>'); if (!a.includes(meta) || a.includes('src="game.js"')) throw new Error('組みこめない'); fs.writeFileSync(out, a); console.log(out, a.length);
