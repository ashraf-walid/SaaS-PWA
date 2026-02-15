/**
 * Cache Size Analyzer
 * 
 * Run this in browser console to analyze cache size and detect duplicates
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
        const allUrls = new Map(); // URL -> [cacheName, size]
        const duplicates = new Map(); // URL -> count
        
        for (const cacheName of cacheNames) {
            console.log(`\n📋 Analyzing: ${cacheName}`);
            console.log('═'.repeat(60));
            
            const cache = await caches.open(cacheName);
            const requests = await cache.keys();
            
            let cacheSize = 0;
            const urlsByType = {
                html: [],
                js: [],
                css: [],
                images: [],
                other: []
            };
            
            for (const request of requests) {
                const response = await cache.match(request);
                const blob = await response.blob();
                const size = blob.size;
                
                cacheSize += size;
                totalSize += size;
                
                const url = request.url;
                
                // Track duplicates
                if (allUrls.has(url)) {
                    duplicates.set(url, (duplicates.get(url) || 1) + 1);
                } else {
                    allUrls.set(url, [cacheName, size]);
                }
                
                // Categorize by type
                if (url.includes('.js')) {
                    urlsByType.js.push({ url, size });
                } else if (url.includes('.css')) {
                    urlsByType.css.push({ url, size });
                } else if (url.match(/\.(png|jpg|jpeg|gif|svg|ico|webp)$/)) {
                    urlsByType.images.push({ url, size });
                } else if (url.includes('.html') || !url.includes('.')) {
                    urlsByType.html.push({ url, size });
                } else {
                    urlsByType.other.push({ url, size });
                }
            }
            
            // Display cache summary
            console.log(`\n📊 Cache Summary:`);
            console.log(`   Total Items: ${requests.length}`);
            console.log(`   Total Size: ${formatBytes(cacheSize)}`);
            console.log(`\n   Breakdown:`);
            console.log(`   - HTML/Pages: ${urlsByType.html.length} (${formatBytes(urlsByType.html.reduce((sum, item) => sum + item.size, 0))})`);
            console.log(`   - JavaScript: ${urlsByType.js.length} (${formatBytes(urlsByType.js.reduce((sum, item) => sum + item.size, 0))})`);
            console.log(`   - CSS: ${urlsByType.css.length} (${formatBytes(urlsByType.css.reduce((sum, item) => sum + item.size, 0))})`);
            console.log(`   - Images: ${urlsByType.images.length} (${formatBytes(urlsByType.images.reduce((sum, item) => sum + item.size, 0))})`);
            console.log(`   - Other: ${urlsByType.other.length} (${formatBytes(urlsByType.other.reduce((sum, item) => sum + item.size, 0))})`);
            
            // Show largest files
            const allFiles = [...urlsByType.html, ...urlsByType.js, ...urlsByType.css, ...urlsByType.images, ...urlsByType.other];
            allFiles.sort((a, b) => b.size - a.size);
            
            console.log(`\n   🔝 Top 10 Largest Files:`);
            allFiles.slice(0, 10).forEach((file, index) => {
                const fileName = file.url.split('/').pop() || file.url;
                console.log(`   ${index + 1}. ${fileName.substring(0, 50)} - ${formatBytes(file.size)}`);
            });
        }
        
        // Check for duplicates
        console.log('\n\n═'.repeat(60));
        console.log('🔍 DUPLICATE DETECTION');
        console.log('═'.repeat(60));
        
        if (duplicates.size > 0) {
            console.log(`\n⚠️ Found ${duplicates.size} duplicate URL(s):\n`);
            for (const [url, count] of duplicates.entries()) {
                const fileName = url.split('/').pop() || url;
                console.log(`   ❌ ${fileName} - Stored ${count} times`);
            }
            
            const wastedSpace = Array.from(duplicates.keys()).reduce((sum, url) => {
                const [, size] = allUrls.get(url);
                return sum + (size * (duplicates.get(url) - 1));
            }, 0);
            
            console.log(`\n   💾 Wasted Space: ${formatBytes(wastedSpace)}`);
        } else {
            console.log('\n✅ No duplicates found! Each file is stored only once.');
        }
        
        // Final summary
        console.log('\n\n═'.repeat(60));
        console.log('📊 FINAL SUMMARY');
        console.log('═'.repeat(60));
        console.log(`\n   Total Caches: ${cacheNames.length}`);
        console.log(`   Total Items: ${allUrls.size}`);
        console.log(`   Total Size: ${formatBytes(totalSize)}`);
        console.log(`   Duplicates: ${duplicates.size}`);
        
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
            console.log('   ⚠️ Duplicates detected. Check Service Worker logic.');
        }
        
        console.log('\n═'.repeat(60));
        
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
