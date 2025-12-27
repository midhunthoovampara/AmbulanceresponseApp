// import React, { useEffect, useRef, useState } from 'react';
// import {
//   View,
//   StyleSheet,
//   Text,
//   TouchableOpacity,
//   Alert,
//   Modal,
//   TextInput,
//   AppState,
//   ActivityIndicator,
// } from 'react-native';
// import SimpleMapView from '../components/SimpleMapView';
// import LocationPermissionScreen from '../components/LocationPermissionScreen';
// import { useLocation } from '../hooks/useLocation';
// import { useDriverTracking } from '../hooks/useDriverTracking';
// import { LocationService } from '../services/locationService';
// import { OneSignalService } from '../services/oneSignalService';
// import { FirebaseService } from '../services/firebase';
// import { storage, StorageKeys } from '../utils/storage';
// import { calculateDistance } from '../utils/distance';
// import DeviceInfo from 'react-native-device-info';

// const UserMapScreen = ({ navigation }: any) => {
//   const [showPermissionScreen, setShowPermissionScreen] = useState(false);
//   const [detectionRadius, setDetectionRadius] = useState('5000');
//   const [tempDetectionRadius, setTempDetectionRadius] = useState('5000');
//   const [settingsVisible, setSettingsVisible] = useState(false);
//   const sessionUnsubscribeRef = useRef<(() => void) | null>(null);
//   const isManualLogoutRef = useRef(false);

//   const { location: userLocation, loading: locationLoading } = useLocation({
//     enableHighAccuracy: true,
//     distanceFilter: 50,
//     interval: 10000,
//   });

//   const { drivers: allDrivers, loading: driversLoading } = useDriverTracking();

//   // Check MMKV location status every 2 seconds
//   useEffect(() => {
//     const interval = setInterval(() => {
//       const hasError = storage.getBoolean(StorageKeys.LOCATION_ERROR);
//       const hasLocationOk = storage.getBoolean(StorageKeys.LOCATION_OK);

//       console.log(
//         '🔍 Location status check - Error:',
//         hasError,
//         'OK:',
//         hasLocationOk,
//       );

//       if (hasError && !hasLocationOk) {
//         console.log('❌ Location error detected, showing permission screen');
//         setShowPermissionScreen(true);
//       } else if (hasLocationOk && !hasError) {
//         console.log('✅ Location OK, hiding permission screen');
//         setShowPermissionScreen(false);
//       }
//     }, 2000);

//     return () => clearInterval(interval);
//   }, []);

//   // Check on app foreground
//   useEffect(() => {
//     const subscription = AppState.addEventListener('change', nextAppState => {
//       if (nextAppState === 'active') {
//         console.log('📱 App active, checking location status...');
//         const hasError = storage.getBoolean(StorageKeys.LOCATION_ERROR);
//         if (hasError) {
//           setShowPermissionScreen(true);
//         }
//       }
//     });
//     return () => subscription.remove();
//   }, []);

//   // Filter drivers
//   const driversWithinRange = userLocation
//     ? allDrivers.filter(driver => {
//         const distanceInMeters = calculateDistance(
//           userLocation.latitude,
//           userLocation.longitude,
//           driver.latitude,
//           driver.longitude,
//         );
//         return distanceInMeters <= parseInt(detectionRadius);
//       })
//     : [];

//   // Load settings
//   useEffect(() => {
//     const loadSettings = async () => {
//       const userId = storage.getString(StorageKeys.USER_ID);
//       if (userId) {
//         const settings = await FirebaseService.getUserSettings(userId);
//         const radiusStr = settings.detectionRadius.toString();
//         setDetectionRadius(radiusStr);
//         setTempDetectionRadius(radiusStr);
//       }
//     };
//     loadSettings();
//   }, []);

//   // ✅ SESSION MONITORING - Firebase listens automatically!
//   useEffect(() => {
//     const uid = storage.getString(StorageKeys.USER_ID);
//     let deviceId = storage.getString('device_id');

//     if (!uid) return;

//     if (!deviceId) {
//       DeviceInfo.getUniqueId().then(id => {
//         storage.set('device_id', id);
//         deviceId = id;
//       });
//     }

//     console.log('📡 Starting session monitoring for user...');
//     console.log('Current Device ID:', deviceId);

