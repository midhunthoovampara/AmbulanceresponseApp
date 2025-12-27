import { useState, useEffect, useRef } from 'react';
import { Location } from '../types';
import { storage, StorageKeys } from '../utils/storage';

interface UseLocationOptions {
  enableHighAccuracy?: boolean;
  distanceFilter?: number;
  interval?: number;
}

export const useLocation = (options: UseLocationOptions = {}) => {
  const [location, setLocation] = useState<Location | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Read from MMKV storage every 1 second
    const interval = setInterval(() => {
      const latitude = storage.getNumber(StorageKeys.LAST_LATITUDE);
      const longitude = storage.getNumber(StorageKeys.LAST_LONGITUDE);
      const timestamp = storage.getString(StorageKeys.LAST_LOCATION_TIME);
      const hasError = storage.getBoolean(StorageKeys.LOCATION_ERROR);

      if (latitude && longitude && timestamp) {
        setLocation({
          latitude,
          longitude,
          timestamp: parseInt(timestamp),
        });
        setLoading(false);
        setError(null);
      } else if (hasError) {
        setError('Location unavailable');
        setLoading(false);
      }
    }, 1000); // Check every second

    return () => clearInterval(interval);
  }, []);

  return { location, loading, error };
};
