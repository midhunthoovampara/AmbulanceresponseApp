import Geolocation from '@react-native-community/geolocation';
import BackgroundActions from 'react-native-background-actions';
import { Location } from '../types';
import { FirebaseService } from './firebase';
import { OneSignalService } from './oneSignalService';
import { storage, StorageKeys } from '../utils/storage';

const sleep = (time: number) =>
  new Promise(resolve => setTimeout(() => resolve(true), time));

let currentUserId: string | null = null;
let isCurrentlyDriver = false;

let consecutiveFailures = 0;
let usingLowAccuracy = false;
const MAX_FAILURES_BEFORE_FALLBACK = 2;

// Helper to calculate distance
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371e3; // meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

// Driver background task
const driverBackgroundTask = async (taskDataArguments: any) => {
  const { delay, driverId } = taskDataArguments;
  const notifiedUsers = new Set<string>();

  console.log('🚗 Driver background task started for:', driverId);

  await new Promise(async () => {
    while (BackgroundActions.isRunning()) {
      Geolocation.getCurrentPosition(
        async position => {
          // ✅ SUCCESS - Reset failure counter and switch back to high accuracy if needed
          consecutiveFailures = 0;

          if (usingLowAccuracy) {
            console.log('✅ GPS recovered! Switching back to high accuracy');
            usingLowAccuracy = false;
          }

          const location: Location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            timestamp: position.timestamp,
            heading: position.coords.heading ?? undefined,
            speed: position.coords.speed ?? undefined,
          };

          console.log(
            `📍 Driver location update: ${location.latitude}, ${location.longitude}`,
            usingLowAccuracy ? '(LOW ACCURACY)' : '(HIGH ACCURACY)',
          );

          storage.set(StorageKeys.LOCATION_OK, true);
          storage.delete(StorageKeys.LOCATION_ERROR);
          storage.set(StorageKeys.LAST_LATITUDE, location.latitude);
          storage.set(StorageKeys.LAST_LONGITUDE, location.longitude);
          storage.set(StorageKeys.LAST_LOCATION_TIME, Date.now().toString());

          try {
            await FirebaseService.updateDriverLocation(driverId, location);
            const driverProfile = await FirebaseService.getDriverProfile(
              driverId,
            );
            const driverName = driverProfile?.name || 'Ambulance';
            const usersWithSettings =
              await FirebaseService.getAllUsersWithSettings();

            console.log(`🔍 Checking ${usersWithSettings.length} users...`);

            for (const user of usersWithSettings) {
              if (user.userId === driverId) {
                console.log(`⏭️ Skipping ${user.userId} - this is the driver`);
                continue;
              }

              const distance = calculateDistance(
                location.latitude,
                location.longitude,
                user.latitude,
                user.longitude,
              );

              console.log(
                `📏 Distance to user ${user.userId}: ${Math.round(
                  distance,
                )}m (threshold: ${user.detectionRadius}m)`,
              );

              if (distance <= user.detectionRadius) {
                if (!notifiedUsers.has(user.userId)) {
                  console.log(`🚨 Sending notification to user ${user.userId}`);
                  await OneSignalService.sendAmbulanceAlert(
                    user.userId,
                    driverName,
                    Math.round((distance / 1000) * 10) / 10,
                  );
                  notifiedUsers.add(user.userId);
                }
              } else {
                if (notifiedUsers.has(user.userId)) {
                  notifiedUsers.delete(user.userId);
                  console.log(
                    `✅ User ${user.userId} outside radius, reset notification`,
                  );
                }
              }
            }
          } catch (error) {
            console.log('❌ Error in driver location update:', error);
          }
        },
        error => {
          // ✅ FAILURE - Increment counter and switch to low accuracy if needed
          consecutiveFailures++;
          console.log(
            `❌ Driver location error (attempt ${consecutiveFailures}):`,
            error.code,
            error.message,
          );

          if (
            consecutiveFailures >= MAX_FAILURES_BEFORE_FALLBACK &&
            !usingLowAccuracy
          ) {
            console.log(
              '⚠️ GPS failing repeatedly, switching to LOW ACCURACY mode',
            );
            usingLowAccuracy = true;
          }

          storage.set(StorageKeys.LOCATION_ERROR, true);
          storage.delete(StorageKeys.LOCATION_OK);
        },
        {
          // ✅ ADAPTIVE ACCURACY - Switch based on failure count
          enableHighAccuracy: !usingLowAccuracy,
          timeout: usingLowAccuracy ? 30000 : 20000, // More time for low accuracy
          maximumAge: usingLowAccuracy ? 5000 : 0, // Allow cached location in low accuracy
          distanceFilter: usingLowAccuracy ? 50 : 10, // Bigger filter for low accuracy
        },
      );

      await sleep(delay);
    }
  });
};