//     let hasShownAlert = false;

//     const unsubscribe = FirebaseService.watchSession(
//       uid,
//       deviceId as string,
//       'user',
//       async () => {
//         // ✅ CHECK if manual logout
//         if (isManualLogoutRef.current) {
//           console.log('✅ Manual logout - ignoring session change');
//           return;
//         }

//         if (hasShownAlert) return;
//         hasShownAlert = true;

//         console.log('⚠️ Session conflict detected - auto logout!');

//         Alert.alert(
//           'Session Expired',
//           'You have been logged in on another device.',
//           [
//             {
//               text: 'OK',
//               onPress: async () => {
//                 await LocationService.stopTracking();
//                 storage.clearAll();
//                 navigation.replace('Login');
//               },
//             },
//           ],
//           { cancelable: false },
//         );
//       },
//     );

//     // ✅ Store unsubscribe in ref
//     sessionUnsubscribeRef.current = unsubscribe;

//     return () => {
//       console.log('🔌 Cleaning up session monitoring');
//       unsubscribe();
//     };
//   }, []);

//   // Start tracking
//   useEffect(() => {
//     if (!showPermissionScreen) {
//       const userId = storage.getString(StorageKeys.USER_ID);
//       if (userId) {
//         LocationService.startTracking(userId, false).catch(console.log);
//         OneSignalService.setExternalUserId(userId);
//         OneSignalService.requestLocationPermission();
//       }

//       return () => {
//         LocationService.stopTracking().catch(console.log);
//       };
//     }
//   }, [showPermissionScreen]);

//   const handleSaveSettings = async () => {
//     const radiusNum = parseInt(tempDetectionRadius);
//     if (isNaN(radiusNum) || radiusNum <= 0) {
//       Alert.alert('Error', 'Please enter a valid detection radius');
//       return;
//     }

//     const userId = storage.getString(StorageKeys.USER_ID);
//     if (userId) {
//       try {
//         await FirebaseService.saveUserSettings(userId, radiusNum);
//         setDetectionRadius(tempDetectionRadius);
//         Alert.alert('Success', 'Detection radius updated');
//         setSettingsVisible(false);
//       } catch (error) {
//         Alert.alert('Error', 'Failed to save settings');
//       }
//     }
//   };

//   const handleLogout = async () => {
//     Alert.alert('Logout', 'Are you sure you want to logout?', [
//       { text: 'Cancel', style: 'cancel' },
//       {
//         text: 'Logout',
//         style: 'destructive',
//         onPress: async () => {
//           const uid = storage.getString(StorageKeys.USER_ID);

//           // ✅ SET FLAG FIRST
//           isManualLogoutRef.current = true;

//           // ✅ UNSUBSCRIBE LISTENER FIRST
//           if (sessionUnsubscribeRef.current) {
//             sessionUnsubscribeRef.current();
//             sessionUnsubscribeRef.current = null;
//           }

//           if (uid) {
//             await FirebaseService.deleteSession(uid);
//           }

//           await LocationService.stopTracking();
//           await FirebaseService.signOut();
//           storage.clearAll();
//           navigation.replace('Login');
//         },
//       },
//     ]);
//   };

//   // Show permission screen if location error
//   if (showPermissionScreen) {
//     return (
//       <LocationPermissionScreen
//         onPermissionsGranted={() => {
//           console.log('✅ Permissions granted');
//           storage.delete(StorageKeys.LOCATION_ERROR);
//           storage.set(StorageKeys.LOCATION_OK, true);
//           setShowPermissionScreen(false);
//         }}
//       />
//     );
//   }

//   if (locationLoading && !userLocation) {
//     return (
//       <View style={styles.loading}>
//         <ActivityIndicator size="large" color="#2196F3" />
//         <Text style={styles.loadingText}>Getting your location...</Text>
//       </View>
//     );
//   }

//   const formatDistance = (meters: number) =>
//     meters >= 1000
//       ? `${(meters / 1000).toFixed(2)}km`
//       : `${Math.round(meters)}m`;
//   const formatRadius = (meters: number) =>
//     meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${meters}m`;

//   return (
//     <View style={styles.container}>
//       <SimpleMapView
//         userLocation={userLocation}
//         drivers={driversWithinRange}
//         showCurrentLocationButton={true}
//       />

