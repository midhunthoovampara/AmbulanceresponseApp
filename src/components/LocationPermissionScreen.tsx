import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Linking,
  Platform,
} from 'react-native';
import { requestLocationPermission } from '../utils/permissions';
import Geolocation from '@react-native-community/geolocation';
import NetInfo from '@react-native-community/netinfo';

interface LocationPermissionScreenProps {
  onPermissionsGranted: () => void;
}

const LocationPermissionScreen: React.FC<LocationPermissionScreenProps> = ({
  onPermissionsGranted,
}) => {
  const [checking, setChecking] = useState(false);
  const [hasInternet, setHasInternet] = useState(true);
  const [hasPermission, setHasPermission] = useState(false);
  const [locationEnabled, setLocationEnabled] = useState(false);

  useEffect(() => {
    checkAllPermissions();
    const unsubscribe = NetInfo.addEventListener(state => {
      setHasInternet(state.isConnected ?? false);
    });
    return () => unsubscribe();
  }, []);

  const checkAllPermissions = async () => {
    setChecking(true);

    // Check internet
    const netState = await NetInfo.fetch();
    setHasInternet(netState.isConnected ?? false);

    // Check location permission
    const permGranted = await requestLocationPermission();
    setHasPermission(permGranted);

    // Check if GPS is enabled
    // Check if GPS is enabled - try HIGH then LOW accuracy
    if (permGranted) {
      Geolocation.getCurrentPosition(
        () => {
          console.log('✅ Permission check: HIGH accuracy success');
          setLocationEnabled(true);
          setChecking(false);
          onPermissionsGranted();
        },
        error => {
          console.log('⚠️ Permission check: HIGH accuracy failed, trying LOW');
          // Try LOW accuracy fallback
          Geolocation.getCurrentPosition(
            () => {
              console.log('✅ Permission check: LOW accuracy success');
              setLocationEnabled(true);
              setChecking(false);
              onPermissionsGranted();
            },
            error2 => {
              console.log('❌ Permission check: Both failed');
              if (error2.code === 2) {
                setLocationEnabled(false);
              }
              setChecking(false);
            },
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 10000 },
          );
        },
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 },
      );
    } else {
      setChecking(false);
    }
  };

  const handleEnableLocation = () => {
    if (Platform.OS === 'android') {
      Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
    } else {
      Linking.openURL('app-settings:');
    }
    setTimeout(checkAllPermissions, 1000);
  };

  const handleEnablePermission = async () => {
    const granted = await requestLocationPermission();
    if (granted) {
      checkAllPermissions();
    } else {
      Linking.openSettings();
    }
  };

 // if (checking) {
   // return (
     // <View style={styles.container}>
       // <ActivityIndicator size="large" color="#d32f2f" />
        //<Text style={styles.text}>Checking permissions...</Text>
      //</View>
    //);
  //}

  if (!hasInternet) {
    return (
      <View style={styles.container}>
        <Text style={styles.icon}>📡</Text>
        <Text style={styles.title}>No Internet Connection</Text>
        <Text style={styles.text}>
          Please connect to the internet to use this app
        </Text>
        <TouchableOpacity style={styles.button} onPress={checkAllPermissions}>
          <Text style={styles.buttonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!hasPermission) {
    return (
      <View style={styles.container}>
        <Text style={styles.icon}>📍</Text>
        <Text style={styles.title}>Location Permission Required</Text>
        <Text style={styles.text}>
          This app needs location access to track ambulances and show your
          position
        </Text>
        <TouchableOpacity
          style={styles.button}
          onPress={handleEnablePermission}
        >
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!locationEnabled) {
    return (
      <View style={styles.container}>
        <Text style={styles.icon}>🛰️</Text>
        <Text style={styles.title}>GPS is Disabled</Text>
        <Text style={styles.text}>
          Please enable GPS/Location services to continue
        </Text>
        <TouchableOpacity style={styles.button} onPress={handleEnableLocation}>
          <Text style={styles.buttonText}>Enable GPS</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={checkAllPermissions}
        >
          <Text style={styles.retryButtonText}>Check Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  icon: {
    fontSize: 80,
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
    textAlign: 'center',
  },
  text: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 30,
    paddingHorizontal: 20,
  },
  button: {
    backgroundColor: '#d32f2f',
    paddingHorizontal: 40,
    paddingVertical: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  retryButton: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 40,
    paddingVertical: 12,
    borderRadius: 10,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default LocationPermissionScreen;
