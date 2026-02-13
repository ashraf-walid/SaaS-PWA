/**
 * Offline Readiness Test Script
 * 
 * Run this in browser console to verify the app is ready for offline use
 * 
 * Usage:
 * 1. Open browser console (F12)
 * 2. Copy and paste this entire script
 * 3. Press Enter
 * 4. Check the results
 */

(async function testOfflineReadiness() {
    console.log('🔍 Starting Offline Readiness Test...\n');
    
    const results = {
        serviceWorker: false,
        cache: false,
        indexedDB: false,
        shells: false,
        staticPages: false
    };
    
    // Test 1: Service Worker
    console.log('📋 Test 1: Service Worker Registration');
    if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration && registration.active) {
            results.serviceWorker = true;
            console.log('✅ Service Worker is active');
            console.log(`   Version: ${registration.active.scriptURL}`);
        } else {
            console.log('❌ Service Worker not active');
        }
    } else {
        console.log('❌ Service Worker not supported');
    }
    console.log('');
    
    // Test 2: Cache Storage
    console.log('📋 Test 2: Cache Storage');
    try {
        const cacheNames = await caches.keys();
        if (cacheNames.length > 0) {
            results.cache = true;
            console.log(`✅ Found ${cacheNames.length} cache(s):`);
            
            for (const cacheName of cacheNames) {
                const cache = await caches.open(cacheName);
                const keys = await cache.keys();
                console.log(`   - ${cacheName}: ${keys.length} items`);
                
                // Check for shells
                const shellUrls = keys.filter(req => req.url.includes('OFFLINE_CACHE'));
                if (shellUrls.length > 0) {
                    results.shells = true;
                    console.log(`     └─ ${shellUrls.length} dynamic shells found`);
                }
                
                // Check for static pages
                const staticPages = keys.filter(req => 
                    req.url.includes('/dashboard') || 
                    req.url.includes('/customers') ||
                    req.url.includes('/items') ||
                    req.url.includes('/suppliers')
                );
                if (staticPages.length > 0) {
                    results.staticPages = true;
                    console.log(`     └─ ${staticPages.length} static pages cached`);
                }
            }
        } else {
            console.log('❌ No caches found');
        }
    } catch (error) {
        console.log('❌ Error accessing cache:', error.message);
    }
    console.log('');
    
    // Test 3: IndexedDB
    console.log('📋 Test 3: IndexedDB');
    try {
        const databases = await indexedDB.databases();
        if (databases.length > 0) {
            results.indexedDB = true;
            console.log(`✅ Found ${databases.length} database(s):`);
            databases.forEach(db => {
                console.log(`   - ${db.name} (v${db.version})`);
            });
        } else {
            console.log('❌ No databases found');
        }
    } catch (error) {
        console.log('❌ Error accessing IndexedDB:', error.message);
    }
    console.log('');
    
    // Test 4: Detailed Cache Analysis
    console.log('📋 Test 4: Detailed Cache Analysis');
    try {
        const cacheName = (await caches.keys())[0];
        if (cacheName) {
            const cache = await caches.open(cacheName);
            const keys = await cache.keys();
            
            const analysis = {
                html: keys.filter(req => req.url.includes('.html') || !req.url.includes('.')).length,
                js: keys.filter(req => req.url.includes('.js')).length,
                css: keys.filter(req => req.url.includes('.css')).length,
                images: keys.filter(req => req.url.match(/\.(png|jpg|jpeg|gif|svg|ico)$/)).length,
                other: keys.filter(req => !req.url.match(/\.(html|js|css|png|jpg|jpeg|gif|svg|ico)$/) && req.url.includes('.')).length
            };
            
            console.log('✅ Cache breakdown:');
            console.log(`   - HTML/Pages: ${analysis.html}`);
            console.log(`   - JavaScript: ${analysis.js}`);
            console.log(`   - CSS: ${analysis.css}`);
            console.log(`   - Images: ${analysis.images}`);
            console.log(`   - Other: ${analysis.other}`);
            console.log(`   - Total: ${keys.length}`);
        }
    } catch (error) {
        console.log('❌ Error analyzing cache:', error.message);
    }
    console.log('');
    
    // Final Results
    console.log('═══════════════════════════════════════');
    console.log('📊 FINAL RESULTS');
    console.log('═══════════════════════════════════════');
    
    const allPassed = Object.values(results).every(v => v === true);
    
    console.log(`Service Worker:  ${results.serviceWorker ? '✅' : '❌'}`);
    console.log(`Cache Storage:   ${results.cache ? '✅' : '❌'}`);
    console.log(`IndexedDB:       ${results.indexedDB ? '✅' : '❌'}`);
    console.log(`Dynamic Shells:  ${results.shells ? '✅' : '❌'}`);
    console.log(`Static Pages:    ${results.staticPages ? '✅' : '❌'}`);
    console.log('');
    
    if (allPassed) {
        console.log('🎉 ALL TESTS PASSED!');
        console.log('✅ App is ready for offline use');
    } else {
        console.log('⚠️ SOME TESTS FAILED');
        console.log('❌ App may not work properly offline');
        console.log('');
        console.log('💡 Recommendations:');
        if (!results.serviceWorker) {
            console.log('   - Reload the page to register Service Worker');
        }
        if (!results.cache || !results.shells || !results.staticPages) {
            console.log('   - Complete the initial setup/login process');
            console.log('   - Wait for caching to complete');
        }
        if (!results.indexedDB) {
            console.log('   - Register/login to create local database');
        }
    }
    console.log('═══════════════════════════════════════');
    
    return results;
})();