//       {driversWithinRange.length > 0 && userLocation && (
//         <View style={styles.alertBanner}>
//           <Text style={styles.alertText}>
//             🚑 {driversWithinRange.length} ambulance
//             {driversWithinRange.length > 1 ? 's' : ''} within{' '}
//             {formatRadius(parseInt(detectionRadius))}
//           </Text>
//           {driversWithinRange.map((driver, idx) => {
//             const dist = calculateDistance(
//               userLocation.latitude,
//               userLocation.longitude,
//               driver.latitude,
//               driver.longitude,
//             );
//             return (
//               <Text key={idx} style={styles.driverDistance}>
//                 • {driver.driverName}: {formatDistance(dist)} away
//               </Text>
//             );
//           })}
//         </View>
//       )}

//       {driversWithinRange.length === 0 &&
//         allDrivers.length > 0 &&
//         userLocation && (
//           <View style={styles.noDriversBanner}>
//             <Text style={styles.noDriversText}>
//               {allDrivers.length} ambulance{allDrivers.length > 1 ? 's' : ''}{' '}
//               outside {formatRadius(parseInt(detectionRadius))} range
//             </Text>
//           </View>
//         )}

//       {allDrivers.length === 0 && !driversLoading && (
//         <View style={styles.noDriversBanner}>
//           <Text style={styles.noDriversText}>No active ambulances nearby</Text>
//         </View>
//       )}

//       <TouchableOpacity
//         style={styles.settingsButton}
//         onPress={() => {
//           setTempDetectionRadius(detectionRadius);
//           setSettingsVisible(true);
//         }}
//       >
//         <Text style={styles.settingsButtonText}>⚙️</Text>
//       </TouchableOpacity>

//       <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
//         <Text style={styles.logoutText}>Logout</Text>
//       </TouchableOpacity>

//       <Modal
//         visible={settingsVisible}
//         animationType="slide"
//         transparent
//         onRequestClose={() => setSettingsVisible(false)}
//       >
//         <View style={styles.modalOverlay}>
//           <View style={styles.modalContent}>
//             <Text style={styles.modalTitle}>Detection Settings</Text>
//             <Text style={styles.modalLabel}>Alert Radius (meters)</Text>
//             <TextInput
//               style={styles.modalInput}
//               value={tempDetectionRadius}
//               onChangeText={setTempDetectionRadius}
//               keyboardType="numeric"
//             />
//             <Text style={styles.modalHint}>
//               {parseInt(tempDetectionRadius || '0') >= 1000
//                 ? `≈ ${(parseInt(tempDetectionRadius || '0') / 1000).toFixed(
//                     1,
//                   )} km`
//                 : `${tempDetectionRadius || '0'} meters`}
//             </Text>
//             <View style={styles.presetButtons}>
//               {['500', '2000', '5000', '10000'].map(val => (
//                 <TouchableOpacity
//                   key={val}
//                   style={styles.presetButton}
//                   onPress={() => setTempDetectionRadius(val)}
//                 >
//                   <Text style={styles.presetButtonText}>
//                     {parseInt(val) >= 1000
//                       ? `${parseInt(val) / 1000}km`
//                       : `${val}m`}
//                   </Text>
//                 </TouchableOpacity>
//               ))}
//             </View>
//             <TouchableOpacity
//               style={styles.modalSaveButton}
//               onPress={handleSaveSettings}
//             >
//               <Text style={styles.modalSaveButtonText}>Save</Text>
//             </TouchableOpacity>
//             <TouchableOpacity
//               style={styles.modalCancelButton}
//               onPress={() => setSettingsVisible(false)}
//             >
//               <Text style={styles.modalCancelButtonText}>Cancel</Text>
//             </TouchableOpacity>
//           </View>
//         </View>
//       </Modal>
//     </View>
//   );
// };

