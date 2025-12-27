import { getApp } from '@react-native-firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
} from '@react-native-firebase/auth';
import {
  getDatabase,
  ref,
  set,
  get,
  onValue,
  serverTimestamp,
  off,
  onDisconnect,
} from '@react-native-firebase/database';
import { Driver, Location, DriverLocation } from '../types';
import DeviceInfo from 'react-native-device-info';

const app = getApp();
const auth = getAuth(app);
const database = getDatabase(app);

// Helper function to calculate distance
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

export const FirebaseService = {
  // Authentication
  signIn: async (email: string, password: string) => {
    return await signInWithEmailAndPassword(auth, email, password);
  },

  signUp: async (email: string, password: string) => {
    return await createUserWithEmailAndPassword(auth, email, password);
  },

  signOut: async () => {
    return await firebaseSignOut(auth);
  },

  getCurrentUser: () => {
    return auth.currentUser;
  },

  // Driver Profile
  createDriverProfile: async (uid: string, driver: Omit<Driver, 'uid'>) => {
    const driverRef = ref(database, `drivers/${uid}`);
    const profileData = {
      ...driver,
      uid,
      createdAt: Date.now(),
    };
    await set(driverRef, profileData);
    console.log('✅ Driver profile saved to database:', profileData);
  },

  getDriverProfile: async (uid: string): Promise<Driver | null> => {
    const driverRef = ref(database, `drivers/${uid}`);
    const snapshot = await get(driverRef);
    return snapshot.exists() ? (snapshot.val() as Driver) : null;
  },

  updateDriverProfile: async (uid: string, updates: Partial<Driver>) => {
    const driverRef = ref(database, `drivers/${uid}`);
    const snapshot = await get(driverRef);
    if (snapshot.exists()) {
      const currentData = snapshot.val();
      await set(driverRef, { ...currentData, ...updates });
    }
  },

  // Driver Status
  setDriverActiveStatus: async (driverId: string, isActive: boolean) => {
    const statusRef = ref(database, `driverStatus/${driverId}`);
    await set(statusRef, {
      isActive,
      timestamp: serverTimestamp(),
    });
    console.log(
      `✅ Driver status updated: ${isActive ? 'ACTIVE' : 'INACTIVE'}`,
    );
  },

  getDriverStatus: async (driverId: string) => {
    const statusRef = ref(database, `driverStatus/${driverId}`);
    const snapshot = await get(statusRef);
    return snapshot.exists() ? snapshot.val() : null;
  },

  // Real-time Location Updates
  updateDriverLocation: async (driverId: string, location: Location) => {
    const locationRef = ref(database, `driverLocations/${driverId}`);
    await set(locationRef, {
      ...location,
      timestamp: serverTimestamp(),
    });
  },

  watchDriverLocations: (callback: (drivers: DriverLocation[]) => void) => {
    const locationsRef = ref(database, 'driverLocations');

    console.log('🔥 Setting up Firebase listener for driver locations');

    const unsubscribe = onValue(
      locationsRef,
      async snapshot => {
        console.log('🔔 Firebase onValue triggered');
        const locations: DriverLocation[] = [];
        const data = snapshot.val();

        console.log('📦 Raw driver locations data:', data);

        if (data) {
          for (const [driverId, location] of Object.entries(data)) {
            console.log(`👤 Checking driver: ${driverId}`);

            const statusRef = ref(database, `driverStatus/${driverId}`);
            const statusSnapshot = await get(statusRef);
            const status = statusSnapshot.val();

            console.log(`📊 Driver ${driverId} status:`, status);

            if (status?.isActive) {
              console.log(
                `✅ Driver ${driverId} is ACTIVE, fetching profile...`,
              );

              const driverRef = ref(database, `drivers/${driverId}`);
              const driverSnapshot = await get(driverRef);
              const driverData = driverSnapshot.val();

              console.log(`👨‍⚕️ Driver ${driverId} profile:`, driverData);

              if (!driverData) {
                console.log(`⚠️ Driver profile not found for ${driverId}`);
              }

              // Get destination from drivers/{driverId}/destination
              const destinationRef = ref(
                database,
                `drivers/${driverId}/destination`,
              );
              const destinationSnapshot = await get(destinationRef);
              const destinationData = destinationSnapshot.val();

              const driverLocation: DriverLocation = {
                ...(location as Location),
                driverId,
                driverName:
                  driverData?.name || `Driver ${driverId.substring(0, 8)}`,
                destination: destinationData?.name || 'Not set', // ADD THIS LINE
              };

              locations.push(driverLocation);
              console.log(`➕ Added driver to list:`, driverLocation);
            } else {
              console.log(`⚠️ Driver ${driverId} is INACTIVE, skipping`);
            }
          }
        } else {
          console.log('⚠️ No driver locations found in database');
        }

        console.log(
          `📋 Final driver list (${locations.length} drivers):`,
          locations,
        );
        callback(locations);
      },
      error => {
        console.log('❌ Firebase listener error:', error);
      },
    );

    return unsubscribe;
  },

  updateUserLocation: async (userId: string, location: Location) => {
    const userLocationRef = ref(database, `userLocations/${userId}`);
    await set(userLocationRef, {
      ...location,
      timestamp: serverTimestamp(),
    });
  },

  // Get nearby users for notifications
  getNearbyUsers: async (
    latitude: number,
    longitude: number,
    radiusInMeters: number,
  ): Promise<string[]> => {
    console.log(
      `🔍 Searching for users within ${radiusInMeters}m of ${latitude}, ${longitude}`,
    );

    const userLocationsRef = ref(database, 'userLocations');
    const snapshot = await get(userLocationsRef);
    const nearbyUsers: string[] = [];

    if (snapshot.exists()) {
      const data = snapshot.val();

      for (const [userId, location] of Object.entries(data)) {
        const userLoc = location as Location;
        const distance = calculateDistance(
          latitude,
          longitude,
          userLoc.latitude,
          userLoc.longitude,
        );

        if (distance <= radiusInMeters) {
          console.log(`👤 User ${userId} is ${Math.round(distance)}m away`);
          nearbyUsers.push(userId);
        }
      }
    }

    console.log(`📊 Found ${nearbyUsers.length} nearby users`);
    return nearbyUsers;
  },

  saveUserOneSignalId: async (userId: string, playerId: string) => {
    const userRef = ref(database, `users/${userId}`);
    const snapshot = await get(userRef);
    const currentData = snapshot.exists() ? snapshot.val() : {};
    await set(userRef, {
      ...currentData,
      oneSignalPlayerId: playerId,
    });
  },

  // Add this method to FirebaseService
  deleteDriverLocation: async (driverId: string) => {
    const locationRef = ref(database, `driverLocations/${driverId}`);
    await set(locationRef, null); // Delete by setting to null
    console.log('✅ Driver location deleted from Firebase');
  },

  // Add these new methods to FirebaseService

  // Save user detection radius
  saveUserSettings: async (userId: string, detectionRadius: number) => {
    const userSettingsRef = ref(database, `userSettings/${userId}`);
    await set(userSettingsRef, {
      detectionRadius,
      timestamp: serverTimestamp(),
    });
    console.log(
      `✅ User ${userId} detection radius saved: ${detectionRadius}m`,
    );
  },

  // Get user detection radius
  getUserSettings: async (userId: string) => {
    const userSettingsRef = ref(database, `userSettings/${userId}`);
    const snapshot = await get(userSettingsRef);
    return snapshot.exists() ? snapshot.val() : { detectionRadius: 5000 };
  },

  // Add to FirebaseService

  // Set user current role (driver or user)
  setUserRole: async (userId: string, role: 'driver' | 'user') => {
    const userRoleRef = ref(database, `userRoles/${userId}`);
    await set(userRoleRef, {
      role,
      timestamp: serverTimestamp(),
    });
    console.log(`✅ User ${userId} role set to: ${role}`);
  },

  // Get user role
  getUserRole: async (userId: string): Promise<'driver' | 'user' | null> => {
    const userRoleRef = ref(database, `userRoles/${userId}`);
    const snapshot = await get(userRoleRef);
    return snapshot.exists() ? snapshot.val().role : null;
  },

  // Get all users with their locations, settings AND roles
  getAllUsersWithSettings: async () => {
    const usersData: Array<{
      userId: string;
      latitude: number;
      longitude: number;
      detectionRadius: number;
      role: 'driver' | 'user';
    }> = [];

    const userLocationsRef = ref(database, 'userLocations');
    const locationsSnapshot = await get(userLocationsRef);

    if (locationsSnapshot.exists()) {
      const locations = locationsSnapshot.val();

      for (const [userId, location] of Object.entries(locations)) {
        const userLoc = location as Location;

        // Get user settings
        const settings = await FirebaseService.getUserSettings(userId);

        // Get user role
        const role = await FirebaseService.getUserRole(userId);

        // Only include users (not drivers)
        if (role === 'user') {
          usersData.push({
            userId,
            latitude: userLoc.latitude,
            longitude: userLoc.longitude,
            detectionRadius: settings.detectionRadius || 5000,
            role,
          });
        } else {
          console.log(`⏭️ Skipping ${userId} - role is '${role}', not a user`);
        }
      }
    }

    return usersData;
  },

  // Add this method to FirebaseService in firebase.ts

  saveDriverDestination: async (
    driverId: string,
    destination: {
      name: string;
      latitude: number;
      longitude: number;
    },
  ) => {
    const driverDestinationRef = ref(
      database,
      `drivers/${driverId}/destination`,
    );
    await set(driverDestinationRef, {
      name: destination.name,
      latitude: destination.latitude,
      longitude: destination.longitude,
      updatedAt: serverTimestamp(),
    });
    console.log('✅ Driver destination saved to Firebase');
  },

  getDriverDestination: async (driverId: string) => {
    const driverDestinationRef = ref(
      database,
      `drivers/${driverId}/destination`,
    );
    const snapshot = await get(driverDestinationRef);

    if (snapshot.exists()) {
      return snapshot.val();
    }
    return null;
  },
  // Add this to FirebaseService
  deleteUserLocation: async (userId: string) => {
    const userLocationRef = ref(database, `userLocations/${userId}`);
    await set(userLocationRef, null); // Delete by setting to null
    console.log(`✅ Deleted userLocation for ${userId}`);
  },

  // Create/Update session when user logs in
  createSession: async (
    userId: string,
    role: 'driver' | 'user',
    deviceId: string,
  ) => {
    const sessionRef = ref(database, `sessions/${userId}`);
    await set(sessionRef, {
      role,
      deviceId,
      loginTime: serverTimestamp(),
      lastActive: serverTimestamp(),
    });

    console.log(`✅ Session created: ${role} on device ${deviceId}`);
  },

  // Get current active session
  getActiveSession: async (userId: string) => {
    const sessionRef = ref(database, `sessions/${userId}`);
    const snapshot = await get(sessionRef);
    return snapshot.exists() ? snapshot.val() : null;
  },

  // Delete session on logout
  deleteSession: async (userId: string) => {
    const sessionRef = ref(database, `sessions/${userId}`);
    await set(sessionRef, null);
    console.log(`✅ Session deleted for user ${userId}`);
  },

  // Real-time listener for session changes (Firebase does this automatically!)
  watchSession: (
    userId: string,
    currentDeviceId: string,
    currentRole: 'driver' | 'user',
    onKickedOut: () => void,
  ) => {
    const sessionRef = ref(database, `sessions/${userId}`);

    let isManualLogout = false; // Flag to prevent alert on manual logout

    const unsubscribe = onValue(sessionRef, snapshot => {
      if (!snapshot.exists()) {
        // Session deleted
        if (!isManualLogout) {
          console.log('⚠️ Session deleted remotely');
          onKickedOut();
        }
        return;
      }

      const session = snapshot.val();

      // Check if device changed (another device logged in)
      if (session.deviceId !== currentDeviceId) {
        console.log('⚠️ Another device logged in - kicking out this device');
        onKickedOut();
        return;
      }

      // Check if role changed
      if (session.role !== currentRole) {
        console.log('⚠️ Role changed - kicking out');
        onKickedOut();
        return;
      }
    });

    return () => {
      isManualLogout = true; // Set flag before cleaning up
      unsubscribe();
    };
  },

  // Update last active timestamp
  updateLastActive: async (userId: string) => {
    const sessionRef = ref(database, `sessions/${userId}/lastActive`);
    await set(sessionRef, serverTimestamp());
  },

  createDriverApplication: async (
    userId: string,
    applicationData: {
      name: string;
      email: string;
      phone: string;
      licenseNumber: string;
      vehicleNumber: string;
      status: string;
      appliedAt: number;
    },
  ) => {
    const appRef = ref(database, `driverApplications/${userId}`);
    await set(appRef, applicationData);
    console.log(`✅ Driver application created for ${userId}`);
  },

  // Get driver approval status
  getDriverApprovalStatus: async (userId: string) => {
    const appRef = ref(database, `driverApplications/${userId}`);
    const snapshot = await get(appRef);
    return snapshot.exists() ? snapshot.val() : null;
  },

  // Get all driver applications (admin only)
  getAllDriverApplications: async () => {
    const appsRef = ref(database, 'driverApplications');
    const snapshot = await get(appsRef);
    if (!snapshot.exists()) return [];

    const apps: any[] = [];
    snapshot.forEach(child => {
      const appData = child.val();
      // ✅ Filter out deleted applications
      if (!appData.deleted) {
        apps.push({
          uid: child.key,
          ...appData,
        });
      }
    });
    return apps;
  },

  // Approve driver (admin only)
  approveDriver: async (userId: string, driverData: any) => {
    // Update application status
    const appRef = ref(database, `driverApplications/${userId}/status`);
    await set(appRef, 'approved');

    // Create driver profile
    await FirebaseService.createDriverProfile(userId, {
      name: driverData.name,
      email: driverData.email,
      phone: driverData.phone,
      vehicleNumber: driverData.vehicleNumber,
      licenseNumber: driverData.licenseNumber,
    });

    console.log(`✅ Driver ${userId} approved`);
  },

  // Reject driver (admin only)
  rejectDriver: async (userId: string, reason: string) => {
    const appRef = ref(database, `driverApplications/${userId}`);
    await set(appRef, {
      ...(await get(appRef)).val(),
      status: 'rejected',
      rejectionReason: reason,
      rejectedAt: Date.now(),
    });
    console.log(`✅ Driver ${userId} rejected`);
  },
  checkIfAdmin: async (email: string): Promise<boolean> => {
    try {
      const adminRef = ref(database, `adminUsers/${email.replace(/\./g, ',')}`);
      const snapshot = await get(adminRef);
      return snapshot.exists() && snapshot.val() === true;
    } catch (error) {
      console.error('Error checking admin status:', error);
      return false;
    }
  },

  // Delete driver application (admin only) - hides from dashboard but keeps in database
  deleteDriverApplication: async (userId: string) => {
    const appRef = ref(database, `driverApplications/${userId}`);
    const snapshot = await get(appRef);

    if (snapshot.exists()) {
      const currentData = snapshot.val();
      await set(appRef, {
        ...currentData,
        deleted: true,
        deletedAt: Date.now(),
      });
      console.log(`✅ Driver application ${userId} marked as deleted`);
    }
  },
};
