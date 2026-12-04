const fs = require('fs');
const path = require('path');

// المصادر مقسمة حسب الأقسام المطلوبة
const FEEDS_CONFIG = [
  // 1. أخبار محلية (السعودية)
  {
    category: 'محليات',
    source: 'صحيفة سبق',
    url: 'https://sabq.org/rss'
  },
  {
    category: 'محليات',
    source: 'العربية السعودية',
    url: 'https://alarabiya.net'
  },
  // 2. أخبار عالمية (رويترز وواشنطن بوست)
  {
    category: 'عالمية',
    source: 'رويترز (Reuters)',
    url: 'https://google.com'
  },
  {
    category: 'عالمية',
    source: 'واشنطن بوست (Washington Post)',
    url: 'https://washingtonpost.com'
  },
  // 3. أخبار يومية
  {
    category: 'يومية',
    source: 'أخبار اليوم',
    url: 'https://alarabiya.net'
  },
  // 4. أخبار المستقبل (اختراعات واقتصاد وتقنية)
  {
    category: 'المستقبل',
    source: 'اقتصاد وأسواق',
    url: 'https://alarabiya.net'
  },
  {
    category: 'المستقبل',
    source: 'اختراعات وتقنية',
    url: 'https://aitnews.com'
  }
];

const MAX_ITEMS_PER_FEED = 2;
const POSTS_DIR = path.join(__dirname, '..', 'posts');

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

async function fetchAndSave() {
  let addedCount = 0;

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
        addedCount++;
      }
    } catch (err) {
      console.error(`تعذر الجلب من ${feed.source}:`, err.message);
    }
  }
  console.log(`تمت إضافة ${addedCount} خبر جديد بنجاح.`);
}

fetchAndSave();