// const styles = StyleSheet.create({
//   container: { flex: 1 },
//   loading: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//     backgroundColor: '#f5f5f5',
//   },
//   loadingText: { fontSize: 18, color: '#666' },
//   alertBanner: {
//     position: 'absolute',
//     top: 20,
//     left: 20,
//     right: 20,
//     backgroundColor: '#FF3030',
//     padding: 15,
//     borderRadius: 10,
//     elevation: 5,
//   },
//   alertText: {
//     color: '#FFF',
//     fontSize: 16,
//     fontWeight: 'bold',
//     textAlign: 'center',
//     marginBottom: 8,
//   },
//   driverDistance: { color: '#FFF', fontSize: 13, marginTop: 4, paddingLeft: 5 },
//   noDriversBanner: {
//     position: 'absolute',
//     top: 20,
//     left: 20,
//     right: 20,
//     backgroundColor: '#2196F3',
//     padding: 15,
//     borderRadius: 10,
//     elevation: 5,
//   },
//   noDriversText: {
//     color: '#FFF',
//     fontSize: 14,
//     fontWeight: 'bold',
//     textAlign: 'center',
//   },
//   settingsButton: {
//     position: 'absolute',
//     top: 100,
//     right: 20,
//     width: 50,
//     height: 50,
//     borderRadius: 25,
//     backgroundColor: '#2196F3',
//     justifyContent: 'center',
//     alignItems: 'center',
//     elevation: 5,
//   },
//   settingsButtonText: { fontSize: 24 },
//   logoutButton: {
//     position: 'absolute',
//     bottom: 20,
//     right: 20,
//     backgroundColor: '#666',
//     paddingHorizontal: 20,
//     paddingVertical: 12,
//     borderRadius: 25,
//     elevation: 5,
//   },
//   logoutText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
//   modalOverlay: {
//     flex: 1,
//     backgroundColor: 'rgba(0,0,0,0.5)',
//     justifyContent: 'center',
//     alignItems: 'center',
//   },
//   modalContent: {
//     backgroundColor: '#fff',
//     borderRadius: 15,
//     padding: 20,
//     width: '90%',
//   },
//   modalTitle: {
//     fontSize: 22,
//     fontWeight: 'bold',
//     color: '#d32f2f',
//     marginBottom: 20,
//     textAlign: 'center',
//   },
//   modalLabel: {
//     fontSize: 16,
//     fontWeight: 'bold',
//     color: '#333',
//     marginBottom: 8,
//   },
//   modalInput: {
//     backgroundColor: '#f5f5f5',
//     borderRadius: 10,
//     padding: 15,
//     fontSize: 16,
//     borderWidth: 1,
//     borderColor: '#ddd',
//     marginBottom: 5,
//   },
//   modalHint: {
//     fontSize: 14,
//     color: '#666',
//     marginBottom: 15,
//     fontStyle: 'italic',
//   },
//   presetButtons: {
//     flexDirection: 'row',
//     flexWrap: 'wrap',
//     justifyContent: 'space-between',
//     marginBottom: 20,
//   },
//   presetButton: {
//     width: '48%',
//     backgroundColor: '#2196F3',
//     padding: 12,
//     borderRadius: 10,
//     marginBottom: 10,
//     alignItems: 'center',
//   },
//   presetButtonText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
//   modalSaveButton: {
//     backgroundColor: '#4CAF50',
//     padding: 15,
//     borderRadius: 10,
//     alignItems: 'center',
//     marginBottom: 10,
//   },
//   modalSaveButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
//   modalCancelButton: {
//     backgroundColor: '#999',
//     padding: 15,
//     borderRadius: 10,
//     alignItems: 'center',
//   },
//   modalCancelButtonText: { color: '#fff', fontSize: 16 },
// });

// export default UserMapScreen;

//////////////new map screen with road distance//////////////////////

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  AppState,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import SimpleMapView from '../components/SimpleMapView';
import LocationPermissionScreen from '../components/LocationPermissionScreen';
import { useLocation } from '../hooks/useLocation';
import { useDriverTracking } from '../hooks/useDriverTracking';
import { LocationService } from '../services/locationService';
import { OneSignalService } from '../services/oneSignalService';
import { FirebaseService } from '../services/firebase';
import { storage, StorageKeys } from '../utils/storage';
import { calculateDistance } from '../utils/distance';
import DeviceInfo from 'react-native-device-info';
// ✅ NEW: Import road distance functions
import {
  calculateRoadDistancesForDrivers,
  formatDuration,
} from '../utils/routeDistance';

