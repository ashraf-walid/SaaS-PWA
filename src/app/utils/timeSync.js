/**
 * Utility to check if the device clock is significantly different from world time.
 * Helps prevent issues with metadata and synchronization.
 */

export async function checkTimeSkew() {
    const TIME_APIS = [
        'https://worldtimeapi.org/api/timezone/Etc/UTC',
        'https://timeapi.io/api/Time/current/zone?timeZone=UTC'
    ];

    for (const apiUrl of TIME_APIS) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000); // 4 second timeout per try

        try {
            const startTime = Date.now();
            const response = await fetch(apiUrl, {
                method: 'GET',
                cache: 'no-store',
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            if (!response.ok) continue;

            const data = await response.json();

            // Handle different API response formats
            let serverTime;
            if (data.utc_datetime) { // worldtimeapi format
                serverTime = new Date(data.utc_datetime).getTime();
            } else if (data.dateTime) { // timeapi.io format
                serverTime = new Date(data.dateTime + 'Z').getTime();
            } else {
                continue;
            }

            const endTime = Date.now();
            const estimatedLatency = (endTime - startTime) / 2;
            const adjustedLocalTime = endTime - estimatedLatency;

            const diffMs = Math.abs(serverTime - adjustedLocalTime);
            const diffMinutes = diffMs / (1000 * 60);

            return {
                isSkewed: diffMinutes > 2,
                diffMinutes: Math.round(diffMinutes),
                serverTime,
                localTime: adjustedLocalTime
            };
        } catch (error) {
            clearTimeout(timeoutId);
            if (process.env.NODE_ENV === 'development') {
                console.warn(`Time check failed for ${apiUrl}:`, error.message);
            }
            continue; // Try next API
        }
    }

    // If all APIs fail
    return { isSkewed: false, error: "Verification skipped" };
}
