import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import LoginScreen from './src/screens/LoginScreen';
import DriverDashboard from './src/screens/DriverDashboard';
import UserMapScreen from './src/screens/UserMapScreen';
import { OneSignalService } from './src/services/oneSignalService';
import { ActivityIndicator, Appearance, StatusBar, View } from 'react-native';
import { storage, StorageKeys } from './src/utils/storage';
import AdminLoginScreen from './src/screens/AdminLoginScreen';
import AdminDashboardScreen from './src/screens/AdminDashboardScreen';

const Stack = createStackNavigator();

const App = () => {
  const [initialRoute, setInitialRoute] = useState<string | null>(null);

  useEffect(() => {
    Appearance.setColorScheme('light');
    // Initialize OneSignal
    OneSignalService.initialize();

    // Check auth state
    checkAuthState();
  }, []);

  const checkAuthState = async () => {
    try {
      // ✅ CHECK ADMIN FIRST (highest priority)
      const isAdmin = storage.getBoolean(StorageKeys.IS_ADMIN);

      if (isAdmin) {
        console.log('✅ Admin session found, redirecting to AdminDashboard');
        setInitialRoute('AdminDashboard');
        return;
      }

      // ✅ CHECK USER/DRIVER (second priority)
      const userId = storage.getString(StorageKeys.USER_ID);
      const isDriver = storage.getBoolean(StorageKeys.IS_DRIVER);

      console.log('🔐 Checking auth state:', { userId, isDriver, isAdmin });

      if (userId) {
        // User is logged in
        if (isDriver) {
          console.log('✅ Redirecting to DriverDashboard');
          setInitialRoute('DriverDashboard');
        } else {
          console.log('✅ Redirecting to UserMapScreen');
          setInitialRoute('UserMapScreen');
        }
      } else {
        console.log('⚠️ No user logged in, showing Login');
        setInitialRoute('Login');
      }
    } catch (error) {
      console.log('❌ Error checking auth state:', error);
      setInitialRoute('Login');
    }
  };

  if (!initialRoute) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: '#f5f5f5',
        }}
      >
        <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
        <ActivityIndicator size="large" color="#d32f2f" />
      </View>
    );
  }

  return (
    <>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="#d32f2f"
        translucent={false}
      />
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName={initialRoute}
          screenOptions={{
            headerStyle: { backgroundColor: '#d32f2f' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        >
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="DriverDashboard"
            component={DriverDashboard}
            options={{ title: 'Driver Dashboard' }}
          />
          <Stack.Screen
            name="UserMapScreen"
            component={UserMapScreen}
            options={{ title: 'Life Line Navigator' }}
          />
          <Stack.Screen name="AdminLogin" component={AdminLoginScreen} />
          <Stack.Screen
            name="AdminDashboard"
            component={AdminDashboardScreen}
            options={{ headerShown: false }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
};

export default App;
