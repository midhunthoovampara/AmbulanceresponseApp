import { useState, useEffect } from 'react';
import { DriverLocation } from '../types';
import { FirebaseService } from '../services/firebase';

export const useDriverTracking = () => {
  const [drivers, setDrivers] = useState<DriverLocation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const startWatching = async () => {
      try {
        console.log('🔍 Starting to watch driver locations...');
        unsubscribe = FirebaseService.watchDriverLocations(driverList => {
          console.log('📍 Received driver list update:', {
            count: driverList.length,
            drivers: driverList.map(d => ({
              id: d.driverId,
              name: d.driverName,
              lat: d.latitude,
              lon: d.longitude,
            })),
          });
          setDrivers(driverList);
          setLoading(false);
        });
      } catch (error) {
        console.log('❌ Error watching drivers:', error);
        setLoading(false);
      }
    };

    startWatching();

    return () => {
      console.log('🛑 Stopping driver location watch');
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  return { drivers, loading };
};
