/**
 * Cache Size Analyzer - v2.0
 *
 * Run this in browser console to analyze cache size and detect duplicates
 *
 * Improvements:
 * - Better HTML/Page detection (routes without extensions are now "Pages")
 * - Content-Type based categorization using response headers
 * - Near-duplicate detection (same size + similar path)
 * - Full URL listing per category
 *
 * Usage:
 * 1. Open browser console (F12)
 * 2. Copy and paste this entire script
 * 3. Press Enter
 */

(async function analyzeCacheSize() {
    console.log('🔍 Starting Cache Size Analysis...\n');

    try {
        const cacheNames = await caches.keys();

        if (cacheNames.length === 0) {
            console.log('❌ No caches found');
            return;
        }

        console.log(`📦 Found ${cacheNames.length} cache(s)\n`);

        let totalSize = 0;
        const allUrls = new Map(); // URL -> { cacheName, size, contentType }
        const duplicates = new Map(); // URL -> count

        // Helper: Detect file type from URL + Content-Type header
        function categorize(url, contentType) {
            const path = url.split('?')[0]; // strip query params
            const ext = path.split('.').pop().toLowerCase();

            if (contentType) {
                if (contentType.includes('javascript')) return 'js';
                if (contentType.includes('css')) return 'css';
                if (contentType.includes('image')) return 'images';
                if (contentType.includes('html')) return 'pages';
                if (contentType.includes('json')) return 'json';
                if (contentType.includes('font')) return 'fonts';
            }

            // Fallback: extension-based detection
            if (['js', 'mjs'].includes(ext)) return 'js';
            if (ext === 'css') return 'css';
            if (['png', 'jpg', 'jpeg', 'gif', 'svg', 'ico', 'webp', 'avif'].includes(ext)) return 'images';
            if (ext === 'html') return 'pages';
            if (['woff', 'woff2', 'ttf', 'otf', 'eot'].includes(ext)) return 'fonts';
            if (ext === 'json') return 'json';

            // No extension = likely a Next.js page/route
            if (!path.includes('.') || path.endsWith('/')) return 'pages';

            return 'other';
        }

        for (const cacheName of cacheNames) {
            console.log(`\n📋 Analyzing: ${cacheName}`);
            console.log('═'.repeat(60));

            const cache = await caches.open(cacheName);
            const requests = await cache.keys();

            let cacheSize = 0;
            const urlsByType = {
                pages: [],
                js: [],
                css: [],
                images: [],
                fonts: [],
                json: [],
                other: []
            };

            for (const request of requests) {
                const response = await cache.match(request);
                const blob = await response.blob();
                const size = blob.size;
                const contentType = response.headers.get('content-type') || '';

                cacheSize += size;
                totalSize += size;

                const url = request.url;
                const type = categorize(url, contentType);

                // Track exact duplicates
                if (allUrls.has(url)) {
                    duplicates.set(url, (duplicates.get(url) || 1) + 1);
                } else {
                    allUrls.set(url, { cacheName, size, contentType, type });
                }

                urlsByType[type].push({ url, size, contentType });
            }

            // Display cache summary
            const typeLabels = {
                pages:  '📄 Pages/Routes',
                js:     '⚙️  JavaScript',
                css:    '🎨 CSS',
                images: '🖼️  Images',
                fonts:  '🔤 Fonts',
                json:   '📦 JSON/Data',
                other:  '❓ Other',
            };

            console.log(`\n📊 Cache Summary:`);
            console.log(`   Total Items: ${requests.length}`);
            console.log(`   Total Size: ${formatBytes(cacheSize)}`);
            console.log(`\n   Breakdown:`);

            for (const [key, label] of Object.entries(typeLabels)) {
                const items = urlsByType[key];
                if (items.length === 0) continue;
                const typeSize = items.reduce((sum, item) => sum + item.size, 0);
                const pct = ((typeSize / cacheSize) * 100).toFixed(1);
                console.log(`   - ${label}: ${items.length} files (${formatBytes(typeSize)} — ${pct}%)`);
            }

            // Show largest files
            const allFiles = Object.values(urlsByType).flat();
            allFiles.sort((a, b) => b.size - a.size);

            console.log(`\n   🔝 Top 10 Largest Files:`);
            allFiles.slice(0, 10).forEach((file, index) => {
                const parts = file.url.replace(/https?:\/\/[^/]+/, ''); // strip origin
                const display = parts.length > 55 ? '...' + parts.slice(-52) : parts;
                const type = categorize(file.url, file.contentType);
                const icon = { pages: '📄', js: '⚙️', css: '🎨', images: '🖼️', fonts: '🔤', json: '📦', other: '❓' }[type] || '❓';
                console.log(`   ${index + 1}. ${icon} ${display} — ${formatBytes(file.size)}`);
            });

            // List all cached PAGES for review
            if (urlsByType.pages.length > 0) {
                console.log(`\n   📄 All Cached Pages (${urlsByType.pages.length}):`);
                urlsByType.pages
                    .sort((a, b) => b.size - a.size)
                    .forEach(p => {
                        const path = p.url.replace(/https?:\/\/[^/]+/, '');
                        console.log(`      ${path} — ${formatBytes(p.size)}`);
                    });
            }
        }

        // ── NEAR-DUPLICATE DETECTION ──────────────────────────────────────
        console.log('\n\n' + '═'.repeat(60));
        console.log('🔍 DUPLICATE & NEAR-DUPLICATE DETECTION');
        console.log('═'.repeat(60));

        // Exact duplicates
        if (duplicates.size > 0) {
            console.log(`\n⚠️ Found ${duplicates.size} exact duplicate URL(s):\n`);
            for (const [url, count] of duplicates.entries()) {
                const path = url.replace(/https?:\/\/[^/]+/, '');
                console.log(`   ❌ ${path} — stored ${count} times`);
            }
            const wastedSpace = Array.from(duplicates.keys()).reduce((sum, url) => {
                const { size } = allUrls.get(url);
                return sum + (size * (duplicates.get(url) - 1));
            }, 0);
            console.log(`\n   💾 Wasted Space: ${formatBytes(wastedSpace)}`);
        } else {
            console.log('\n✅ No exact duplicates found!');
        }

        // ── SMART NEAR-DUPLICATE DETECTION ───────────────────────────────
        // Type A: URL structure duplicates (trailing slash / same path different form)
        // These are REAL issues — same content cached under 2 different keys
        const urlDuplicates = [];
        const seenNormalized = new Map(); // normalized URL -> original URL
        for (const url of allUrls.keys()) {
            // Strip trailing slash for comparison (but not root /)
            const stripped = url.replace(/\/+$/, '') || url;
            if (seenNormalized.has(stripped)) {
                urlDuplicates.push({ url1: seenNormalized.get(stripped), url2: url, size: allUrls.get(url).size });
            } else {
                seenNormalized.set(stripped, url);
            }
        }

        // Type B: Same-size coincidences (different pages that happen to be similar in size)
        // These are INFORMATIONAL only — not a real issue
        const sizeGroups = new Map();
        for (const [url, { size }] of allUrls.entries()) {
            if (!sizeGroups.has(size)) sizeGroups.set(size, []);
            sizeGroups.get(size).push(url);
        }
        // Only flag coincidences if URLs are NOT already caught by urlDuplicates
        const urlDupSet = new Set(urlDuplicates.flatMap(d => [d.url1, d.url2]));
        const sizeCoincidences = [];
        for (const [size, urls] of sizeGroups.entries()) {
            // Must be > 10KB, > 1 item, and NOT already flagged as URL duplicate
            const nonDupe = urls.filter(u => !urlDupSet.has(u));
            if (nonDupe.length > 1 && size > 10 * 1024) {
                sizeCoincidences.push({ size, urls: nonDupe });
            }
        }

        // Report Type A
        if (urlDuplicates.length > 0) {
            console.log(`\n🚨 Found ${urlDuplicates.length} URL structure duplicate(s):\n`);
            urlDuplicates.forEach(({ url1, url2, size }) => {
                const p1 = url1.replace(/https?:\/\/[^/]+/, '');
                const p2 = url2.replace(/https?:\/\/[^/]+/, '');
                console.log(`   ❌ "${p1}" ↔ "${p2}" — both ${formatBytes(size)}`);
                console.log(`      Fix: ensure SW normalizes URLs before cache.put()`);
            });
            const totalWaste = urlDuplicates.reduce((s, d) => s + d.size, 0);
            console.log(`\n   💾 Wasted Space: ${formatBytes(totalWaste)}`);
        } else {
            console.log('\n✅ No URL structure duplicates found!');
        }

        // Report Type B (informational)
        if (sizeCoincidences.length > 0) {
            console.log(`\nℹ️ ${sizeCoincidences.length} group(s) of same-size pages (coincidence — not a real issue):`);
            sizeCoincidences.forEach(({ size, urls }) => {
                const paths = urls.map(u => u.replace(/https?:\/\/[^/]+/, '')).join('  •  ');
                console.log(`   ≈ ${formatBytes(size)}: ${paths}`);
            });
            console.log(`   → These are different pages that happen to share similar sizes (normal for a SPA shell).`);
        }

        // ── FINAL SUMMARY ─────────────────────────────────────────────────
        console.log('\n\n' + '═'.repeat(60));
        console.log('📊 FINAL SUMMARY');
        console.log('═'.repeat(60));
        console.log(`\n   Total Caches: ${cacheNames.length}`);
        console.log(`   Total Items: ${allUrls.size}`);
        console.log(`   Total Size: ${formatBytes(totalSize)}`);
        console.log(`   Exact Duplicates: ${duplicates.size}`);
        console.log(`   URL Structure Duplicates: ${urlDuplicates.length}`);
        console.log(`   Same-size Coincidences (expected): ${sizeCoincidences.length}`);

        // Size recommendations
        console.log('\n\n💡 RECOMMENDATIONS:');
        if (totalSize > 50 * 1024 * 1024) {
            console.log('   ⚠️ Cache size is large (>50MB). Consider:');
            console.log('      - Removing unused routes from preloadRoutes.js');
            console.log('      - Optimizing images and assets');
        } else if (totalSize > 20 * 1024 * 1024) {
            console.log('   ℹ️ Cache size is moderate (>20MB). Monitor growth.');
        } else {
            console.log('   ✅ Cache size is optimal (<20MB).');
        }

        if (duplicates.size > 0) {
            console.log('   ⚠️ Exact duplicates detected. Check Service Worker caching logic.');
        }

        if (urlDuplicates.length > 0) {
            console.log('   ⚠️ URL structure duplicates detected. Strip trailing slash in SW before cache.put().');
        } else {
            console.log('   ✅ URL normalization is working correctly.');
        }

        console.log('\n' + '═'.repeat(60));

    } catch (error) {
        console.error('❌ Error analyzing cache:', error);
    }
})();

function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}
