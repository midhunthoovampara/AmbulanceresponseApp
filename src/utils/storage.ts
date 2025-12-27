import { MMKV } from 'react-native-mmkv';

export const storage = new MMKV({
  id: 'ambulance-tracker-storage',
  encryptionKey: 'your-encryption-key-here',
});

export const StorageKeys = {
  USER_ID: 'user_id',
  USER_EMAIL: 'user_email',
  IS_DRIVER: 'is_driver',
  IS_TRACKING: 'is_tracking',
  LOCATION_ERROR: 'location_error',
  LOCATION_OK: 'location_ok',
  LAST_LATITUDE: 'last_latitude', // NEW
  LAST_LONGITUDE: 'last_longitude', // NEW
  LAST_LOCATION_TIME: 'last_location_time', // NEW
  DEVICE_ID: 'device_id',
  IS_ADMIN: 'is_admin',
  ADMIN_EMAIL: 'admin_email',
  ADMIN_UID: 'admin_uid',
} as const;

export const setItem = (key: string, value: string | number | boolean) => {
  if (typeof value === 'string') {
    storage.set(key, value);
  } else if (typeof value === 'number') {
    storage.set(key, value);
  } else {
    storage.set(key, value);
  }
};

export const getItem = (key: string): string | number | boolean | undefined => {
  return (
    storage.getString(key) || storage.getNumber(key) || storage.getBoolean(key)
  );
};

export const removeItem = (key: string) => {
  storage.delete(key);
};

export const clearStorage = () => {
  storage.clearAll();
};
