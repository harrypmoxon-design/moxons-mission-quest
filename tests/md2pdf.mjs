import {marked} from 'marked'; import fs from 'fs';
const md=fs.readFileSync('../mission-sam/docs/Mission-Us-Help.md','utf8');
const css="body{font:14px/1.5 -apple-system,Segoe UI,Roboto,sans-serif;max-width:760px;margin:30px auto;color:#2b2230}h1{color:#ff5c8a}h2{border-bottom:2px solid #ffd6e3;padding-bottom:4px;margin-top:28px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #eadbe0;padding:6px 8px;vertical-align:top}th{background:#fff0f4}blockquote{background:#fff7e6;margin:10px 0;padding:6px 14px;border-left:4px solid #ffb347}code{background:#f6eef2;padding:1px 5px;border-radius:4px}";
fs.writeFileSync('/tmp/help.html','<meta charset="utf-8"><style>'+css+'</style>'+marked.parse(md));