// User background task
const userBackgroundTask = async (taskDataArguments: any) => {
  const { delay, userId } = taskDataArguments;

  console.log('👤 User background task started for:', userId);

  await new Promise(async () => {
    while (BackgroundActions.isRunning()) {
      Geolocation.getCurrentPosition(
        async position => {
          // ✅ SUCCESS - Reset failure counter
          consecutiveFailures = 0;

          if (usingLowAccuracy) {
            console.log('✅ GPS recovered! Switching back to high accuracy');
            usingLowAccuracy = false;
          }

          const location: Location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            timestamp: position.timestamp,
          };

          console.log(
            `📍 User location update: ${location.latitude}, ${location.longitude}`,
            usingLowAccuracy ? '(LOW ACCURACY)' : '(HIGH ACCURACY)',
          );

          storage.set(StorageKeys.LOCATION_OK, true);
          storage.delete(StorageKeys.LOCATION_ERROR);
          storage.set(StorageKeys.LAST_LATITUDE, location.latitude);
          storage.set(StorageKeys.LAST_LONGITUDE, location.longitude);
          storage.set(StorageKeys.LAST_LOCATION_TIME, Date.now().toString());

          try {
            await FirebaseService.updateUserLocation(userId, location);
          } catch (error) {
            console.log('❌ Error updating user location:', error);
          }
        },
        error => {
          // ✅ FAILURE - Increment counter and switch to low accuracy
          consecutiveFailures++;
          console.log(
            `❌ User location error (attempt ${consecutiveFailures}):`,
            error.code,
            error.message,
          );

          if (
            consecutiveFailures >= MAX_FAILURES_BEFORE_FALLBACK &&
            !usingLowAccuracy
          ) {
            console.log(
              '⚠️ GPS failing repeatedly, switching to LOW ACCURACY mode',
            );
            usingLowAccuracy = true;
          }

          storage.set(StorageKeys.LOCATION_ERROR, true);
          storage.delete(StorageKeys.LOCATION_OK);
        },
        {
          // ✅ ADAPTIVE ACCURACY
          enableHighAccuracy: !usingLowAccuracy,
          timeout: usingLowAccuracy ? 30000 : 20000,
          maximumAge: usingLowAccuracy ? 5000 : 0,
          distanceFilter: usingLowAccuracy ? 100 : 50,
        },
      );

      await sleep(delay);
    }
  });
};

export const LocationService = {
  startTracking: async (userId: string, isDriver: boolean) => {
    console.log('🎯 Starting tracking for:', userId, 'isDriver:', isDriver);

    currentUserId = userId;
    isCurrentlyDriver = isDriver;

    if (isDriver) {
      await FirebaseService.setDriverActiveStatus(userId, true);

      const options = {
        taskName: 'Ambulance Location Tracking',
        taskTitle: 'Ambulance Active',
        taskDesc: 'Sharing location with nearby users',
        taskIcon: {
          name: 'ic_launcher',
          type: 'mipmap',
        },
        color: '#ff0000',
        linkingURI: 'lifelinenavigator://',
        parameters: {
          delay: 5000,
          driverId: userId,
        },
      };

      try {
        await BackgroundActions.start(driverBackgroundTask, options);
        storage.set(StorageKeys.IS_TRACKING, true);
        console.log('✅ Driver tracking started successfully');
      } catch (error) {
        console.log('❌ Error starting driver tracking:', error);
        throw error;
      }
    } else {
      const options = {
        taskName: 'Location Monitoring',
        taskTitle: 'Monitoring Location',
        taskDesc: 'Tracking ambulances nearby',
        taskIcon: {
          name: 'ic_launcher',
          type: 'mipmap',
        },
        color: '#2196F3',
        linkingURI: 'lifelinenavigator://',
        parameters: {
          delay: 5000,
          userId,
        },
      };

      try {
        await BackgroundActions.start(userBackgroundTask, options);
        console.log('✅ User tracking started successfully');
      } catch (error) {
        console.log('❌ Error starting user tracking:', error);
        throw error;
      }
    }
  },

  stopTracking: async (driverId?: string) => {
    console.log('🛑 Stopping tracking...');

    try {
      await BackgroundActions.stop();
      console.log('✅ Background service stopped');

      if (isCurrentlyDriver) {
        const id = driverId || currentUserId;
        if (id) {
          await FirebaseService.setDriverActiveStatus(id, false);
          await FirebaseService.deleteDriverLocation(id);
          storage.set(StorageKeys.IS_TRACKING, false);
          console.log('✅ Driver status set to INACTIVE and location removed');
        }
      }

      currentUserId = null;
      isCurrentlyDriver = false;

      console.log('✅ Tracking stopped successfully');
    } catch (error) {
      console.log('❌ Error stopping tracking:', error);
      throw error;
    }
  },

  getCurrentLocation: (): Promise<Location> => {
    return new Promise((resolve, reject) => {
      // ✅ Try high accuracy first
      Geolocation.getCurrentPosition(
        position => {
          storage.set(StorageKeys.LOCATION_OK, true);
          storage.delete(StorageKeys.LOCATION_ERROR);
          storage.set(StorageKeys.LAST_LATITUDE, position.coords.latitude);
          storage.set(StorageKeys.LAST_LONGITUDE, position.coords.longitude);
          storage.set(StorageKeys.LAST_LOCATION_TIME, Date.now().toString());
          console.log('📍 Got location (high accuracy)');
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            timestamp: position.timestamp,
          });
        },
        error => {
          // ✅ High accuracy failed, try low accuracy
          console.log('⚠️ High accuracy failed, trying low accuracy...');

          Geolocation.getCurrentPosition(
            position => {
              storage.set(StorageKeys.LOCATION_OK, true);
              storage.delete(StorageKeys.LOCATION_ERROR);
              storage.set(StorageKeys.LAST_LATITUDE, position.coords.latitude);
              storage.set(
                StorageKeys.LAST_LONGITUDE,
                position.coords.longitude,
              );
              storage.set(
                StorageKeys.LAST_LOCATION_TIME,
                Date.now().toString(),
              );
              console.log('📍 Got location (low accuracy fallback)');
              resolve({
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                timestamp: position.timestamp,
              });
            },
            lowAccuracyError => {
              // ✅ Both failed
              console.log('❌ Both high and low accuracy failed');
              storage.set(StorageKeys.LOCATION_ERROR, true);
              storage.delete(StorageKeys.LOCATION_OK);
              reject(lowAccuracyError);
            },
            {
              enableHighAccuracy: false,
              timeout: 30000,
              maximumAge: 10000,
            },
          );
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 5000,
        },
      );
    });
  },

  isTracking: () => {
    return BackgroundActions.isRunning();
  },
};
