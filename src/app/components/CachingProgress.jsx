'use client';

import { useEffect, useState } from 'react';
import Icons from '@/components/Icons';
import { useTranslations } from 'next-intl';

/**
 * CachingProgress Component
 * Shows real-time progress of application caching for offline use
 */
export default function CachingProgress({ onComplete }) {
  const t = useTranslations('Common');
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('Initializing...');
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    // Listen for cache completion from Service Worker
    const handleMessage = (event) => {
      if (event.data && event.data.type === 'CACHE_COMPLETE') {
        const { cached, failed } = event.data.result;
        setProgress(100);
        setMessage(`Cached ${cached} pages successfully`);
        setIsComplete(true);

        setTimeout(() => {
          if (onComplete) onComplete({ cached, failed });
        }, 1500);
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleMessage);
    }

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleMessage);
      }
    };
  }, [onComplete]);

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl p-8 max-w-md w-full mx-4">
        <div className="flex flex-col items-center gap-6">
          {/* Icon */}
          <div className="relative">
            {isComplete ? (
              <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
                <Icons.Check className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
            ) : (
              <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                <Icons.Download className="w-8 h-8 text-blue-600 dark:text-blue-400 animate-pulse" />
              </div>
            )}
          </div>

          {/* Title */}
          <div className="text-center">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
              {isComplete ? t('cachingComplete') || 'Ready for Offline Use' : t('preparingOffline') || 'Preparing Offline Mode'}
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {message}
            </p>
          </div>

          {/* Progress Bar */}
          <div className="w-full">
            <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${isComplete
                    ? 'bg-green-500'
                    : 'bg-blue-500 animate-pulse'
                  }`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex justify-between mt-2 text-xs text-gray-500 dark:text-gray-400">
              <span>{progress}%</span>
              <span>{isComplete ? t('complete') || 'Complete' : t('inProgress') || 'In Progress'}</span>
            </div>
          </div>

          {/* Info */}
          {!isComplete && (
            <p className="text-xs text-center text-gray-500 dark:text-gray-400">
              {t('cachingInfo') || 'This ensures the app works without internet connection'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
