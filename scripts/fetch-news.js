const fs = require('fs');
const path = require('path');

// قائمة روابط التغذية الإخبارية (RSS) - يمكنك إضافة أو تغيير أي رابط هنا
const RSS_FEEDS = [
  'https://aljazeera.net', // الجزيرة - أخبار
  'https://aitnews.com' // البوابة العربية للأخبار التقنية
];

// أقصى عدد للأخبار الجديدة في كل دورة تشغيل
const MAX_ITEMS_PER_FEED = 3;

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
    .slice(0, 50) || `news-${Date.now()}`;
}

async function fetchAndSave() {
  let addedCount = 0;

  for (const feedUrl of RSS_FEEDS) {
    try {
      const response = await fetch(feedUrl);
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
        const description = rawDesc.slice(0, 140) + (rawDesc.length > 140 ? '...' : '');

        if (!title) continue;

        const pubDate = dateMatch ? new Date(dateMatch[1]) : new Date();
        const formattedDate = isNaN(pubDate) 
          ? new Date().toISOString().split('T')[0] 
          : pubDate.toISOString().split('T')[0];

        const slug = createSlug(title);
        const fileName = `${formattedDate}-${slug}.md`;
        const filePath = path.join(POSTS_DIR, fileName);

        // تجنب تكرار نشر نفس الخبر
        if (fs.existsSync(filePath)) continue;

        const safeTitle = title.replace(/"/g, "'");
        const safeDesc = description.replace(/"/g, "'");

        const mdContent = `---
title: "${safeTitle}"
date: "${formattedDate}"
description: "${safeDesc}"
---

${rawDesc}

---
**المصدر الأصلي:** [اضغط هنا لقراءة الخبر كاملاً من المصدر](${link})
`;

        fs.writeFileSync(filePath, mdContent, 'utf8');
        console.log(`تم إضافة خبر جديد: ${fileName}`);
        addedCount++;
      }
    } catch (err) {
      console.error(`خطأ في جلب التغذية من ${feedUrl}:`, err.message);
    }
  }

  console.log(`إجمالي الأخبار المضافة: ${addedCount}`);
}

fetchAndSave();
