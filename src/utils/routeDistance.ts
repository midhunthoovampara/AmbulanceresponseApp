import axios from 'axios';

// ✅ Cache to prevent duplicate API calls
const routeCache = new Map<
  string,
  { distance: number; duration: number; timestamp: number }
>();
const CACHE_DURATION = 60000; // 1 minute cache

// ✅ Rate limiting
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 200; // 200ms between requests

// ✅ Using OSRM (FREE - No API Key Needed) with retry logic
export const calculateRoadDistance = async (
  userLat: number,
  userLon: number,
  driverLat: number,
  driverLon: number,
  retries = 2, // Retry up to 2 times
): Promise<{ distance: number; duration: number } | null> => {
  try {
    // ✅ Check cache first
    const cacheKey = `${userLat.toFixed(4)},${userLon.toFixed(
      4,
    )}-${driverLat.toFixed(4)},${driverLon.toFixed(4)}`;
    const cached = routeCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.log('💾 Using cached road distance');
      return { distance: cached.distance, duration: cached.duration };
    }

    // ✅ Rate limiting - wait if needed
    const now = Date.now();
    const timeSinceLastRequest = now - lastRequestTime;
    if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
      await new Promise(resolve =>
        setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest),
      );
    }
    lastRequestTime = Date.now();

    const url = `https://router.project-osrm.org/route/v1/driving/${userLon},${userLat};${driverLon},${driverLat}?overview=false`;

    const response = await axios.get(url, {
      timeout: 8000, // Increased timeout
      headers: {
        'User-Agent': 'LifeLineNavigator/1.0',
      },
    });

    if (response.data.code === 'Ok' && response.data.routes.length > 0) {
      const route = response.data.routes[0];

      const result = {
        distance: route.distance,
        duration: route.duration,
      };

      // ✅ Cache the result
      routeCache.set(cacheKey, {
        ...result,
        timestamp: Date.now(),
      });

      console.log(
        '🚗 Road distance calculated:',
        `Distance: ${route.distance}m, Duration: ${route.duration}s`,
      );

      return result;
    }

    console.warn('⚠️ No route found in OSRM response');
    return null;
  } catch (error: any) {
    // ✅ Retry on network error
    if (
      retries > 0 &&
      (error.code === 'ECONNABORTED' || error.message.includes('Network Error'))
    ) {
      console.log(
        `🔄 Retrying road distance calculation... (${retries} attempts left)`,
      );
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second before retry
      return calculateRoadDistance(
        userLat,
        userLon,
        driverLat,
        driverLon,
        retries - 1,
      );
    }

    console.error(
      '❌ Error calculating road distance:',
      error.message || error,
    );
    return null;
  }
};

// ✅ Batch calculate distances for multiple drivers with sequential processing
export const calculateRoadDistancesForDrivers = async (
  userLat: number,
  userLon: number,
  drivers: Array<{ id: string; latitude: number; longitude: number }>,
): Promise<Map<string, { distance: number; duration: number }>> => {
  const results = new Map();

  // ✅ Process sequentially to avoid rate limiting (changed from Promise.all)
  for (const driver of drivers) {
    const routeData = await calculateRoadDistance(
      userLat,
      userLon,
      driver.latitude,
      driver.longitude,
    );

    if (routeData) {
      results.set(driver.id, routeData);
    }
  }

  return results;
};

// ✅ Clear old cache entries
export const clearOldCache = () => {
  const now = Date.now();
  for (const [key, value] of routeCache.entries()) {
    if (now - value.timestamp > CACHE_DURATION) {
      routeCache.delete(key);
    }
  }
};

// ✅ Format duration for display
export const formatDuration = (seconds: number): string => {
  if (seconds >= 3600) {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${mins}m`;
  } else if (seconds >= 60) {
    const mins = Math.floor(seconds / 60);
    return `${mins} min`;
  }
  return `${Math.round(seconds)} sec`;
};
