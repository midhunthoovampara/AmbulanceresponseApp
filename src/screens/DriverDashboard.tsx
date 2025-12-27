import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  AppState,
  ActivityIndicator,
  Modal,
} from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { LocationService } from '../services/locationService';
import { FirebaseService } from '../services/firebase';
import { storage, StorageKeys } from '../utils/storage';
import DriverSettingsModal from '../components/DriverSettingsModal';
import LocationPermissionScreen from '../components/LocationPermissionScreen';
import { OneSignal } from 'react-native-onesignal';
import DeviceInfo from 'react-native-device-info';

const DriverDashboard = ({ navigation }: any) => {
  const [isTracking, setIsTracking] = useState(false);
  const [driverName, setDriverName] = useState('Driver');
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [destination, setDestination] = useState('Not set');
  const [showPermissionScreen, setShowPermissionScreen] = useState(false);
  const [isRestoringState, setIsRestoringState] = useState(true);
  const sessionUnsubscribeRef = useRef<(() => void) | null>(null);
  const isManualLogoutRef = useRef(false);

  useEffect(() => {
    cleanupDriverFromUserLocations();
    loadDriverData();
    loadSettings();
    checkAndRestoreTrackingState();
    checkLocationStatus();
  }, []);

  const cleanupDriverFromUserLocations = async () => {
    const uid = storage.getString(StorageKeys.USER_ID);
    if (uid) {
      try {
        console.log('🧹 Cleaning up driver from userLocations...');
        await FirebaseService.deleteUserLocation(uid);
        OneSignal.logout();
        console.log('✅ Driver removed from userLocations');
      } catch (error) {
        console.log('❌ Error cleaning up userLocation:', error);
      }
    }
  };

  // Check location status every 3 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      checkLocationStatus();
    }, 3000);

    return () => clearInterval(interval);
  }, [isTracking]);

  // Check MMKV location status every 2 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      const hasError = storage.getBoolean(StorageKeys.LOCATION_ERROR);
      const hasLocationOk = storage.getBoolean(StorageKeys.LOCATION_OK);

      if (hasError && !hasLocationOk) {
        console.log('❌ Location error detected - showing warning');
        setShowPermissionScreen(true);
        setSettingsVisible(false);
        // DON'T auto-stop tracking - just warn the driver
      } else if (hasLocationOk && !hasError) {
        console.log('✅ Location OK');
        setShowPermissionScreen(false);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  // Check on app foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'active') {
        console.log('📱 App active, checking states...');
        checkAndRestoreTrackingState();
        checkLocationStatus();
      }
    });
    return () => subscription.remove();
  }, []);

  // ✅ SESSION MONITORING - Firebase listens automatically!
  useEffect(() => {
    const uid = storage.getString(StorageKeys.USER_ID);
    let deviceId = storage.getString('device_id');

    if (!uid) return;

    // Get device ID if not stored
    if (!deviceId) {
      DeviceInfo.getUniqueId().then(id => {
        storage.set('device_id', id);
        deviceId = id;
      });
    }

    console.log('📡 Starting session monitoring for driver...');
    console.log('Current Device ID:', deviceId);

    let hasShownAlert = false; // Prevent multiple alerts

    const unsubscribe = FirebaseService.watchSession(
      uid,
      deviceId as string,
      'driver',
      async () => {
        // ✅ CHECK if this is manual logout - if so, ignore
        if (isManualLogoutRef.current) {
          console.log('✅ Manual logout - ignoring session change');
          return;
        }

        if (hasShownAlert) return;
        hasShownAlert = true;

        console.log('⚠️ Session conflict detected - auto logout!');

        Alert.alert(
          'Session Expired',
          'You have been logged in on another device.',
          [
            {
              text: 'OK',
              onPress: async () => {
                // Stop tracking if active
                if (isTracking) {
                  await LocationService.stopTracking(uid);
                  storage.set(StorageKeys.IS_TRACKING, false);
                }

                // Clear storage and navigate
                storage.clearAll();
                navigation.replace('Login');
              },
            },
          ],
          { cancelable: false },
        );
      },
    );

    // ✅ Store unsubscribe function in ref
    sessionUnsubscribeRef.current = unsubscribe;

    return () => {
      console.log('🔌 Cleaning up session monitoring');
      unsubscribe();
    };
  }, []);

  const checkLocationStatus = () => {
    Geolocation.getCurrentPosition(
      position => {
        storage.set(StorageKeys.LOCATION_OK, true);
        storage.delete(StorageKeys.LOCATION_ERROR);
        setShowPermissionScreen(false);
      },
      error => {
        // Try low accuracy fallback
        Geolocation.getCurrentPosition(
          position => {
            storage.set(StorageKeys.LOCATION_OK, true);
            storage.delete(StorageKeys.LOCATION_ERROR);
            setShowPermissionScreen(false);
          },
          error2 => {
            storage.set(StorageKeys.LOCATION_ERROR, true);
            storage.delete(StorageKeys.LOCATION_OK);
            setShowPermissionScreen(true);
            setSettingsVisible(false);
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
        );
      },
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 },
    );
  };

  const checkAndRestoreTrackingState = async () => {
    const userId = storage.getString(StorageKeys.USER_ID);
    if (!userId) {
      setIsRestoringState(false);
      return;
    }

    try {
      console.log('🔍 Checking driver tracking state...');

      // Check Firebase status
      const firebaseStatus = await FirebaseService.getDriverStatus(userId);
      const isActiveInFirebase = firebaseStatus?.isActive || false;

      // Check if background service is actually running
      const isServiceRunning = await LocationService.isTracking();

      // Check MMKV storage
      const isTrackingInStorage =
        storage.getBoolean(StorageKeys.IS_TRACKING) || false;

      console.log('📊 Tracking state:', {
        firebase: isActiveInFirebase,
        service: isServiceRunning,
        storage: isTrackingInStorage,
      });

      // Sync states
      if (isActiveInFirebase && !isServiceRunning) {
        // Firebase says active but service not running - restart service
        console.log('🔄 Restarting tracking service...');
        await LocationService.startTracking(userId, true);
        setIsTracking(true);
        storage.set(StorageKeys.IS_TRACKING, true);
        Alert.alert('Tracking Resumed', 'Location sharing has been resumed');
      } else if (!isActiveInFirebase && isServiceRunning) {
        // Service running but Firebase says inactive - stop service
        console.log('🛑 Stopping orphaned tracking service...');
        await LocationService.stopTracking(userId);
        setIsTracking(false);
        storage.set(StorageKeys.IS_TRACKING, false);
      } else {
        // States are in sync
        setIsTracking(isActiveInFirebase);
        storage.set(StorageKeys.IS_TRACKING, isActiveInFirebase);
      }
    } catch (error) {
      console.log('❌ Error restoring tracking state:', error);
    } finally {
      setIsRestoringState(false);
    }
  };

  const loadDriverData = async () => {
    const uid = storage.getString(StorageKeys.USER_ID);
    if (uid) {
      const driver = await FirebaseService.getDriverProfile(uid);
      if (driver) setDriverName(driver.name);
    }
  };

  const loadSettings = () => {
    const dest = storage.getString('driver_destination') || 'Not set';
    setDestination(dest);
  };

  const handleToggleTracking = async () => {
    const hasError = storage.getBoolean(StorageKeys.LOCATION_ERROR);
    if (hasError && !isTracking) {
      Alert.alert('Location Error', 'Please enable location services first');
      setShowPermissionScreen(true);
      return;
    }

    const uid = storage.getString(StorageKeys.USER_ID);
    if (!uid) return;

    if (!isTracking) {
      Alert.alert('Start Tracking', 'Begin sharing your location with users?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Start',
          onPress: async () => {
            try {
              await LocationService.startTracking(uid, true);
              setIsTracking(true);
              storage.set(StorageKeys.IS_TRACKING, true);
              Alert.alert('Success', 'Location tracking started');
            } catch (error) {
              Alert.alert('Error', 'Failed to start tracking');
            }
          },
        },
      ]);
    } else {
      try {
        await LocationService.stopTracking(uid);
        setIsTracking(false);
        storage.set(StorageKeys.IS_TRACKING, false);
        Alert.alert('Success', 'Location tracking stopped');
      } catch (error) {
        Alert.alert('Error', 'Failed to stop tracking');
      }
    }
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Stop tracking and logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          const uid = storage.getString(StorageKeys.USER_ID);

          // ✅ SET FLAG BEFORE ANY FIREBASE OPERATIONS
          isManualLogoutRef.current = true;

          // ✅ UNSUBSCRIBE LISTENER FIRST (prevents alert from showing)
          if (sessionUnsubscribeRef.current) {
            sessionUnsubscribeRef.current();
            sessionUnsubscribeRef.current = null;
          }

          if (uid) {
            if (isTracking) {
              await LocationService.stopTracking(uid);
            }

            // Now delete session (listener already off, no alert will show)
            await FirebaseService.deleteSession(uid);
          }

          await FirebaseService.signOut();
          storage.clearAll();
          navigation.replace('Login');
        },
      },
    ]);
  };

  if (isRestoringState) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#FF9800" />
        <Text style={styles.loadingText}>Checking tracking status...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome, {driverName}</Text>

      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>Status:</Text>
        <Text
          style={[
            styles.statusText,
            { color: isTracking ? '#4CAF50' : '#9E9E9E' },
          ]}
        >
          {isTracking ? '🟢 ACTIVE' : '⚪ INACTIVE'}
        </Text>

        {/* Warning badge if GPS is off but tracking is active */}
        {isTracking && showPermissionScreen && (
          <View style={styles.warningBadge}>
            <Text style={styles.warningText}>
              ⚠️ GPS signal lost - Please enable location
            </Text>
          </View>
        )}
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoLabel}>📍 Destination:</Text>
        <Text style={styles.infoText}>{destination}</Text>
      </View>

      <TouchableOpacity
        style={styles.settingsButton}
        onPress={() => setSettingsVisible(true)}
      >
        <Text style={styles.buttonText}>⚙️ Settings</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.trackingButton,
          { backgroundColor: isTracking ? '#f44336' : '#4CAF50' },
        ]}
        onPress={handleToggleTracking}
      >
        <Text style={styles.buttonText}>
          {isTracking ? '⏸ Stop Tracking' : '▶ Start Tracking'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.buttonText}>Logout</Text>
      </TouchableOpacity>

      <DriverSettingsModal
        visible={settingsVisible && !showPermissionScreen}
        onClose={() => {
          setSettingsVisible(false);
          loadSettings();
        }}
        onSave={() => {
          loadDriverData();
          loadSettings();
        }}
      />
      <Modal
        visible={showPermissionScreen && !isTracking}
        animationType="slide"
        transparent
      >
        <LocationPermissionScreen
          onPermissionsGranted={() => {
            console.log('✅ Permissions granted');
            storage.delete(StorageKeys.LOCATION_ERROR);
            storage.set(StorageKeys.LOCATION_OK, true);
            setShowPermissionScreen(false);
          }}
        />
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#f5f5f5' },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: { fontSize: 18, color: '#666' },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 20,
    color: '#d32f2f',
  },
  statusCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 15,
    marginBottom: 20,
    elevation: 3,
  },
  statusLabel: { fontSize: 16, color: '#666', marginBottom: 5 },
  statusText: { fontSize: 24, fontWeight: 'bold' },
  warningBadge: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#FFF3CD',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#FFC107',
  },
  warningText: {
    fontSize: 12,
    color: '#856404',
    fontWeight: 'bold',
  },
  infoCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 15,
    marginBottom: 20,
    elevation: 3,
  },
  infoLabel: { fontSize: 14, color: '#666', marginTop: 10, marginBottom: 5 },
  infoText: { fontSize: 16, color: '#333', fontWeight: '500' },
  settingsButton: {
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  trackingButton: {
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  logoutButton: {
    backgroundColor: '#666',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
});

export default DriverDashboard;