const UserMapScreen = ({ navigation }: any) => {
  const [showPermissionScreen, setShowPermissionScreen] = useState(false);
  const [detectionRadius, setDetectionRadius] = useState('5000');
  const [tempDetectionRadius, setTempDetectionRadius] = useState('5000');
  const [settingsVisible, setSettingsVisible] = useState(false);
  const sessionUnsubscribeRef = useRef<(() => void) | null>(null);
  const isManualLogoutRef = useRef(false);
  const [isDropdownExpanded, setIsDropdownExpanded] = useState(false);

  // ✅ NEW: Road distance state
  const [roadDistances, setRoadDistances] = useState<
    Map<string, { distance: number; duration: number }>
  >(new Map());
  const [calculatingDistances, setCalculatingDistances] = useState(false);

  const { location: userLocation, loading: locationLoading } = useLocation({
    enableHighAccuracy: true,
    distanceFilter: 50,
    interval: 10000,
  });

  const { drivers: allDrivers, loading: driversLoading } = useDriverTracking();

  // Check MMKV location status every 2 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      const hasError = storage.getBoolean(StorageKeys.LOCATION_ERROR);
      const hasLocationOk = storage.getBoolean(StorageKeys.LOCATION_OK);

      console.log(
        '🔍 Location status check - Error:',
        hasError,
        'OK:',
        hasLocationOk,
      );

      if (hasError && !hasLocationOk) {
        console.log('❌ Location error detected, showing permission screen');
        setShowPermissionScreen(true);
      } else if (hasLocationOk && !hasError) {
        console.log('✅ Location OK, hiding permission screen');
        setShowPermissionScreen(false);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  // Check on app foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'active') {
        console.log('📱 App active, checking location status...');
        const hasError = storage.getBoolean(StorageKeys.LOCATION_ERROR);
        if (hasError) {
          setShowPermissionScreen(true);
        }
      }
    });
    return () => subscription.remove();
  }, []);

  // ✅ NEW: Calculate road distances when user location or drivers change
  useEffect(() => {
    if (userLocation && allDrivers.length > 0) {
      calculateAllRoadDistances();
    }
  }, [userLocation, allDrivers]);

  // ✅ NEW: Function to calculate all road distances
  const calculateAllRoadDistances = async () => {
    if (!userLocation || allDrivers.length === 0) return;

    setCalculatingDistances(true);

    try {
      const distances = await calculateRoadDistancesForDrivers(
        userLocation.latitude,
        userLocation.longitude,
        allDrivers.map(d => ({
          id: d.driverId,
          latitude: d.latitude,
          longitude: d.longitude,
        })),
      );

      setRoadDistances(distances);
      console.log('✅ Road distances calculated:', distances.size);
    } catch (error) {
      console.error('Error calculating road distances:', error);
    } finally {
      setCalculatingDistances(false);
    }
  };

  // ✅ MODIFIED: Filter drivers by ROAD DISTANCE (with fallback)
  const driversWithinRange = userLocation
    ? allDrivers.filter(driver => {
        const roadData = roadDistances.get(driver.driverId);

        if (roadData) {
          // Use road distance if available
          return roadData.distance <= parseInt(detectionRadius);
        } else {
          // Fallback to straight-line distance
          const distanceInMeters = calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            driver.latitude,
            driver.longitude,
          );
          return distanceInMeters <= parseInt(detectionRadius);
        }
      })
    : [];

  // Load settings
  useEffect(() => {
    const loadSettings = async () => {
      const userId = storage.getString(StorageKeys.USER_ID);
      if (userId) {
        const settings = await FirebaseService.getUserSettings(userId);
        const radiusStr = settings.detectionRadius.toString();
        setDetectionRadius(radiusStr);
        setTempDetectionRadius(radiusStr);
      }
    };
    loadSettings();
  }, []);

  // SESSION MONITORING - Firebase listens automatically!
  useEffect(() => {
    const uid = storage.getString(StorageKeys.USER_ID);
    let deviceId = storage.getString('device_id');

    if (!uid) return;

    if (!deviceId) {
      DeviceInfo.getUniqueId().then(id => {
        storage.set('device_id', id);
        deviceId = id;
      });
    }

    console.log('📡 Starting session monitoring for user...');
    console.log('Current Device ID:', deviceId);

    let hasShownAlert = false;

    const unsubscribe = FirebaseService.watchSession(
      uid,
      deviceId as string,
      'user',
      async () => {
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
                await LocationService.stopTracking();
                storage.clearAll();
                navigation.replace('Login');
              },
            },
          ],
          { cancelable: false },
        );
      },
    );

    sessionUnsubscribeRef.current = unsubscribe;

    return () => {
      console.log('🔌 Cleaning up session monitoring');
      unsubscribe();
    };
  }, []);

  // Start tracking
  useEffect(() => {
    if (!showPermissionScreen) {
      const userId = storage.getString(StorageKeys.USER_ID);
      if (userId) {
        LocationService.startTracking(userId, false).catch(console.log);
        OneSignalService.setExternalUserId(userId);
        OneSignalService.requestLocationPermission();
      }

      return () => {
        LocationService.stopTracking().catch(console.log);
      };
    }
  }, [showPermissionScreen]);

  const handleSaveSettings = async () => {
    const radiusNum = parseInt(tempDetectionRadius);
    if (isNaN(radiusNum) || radiusNum <= 0) {
      Alert.alert('Error', 'Please enter a valid detection radius');
      return;
    }

    const userId = storage.getString(StorageKeys.USER_ID);
    if (userId) {
      try {
        await FirebaseService.saveUserSettings(userId, radiusNum);
        setDetectionRadius(tempDetectionRadius);
        Alert.alert('Success', 'Detection radius updated');
        setSettingsVisible(false);
      } catch (error) {
        Alert.alert('Error', 'Failed to save settings');
      }
    }
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          const uid = storage.getString(StorageKeys.USER_ID);

          isManualLogoutRef.current = true;

          if (sessionUnsubscribeRef.current) {
            sessionUnsubscribeRef.current();
            sessionUnsubscribeRef.current = null;
          }

          if (uid) {
            await FirebaseService.deleteSession(uid);
          }

          await LocationService.stopTracking();
          await FirebaseService.signOut();
          storage.clearAll();
          navigation.replace('Login');
        },
      },
    ]);
  };

  if (locationLoading && !userLocation) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text style={styles.loadingText}>Getting your location...</Text>
      </View>
    );
  }

  const formatDistance = (meters: number) =>
    meters >= 1000
      ? `${(meters / 1000).toFixed(2)}km`
      : `${Math.round(meters)}m`;
  const formatRadius = (meters: number) =>
    meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${meters}m`;

  return (
    <View style={styles.container}>
      <SimpleMapView
        userLocation={userLocation}
        drivers={driversWithinRange}
        showCurrentLocationButton={true}
        roadDistances={roadDistances}
      />

      {/* ✅ NEW: Calculating banner */}
      {calculatingDistances && (
        <View style={styles.calculatingBanner}>
          <ActivityIndicator size="small" color="#FFF" />
          <Text style={styles.calculatingText}>Calculating routes...</Text>
        </View>
      )}

      {driversWithinRange.length > 0 && userLocation && (
        <View style={styles.collapsibleBanner}>
          <TouchableOpacity
            style={styles.bannerHeader}
            onPress={() => setIsDropdownExpanded(!isDropdownExpanded)}
            activeOpacity={0.7}
          >
            <Text style={styles.bannerHeaderText}>
              🚑 {driversWithinRange.length} ambulance
              {driversWithinRange.length > 1 ? 's' : ''} within{' '}
              {formatRadius(parseInt(detectionRadius))}
            </Text>
            <Text style={styles.dropdownIcon}>
              {isDropdownExpanded ? '▼' : '▶'}
            </Text>
          </TouchableOpacity>

          {isDropdownExpanded && (
            <ScrollView
              style={styles.dropdownContent}
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={true}
            >
              {driversWithinRange.map((driver, idx) => {
                const roadData = roadDistances.get(driver.driverId);

                let distanceText = '';
                if (roadData) {
                  distanceText = `${formatDistance(
                    roadData.distance,
                  )} away (${formatDuration(roadData.duration)} drive)`;
                } else {
                  const dist = calculateDistance(
                    userLocation.latitude,
                    userLocation.longitude,
                    driver.latitude,
                    driver.longitude,
                  );
                  distanceText = `${formatDistance(dist)} away`;
                }

                return (
                  <View key={idx} style={styles.driverCard}>
                    <Text style={styles.driverName}>
                      🚑 {driver.driverName}
                    </Text>
                    <Text style={styles.driverDetail}>📍 {distanceText}</Text>
                    {driver.destination && driver.destination !== 'Not set' && (
                      <Text style={styles.driverDetail}>
                        🎯 Going to: {driver.destination}
                      </Text>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      )}

      {driversWithinRange.length === 0 &&
        allDrivers.length > 0 &&
        userLocation && (
          <View style={styles.noDriversBanner}>
            <Text style={styles.noDriversText}>
              {allDrivers.length} ambulance{allDrivers.length > 1 ? 's' : ''}{' '}
              outside {formatRadius(parseInt(detectionRadius))} range
            </Text>
          </View>
        )}

      {allDrivers.length === 0 && !driversLoading && (
        <View style={styles.noDriversBanner}>
          <Text style={styles.noDriversText}>No active ambulances nearby</Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.settingsButton}
        onPress={() => {
          setTempDetectionRadius(detectionRadius);
          setSettingsVisible(true);
        }}
      >
        <Text style={styles.settingsButtonText}>⚙️</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>

      <Modal
        visible={settingsVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setSettingsVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Detection Settings</Text>
            <Text style={styles.modalLabel}>Alert Radius (meters)</Text>
            <TextInput
              style={styles.modalInput}
              value={tempDetectionRadius}
              onChangeText={setTempDetectionRadius}
              keyboardType="numeric"
              placeholderTextColor={'#ccc'}
            />
            <Text style={styles.modalHint}>
              {parseInt(tempDetectionRadius || '0') >= 1000
                ? `≈ ${(parseInt(tempDetectionRadius || '0') / 1000).toFixed(
                    1,
                  )} km`
                : `${tempDetectionRadius || '0'} meters`}
            </Text>
            <View style={styles.presetButtons}>
              {['500', '2000', '5000', '10000'].map(val => (
                <TouchableOpacity
                  key={val}
                  style={styles.presetButton}
                  onPress={() => setTempDetectionRadius(val)}
                >
                  <Text style={styles.presetButtonText}>
                    {parseInt(val) >= 1000
                      ? `${parseInt(val) / 1000}km`
                      : `${val}m`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.modalSaveButton}
              onPress={handleSaveSettings}
            >
              <Text style={styles.modalSaveButtonText}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalCancelButton}
              onPress={() => setSettingsVisible(false)}
            >
              <Text style={styles.modalCancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={showPermissionScreen} animationType="slide" transparent>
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
  container: { flex: 1 },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: { fontSize: 18, color: '#666' },
  // ✅ NEW: Calculating banner
  calculatingBanner: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    backgroundColor: '#2196F3',
    padding: 10,
    borderRadius: 10,
    elevation: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calculatingText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  collapsibleBanner: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    backgroundColor: '#FF3030',
    borderRadius: 10,
    elevation: 5,
    maxHeight: 300,
  },
  bannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
  },
  bannerHeaderText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    flex: 1,
  },
  dropdownIcon: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  dropdownContent: {
    maxHeight: 200,
    backgroundColor: '#FFF',
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
  },
  driverCard: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  driverName: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#FF3030',
    marginBottom: 4,
  },
  driverDetail: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },

  noDriversBanner: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 10,
    elevation: 5,
  },
  noDriversText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  settingsButton: {
    position: 'absolute',
    top: 100,
    right: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },
  settingsButtonText: { fontSize: 24 },
  logoutButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: '#666',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    elevation: 5,
  },
  logoutText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    width: '90%',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#d32f2f',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  modalInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    marginBottom: 5,
    color: '#000000',
  },
  modalHint: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
    fontStyle: 'italic',
  },
  presetButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  presetButton: {
    width: '48%',
    backgroundColor: '#2196F3',
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    alignItems: 'center',
  },
  presetButtonText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  modalSaveButton: {
    backgroundColor: '#4CAF50',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  modalSaveButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  modalCancelButton: {
    backgroundColor: '#999',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalCancelButtonText: { color: '#fff', fontSize: 16 },
});

export default UserMapScreen;
