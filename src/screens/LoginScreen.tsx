import React, { useState } from 'react';
import { View, KeyboardAvoidingView, Platform, ScrollView, Alert, Keyboard, StyleSheet } from 'react-native';
import {
  TextInput,
  Button,
  Card,
  Title,
  ActivityIndicator,
  Text,
  Switch,
} from 'react-native-paper';
import { FirebaseService } from '../services/firebase';
import { storage, StorageKeys } from '../utils/storage';
import { requestLocationPermission } from '../utils/permissions';
import DeviceInfo from 'react-native-device-info';
import { SafeAreaView } from 'react-native-safe-area-context';

const LoginScreen = ({ navigation }: any) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isDriver, setIsDriver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false);

  const [driverName, setDriverName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');

  const extractNameFromEmail = (email: string): string => {
    const username = email.split('@')[0];
    return username
      .split(/[._-]/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const clearDriverFields = () => {
    setDriverName('');
    setPhoneNumber('');
    setLicenseNumber('');
    setVehicleNumber('');
  };

  const clearAllFields = () => {
    setEmail('');
    setPassword('');
    clearDriverFields();
  };

  const handlePhoneChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (cleaned.length <= 10) {
      setPhoneNumber(cleaned);
    }
  };

  const handleAuth = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter email and password');
      return;
    }

    if (isRegister && isDriver) {
      if (!driverName || !phoneNumber || !licenseNumber || !vehicleNumber) {
        Alert.alert(
          'Error',
          'Please fill all driver details: Name, Phone, License, and Vehicle Number',
        );
        return;
      }

      if (phoneNumber.length !== 10) {
        Alert.alert('Error', 'Phone number must be exactly 10 digits');
        return;
      }
    }

    Keyboard.dismiss();
    setLoading(true);

    try {
      const hasPermission = await requestLocationPermission();
      if (!hasPermission) {
        Alert.alert('Permission Required', 'Location permission is required');
        setLoading(false);
        return;
      }

      let userCredential;

      if (isRegister) {
        try {
          const existingUser = await FirebaseService.signIn(email, password);
          const uid = existingUser.user.uid;

          if (isDriver) {
            const driverStatus = await FirebaseService.getDriverApprovalStatus(
              uid,
            );

            if (driverStatus) {
              await FirebaseService.signOut();
              setLoading(false);

              if (driverStatus.status === 'pending') {
                Alert.alert(
                  'Application Already Exists',
                  'You already have a pending driver application. Please wait for admin approval.',
                  [{ text: 'OK' }],
                );
              } else if (driverStatus.status === 'approved') {
                Alert.alert(
                  'Already a Driver',
                  'You are already an approved driver. Please login as a driver.',
                  [{ text: 'OK' }],
                );
              } else if (driverStatus.status === 'rejected') {
                Alert.alert(
                  'Application Rejected',
                  `Your previous driver application was rejected. Reason: ${
                    driverStatus.rejectionReason || 'Not specified'
                  }. Please contact admin.`,
                  [{ text: 'OK' }],
                );
              }
              return;
            }

            await FirebaseService.createDriverApplication(uid, {
              name: driverName,
              email,
              phone: phoneNumber,
              licenseNumber: licenseNumber.toUpperCase(),
              vehicleNumber: vehicleNumber.toUpperCase(),
              status: 'pending',
              appliedAt: Date.now(),
            });

            await FirebaseService.signOut();
            setLoading(false);

            Alert.alert(
              'Application Submitted',
              'Your driver application has been submitted. You can login as a user while waiting for approval.',
              [
                {
                  text: 'OK',
                  onPress: () => {
                    setIsRegister(false);
                    clearAllFields();
                  },
                },
              ],
            );
            return;
          } else {
            await FirebaseService.signOut();
            setLoading(false);
            Alert.alert(
              'Account Already Exists',
              'This email is already registered. Please login instead.',
              [{ text: 'OK' }],
            );
            return;
          }
        } catch (error: any) {
          if (
            error.code === 'auth/wrong-password' ||
            error.code === 'auth/user-not-found'
          ) {
            userCredential = await FirebaseService.signUp(email, password);
            const uid = userCredential.user.uid;

            if (isDriver) {
              await FirebaseService.createDriverApplication(uid, {
                name: driverName,
                email,
                phone: phoneNumber,
                licenseNumber: licenseNumber.toUpperCase(),
                vehicleNumber: vehicleNumber.toUpperCase(),
                status: 'pending',
                appliedAt: Date.now(),
              });

              setLoading(false);

              Alert.alert(
                'Application Submitted',
                'Your driver application has been submitted. You can login as a user while waiting for approval.',
                [
                  {
                    text: 'OK',
                    onPress: () => {
                      setIsRegister(false);
                      clearAllFields();
                    },
                  },
                ],
              );
            } else {
              const name = extractNameFromEmail(email);
              await FirebaseService.createDriverProfile(uid, {
                name,
                email,
                phone: email,
                vehicleNumber: '',
              });

              setLoading(false);

              Alert.alert('Success', 'Account created successfully!', [
                {
                  text: 'OK',
                  onPress: () => {
                    setIsRegister(false);
                    clearAllFields();
                  },
                },
              ]);
            }
            return;
          } else {
            throw error;
          }
        }
      } else {
        userCredential = await FirebaseService.signIn(email, password);
        const uid = userCredential.user.uid;

        if (isDriver) {
          const driverStatus = await FirebaseService.getDriverApprovalStatus(
            uid,
          );

          if (!driverStatus) {
            await FirebaseService.signOut();
            setLoading(false);
            Alert.alert(
              'Not a Driver',
              'You have not applied as a driver. Please register as a driver first.',
              [{ text: 'OK' }],
            );
            return;
          }

          if (driverStatus.status === 'pending') {
            await FirebaseService.signOut();
            setLoading(false);
            Alert.alert(
              'Approval Pending',
              'Your driver application is pending admin approval. You can login as a regular user.',
              [{ text: 'OK' }],
            );
            return;
          }

          if (driverStatus.status === 'rejected') {
            await FirebaseService.signOut();
            setLoading(false);
            Alert.alert(
              'Application Rejected',
              `Your driver application was rejected. Reason: ${
                driverStatus.rejectionReason || 'Not specified'
              }`,
              [{ text: 'OK' }],
            );
            return;
          }
        }

        const requestedRole = isDriver ? 'driver' : 'user';
        const deviceId = await DeviceInfo.getUniqueId();
        const existingSession = await FirebaseService.getActiveSession(uid);

        if (existingSession) {
          if (existingSession.role !== requestedRole) {
            await FirebaseService.signOut();
            setLoading(false);
            Alert.alert(
              'Role Conflict',
              `This email is already logged in as ${existingSession.role}. Please logout from the other device first.`,
              [{ text: 'OK' }],
            );
            return;
          }

          if (existingSession.deviceId !== deviceId) {
            Alert.alert(
              'Login on New Device',
              `You are already logged in on another device. Logging in here will logout the other device.`,
              [
                {
                  text: 'Cancel',
                  style: 'cancel',
                  onPress: async () => {
                    await FirebaseService.signOut();
                    setLoading(false);
                  },
                },
                {
                  text: 'Login Here',
                  onPress: async () => {
                    await completeLogin(uid, email, requestedRole, deviceId);
                  },
                },
              ],
            );
            return;
          }

          await completeLogin(uid, email, requestedRole, deviceId);
        } else {
          await completeLogin(uid, email, requestedRole, deviceId);
        }
      }
    } catch (error: any) {
      console.error('❌ Authentication error:', error);
      Alert.alert('Error', error.message || 'Authentication failed');
      setLoading(false);
    }
  };

  const completeLogin = async (
    uid: string,
    email: string,
    role: 'driver' | 'user',
    deviceId: string,
  ) => {
    try {
      const existingProfile = await FirebaseService.getDriverProfile(uid);
      if (!existingProfile && role === 'user') {
        const name = extractNameFromEmail(email);
        await FirebaseService.createDriverProfile(uid, {
          name,
          email,
          phone: email,
          vehicleNumber: '',
        });
      }

      await FirebaseService.setUserRole(uid, role);

      await FirebaseService.createSession(uid, role, deviceId);

      storage.set(StorageKeys.USER_ID, uid);
      storage.set(StorageKeys.USER_EMAIL, email);
      storage.set(StorageKeys.IS_DRIVER, role === 'driver');
      storage.set('device_id', deviceId);

      setLoading(false);

      setTimeout(() => {
        if (role === 'driver') {
          navigation.replace('DriverDashboard');
        } else {
          navigation.replace('UserMapScreen');
        }
      }, 100);
    } catch (error: any) {
      console.error('❌ Login completion error:', error);
      Alert.alert('Error', 'Failed to complete login');
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#de0404ff' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <Card style={styles.card}>
          <Title style={styles.title}>Welcome</Title>
          <TextInput
            mode="flat"
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            style={[styles.input, { marginBottom: 12 }]}
            disabled={loading}
            underlineColor="transparent"
            theme={{ colors: { primary: '#d32f2f', placeholder: '#6b4b7b' } }}
          />
          <TextInput
            mode="flat"
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            style={[styles.input, { marginBottom: 12 }]}
            disabled={loading}
            underlineColor="transparent"
            theme={{ colors: { primary: '#d32f2f', placeholder: '#6b4b7b' } }}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
            <Text>User</Text>
            <Switch
              value={isDriver}
              onValueChange={setIsDriver}
              disabled={loading}
              style={{ marginHorizontal: 8 }}
            />
            <Text>Driver</Text>
          </View>
          {isRegister && isDriver && (
            <View style={{ marginBottom: 12 }}>
              <TextInput
                label="Driver Name"
                value={driverName}
                onChangeText={setDriverName}
                style={{ marginBottom: 8 }}
                disabled={loading}
              />
              <TextInput
                label="Phone Number"
                value={phoneNumber}
                onChangeText={handlePhoneChange}
                keyboardType="phone-pad"
                style={{ marginBottom: 8 }}
                disabled={loading}
              />
              <TextInput
                label="License Number"
                value={licenseNumber}
                onChangeText={setLicenseNumber}
                style={{ marginBottom: 8 }}
                disabled={loading}
              />
              <TextInput
                label="Vehicle Number"
                value={vehicleNumber}
                onChangeText={setVehicleNumber}
                style={{ marginBottom: 8 }}
                disabled={loading}
              />
            </View>
          )}
          <Button
            mode="contained"
            onPress={handleAuth}
            loading={loading}
            disabled={loading}
            contentStyle={styles.primaryButtonContent}
            style={[styles.primaryButton, { marginBottom: 12 }]}
            labelStyle={styles.primaryButtonLabel}
          >
            {isRegister ? 'Register' : 'Login'}
          </Button>
          <Button
            onPress={() => {
              setIsRegister(!isRegister);
              clearAllFields();
            }}
            disabled={loading}
            style={styles.registerButton}
            labelStyle={styles.registerLabel}
          >
            {isRegister
              ? 'Already have an account? Login'
              : "Don't have an account? Register"}
          </Button>
          <Button
            mode="outlined"
            onPress={() => navigation.navigate('AdminLogin')}
            disabled={loading}
            style={[styles.outlineButton, { marginTop: 12 }]}
            labelStyle={styles.outlineButtonLabel}
          >
            Admin Login
          </Button>
        </Card>
        {loading && <ActivityIndicator style={{ marginTop: 16 }} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 24,
    borderRadius: 20,
    elevation: 6,
    backgroundColor: '#fff8fb',
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
  },
  title: {
    textAlign: 'center',
    marginBottom: 16,
    color: '#b71c1c',
    fontWeight: '700',
    fontSize: 34,
    letterSpacing: 1,
  },
  input: {
    backgroundColor: '#efe6f2',
    borderRadius: 8,
    height: 54,
    paddingHorizontal: 8,
  },
  primaryButton: {
    borderRadius: 28,
    backgroundColor: '#d32f2f',
    alignSelf: 'stretch',
  },
  primaryButtonContent: {
    height: 52,
  },
  primaryButtonLabel: {
    color: '#fff',
    fontSize: 16,
  },
  outlineButton: {
    borderColor: '#d32f2f',
    borderWidth: 2,
    borderRadius: 28,
    paddingVertical: 6,
    alignSelf: 'stretch',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  outlineButtonLabel: {
    color: '#5e35b1',
  },
  registerButton: {
    marginBottom: 12,
    alignSelf: 'center',
    backgroundColor: 'transparent',
  },
  registerLabel: {
    color: '#5e35b1',
    fontSize: 15,
  },
});

export default LoginScreen;
