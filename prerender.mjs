import fs from 'node:fs';
import { build } from 'esbuild';

const faqs = JSON.parse(fs.readFileSync('src/data/faqs.json', 'utf-8'));
const out = './.prerender/server.mjs';
await build({
  entryPoints: ['src/entry-server.tsx'],
  bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', outfile: out,
  define: { 'process.env.NODE_ENV': '"production"' },
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
const { render } = await import(out);
const file = 'dist/chapter24/index.html';
let html = fs.readFileSync(file, 'utf-8');
const marker = '<div id="root"></div>';
if (!html.includes(marker)) throw new Error('#root not found');
html = html.replace(marker, () => `<div id="root">${render()}</div>`);
const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({
    '@type': 'Question',
    name: f.question,
    acceptedAnswer: { '@type': 'Answer', text: f.answer },
  })),
};
html = html.replace('</head>', () => `<script type="application/ld+json">${JSON.stringify(faqSchema)}</script></head>`);

// 防呆：缺任一項建置直接失敗，不吞
const fail = (m) => { throw new Error('prerender guard: ' + m); };
const phrases = ['登山全域乾燥管理實務教案','登山怎麼保持乾燥','衣服濕了怎麼辦','汗濕怎麼辦','底層衣濕','爬山不能穿棉','登山防水袋怎麼用','背包防水打包','香菇袋','睡袋濕了怎麼辦','裝備受潮','雨天登山怎麼保持乾燥','登山衣服濕了怎麼辦','登山防濕','香菇袋怎麼用','登山乾燥','完全乾燥','一滴都不能有','吸水層不外露','帽子戴雨帽外面','至少脫一件','極慢','休息','下背包','通風'];
for (const ph of phrases) if (!html.includes(ph)) fail('missing phrase ' + ph);
if (faqs.length !== 17) fail('faq count ' + faqs.length);
for (const f of faqs) {
  const visible = html.split(f.question).length - 1;
  if (visible < 2) fail('faq not in both visible and schema: ' + f.question);
}
if ((html.match(/FAQPage/g) || []).length !== 1) fail('FAQPage not exactly 1');
if ((html.match(/常見問題/g) || []).length !== 1) fail('常見問題 duplicated');
if (!html.includes('/chapter24/assets/')) fail('assets not under /chapter24/assets/');
if (/(?:src|href)="\/assets\//.test(html)) fail('root /assets/ reference');
const imgs = [...html.matchAll(/<img[^>]*>/g)].map((m) => m[0]);
const alts = imgs.filter((t) => /alt="[^"]+"/.test(t));
if (alts.length < 35) fail('img alt count ' + alts.length + '/' + imgs.length);
for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
fs.writeFileSync(file, html);
fs.rmSync('./.prerender', { recursive: true, force: true });
console.log('prerendered', file, 'faqs', faqs.length, 'img alt', alts.length);
