const fs = require('fs');
const path = require('path');

const FEEDS_CONFIG = [
  { category: 'محليات', source: 'صحيفة سبق', url: 'https://sabq.org' },
  { category: 'محليات', source: 'العربية السعودية', url: 'https://alarabiya.net' },
  { category: 'عالمية', source: 'رويترز (Reuters)', url: 'https://google.com' },
  { category: 'عالمية', source: 'واشنطن بوست', url: 'https://washingtonpost.com' },
  { category: 'يومية', source: 'أخبار اليوم', url: 'https://alarabiya.net' },
  { category: 'المستقبل', source: 'اقتصاد وأسواق', url: 'https://alarabiya.net' },
  { category: 'المستقبل', source: 'اختراعات وتقنية', url: 'https://aitnews.com' }
];

const MAX_ITEMS_PER_FEED = 3;
const ROOT_DIR = path.join(__dirname, '..');
const POSTS_DIR = path.join(ROOT_DIR, 'posts');

if (!fs.existsSync(POSTS_DIR)) {
  fs.mkdirSync(POSTS_DIR, { recursive: true });
}

function cleanText(str) {
  if (!str) return '';
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>?/gm, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#8211;/g, '-')
    .replace(/&#8217;/g, "'")
    .trim();
}

function createSlug(text) {
  return text
    .toLowerCase()
    .replace(/[^\u0600-\u06FFa-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 45) || `news-${Date.now()}`;
}

function buildPostsIndex() {
  const files = fs.readdirSync(POSTS_DIR).filter(f => f.endsWith('.md')).sort().reverse();
  const indexList = [];

  for (const file of files) {
    const content = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
    const match = content.match(/^---\s*([\s\S]*?)\s*---/);
    if (match) {
      const meta = { fileName: file };
      match[1].split('\n').forEach(line => {
        const idx = line.indexOf(':');
        if (idx > -1) {
          meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
        }
      });
      indexList.push({
        fileName: file,
        title: meta.title || file.replace('.md', ''),
        date: meta.date || '',
        category: meta.category || 'يومية',
        source: meta.source || '',
        description: meta.description || ''
      });
    }
  }

  fs.writeFileSync(path.join(ROOT_DIR, 'posts.json'), JSON.stringify(indexList, null, 2), 'utf8');
  console.log(`تم تحديث فهرس posts.json بعدد ${indexList.length} مقال.`);
}

async function fetchAndSave() {
  for (const feed of FEEDS_CONFIG) {
    try {
      const response = await fetch(feed.url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NewsBot/1.0)' }
      });
      const xml = await response.text();
      const items = xml.match(/<item>([\s\S]*?)<\/item>/g) || [];

      for (const item of items.slice(0, MAX_ITEMS_PER_FEED)) {
        const titleMatch = item.match(/<title>([\s\S]*?)<\/title>/);
        const linkMatch = item.match(/<link>([\s\S]*?)<\/link>/);
        const descMatch = item.match(/<description>([\s\S]*?)<\/description>/);
        const dateMatch = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/);

        const title = cleanText(titleMatch ? titleMatch[1] : '');
        const link = cleanText(linkMatch ? linkMatch[1] : '');
        const rawDesc = cleanText(descMatch ? descMatch[1] : '');
        const description = rawDesc.slice(0, 130) + (rawDesc.length > 130 ? '...' : '');

        if (!title) continue;

        const pubDate = dateMatch ? new Date(dateMatch[1]) : new Date();
        const formattedDate = isNaN(pubDate)
          ? new Date().toISOString().split('T')[0]
          : pubDate.toISOString().split('T')[0];

        const slug = createSlug(title);
        const fileName = `${formattedDate}-${slug}.md`;
        const filePath = path.join(POSTS_DIR, fileName);

        if (fs.existsSync(filePath)) continue;

        const safeTitle = title.replace(/"/g, "'");
        const safeDesc = description.replace(/"/g, "'");

        const mdContent = `---
title: "${safeTitle}"
date: "${formattedDate}"
category: "${feed.category}"
source: "${feed.source}"
description: "${safeDesc}"
---

${rawDesc || safeTitle}

---
**المصدر:** ${feed.source} — [اقرأ الخبر الأصلي كاملاً](${link})
`;
        fs.writeFileSync(filePath, mdContent, 'utf8');
      }
    } catch (err) {
      console.error(`خطأ في ${feed.source}:`, err.message);
    }
  }

  buildPostsIndex();
}

fetchAndSave();
