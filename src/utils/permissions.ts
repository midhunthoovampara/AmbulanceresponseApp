import { Platform, PermissionsAndroid, Alert } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

export const requestLocationPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'ios') {
    const status = await Geolocation.requestAuthorization('always');
    return status === 'granted';
  }

  if (Platform.OS === 'android') {
    try {
      const fineLocation = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location Permission',
          message:
            'This app needs access to your location for ambulance tracking',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        },
      );

      if (fineLocation === PermissionsAndroid.RESULTS.GRANTED) {
        // Request background location for Android 10+
        if (Platform.Version >= 29) {
          const backgroundLocation = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION,
            {
              title: 'Background Location Permission',
              message:
                'Allow background location access for continuous tracking',
              buttonNeutral: 'Ask Me Later',
              buttonNegative: 'Cancel',
              buttonPositive: 'OK',
            },
          );
          return backgroundLocation === PermissionsAndroid.RESULTS.GRANTED;
        }
        return true;
      }
    } catch (err) {
      console.log('Location permission error:', err);
    }
  }
  return false;
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  // OneSignal handles notification permissions automatically
  // This function is kept for compatibility but not needed
  return true;
};

export const requestAllPermissions = async (): Promise<boolean> => {
  const locationGranted = await requestLocationPermission();

  if (!locationGranted) {
    Alert.alert(
      'Permissions Required',
      'Please grant location permission for the app to work properly',
    );
    return false;
  }

  // OneSignal will request notification permission when initialized
  return true;
};
