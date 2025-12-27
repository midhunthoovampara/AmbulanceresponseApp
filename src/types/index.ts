export interface Driver {
  uid: string;
  name: string;
  phone: string;
  vehicleNumber: string;
  isActive: boolean;
  profileImage?: string;
}

export interface Location {
  latitude: number;
  longitude: number;
  timestamp: number;
  heading?: number;
  speed?: number;
  destination?: string;
}

export interface DriverLocation extends Location {
  driverId: string;
  driverName: string;
}

export interface User {
  uid: string;
  location?: Location;
  fcmToken?: string;
}

export enum UserRole {
  DRIVER = 'driver',
  USER = 'user'
}
