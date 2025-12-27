import { OneSignal } from 'react-native-onesignal';

const ONESIGNAL_APP_ID = '9acf1101-2c8a-4b63-b589-36753c672c44';
const ONESIGNAL_REST_API_KEY =
  'os_v2_app_tlhrcajmrjfwhnmjgz2tyzzmiryyx4vyieyubre7brr5ymkzrrtzaybm6xcu5v7qrgljuqbequo5nsr3r5svajdkeg4dhilryrbuh6q';

export const OneSignalService = {
  initialize: () => {
    console.log('🔔 Initializing OneSignal v5...');
    try {
      OneSignal.initialize(ONESIGNAL_APP_ID);

      // Add event listeners
      OneSignal.Notifications.addEventListener('click', event => {
        console.log('✅ OneSignal: notification clicked:', event);
      });

      OneSignal.Notifications.addEventListener(
        'foregroundWillDisplay',
        event => {
          console.log('✅ OneSignal: notification will display in foreground');
          event.notification.display();
        },
      );

      // ✅ CRITICAL: Listen for push subscription changes
      OneSignal.User.pushSubscription.addEventListener(
        'change',
        subscription => {
          console.log('🔔 Push subscription changed:', {
            id: subscription.current.id,
            token: subscription.current.token,
            optedIn: subscription.current.optedIn,
          });
        },
      );

      console.log('✅ OneSignal initialized successfully');
    } catch (error) {
      console.error('❌ OneSignal initialization failed:', error);
    }
  },

  // ✅ UPDATED: Request permission with async/await
  requestPermission: async (): Promise<boolean> => {
    try {
      console.log('🔔 Requesting notification permission...');
      const granted = await OneSignal.Notifications.requestPermission(true);
      console.log('🔔 Permission granted:', granted);
      return granted;
    } catch (error) {
      console.error('❌ Error requesting permission:', error);
      return false;
    }
  },

  // ✅ UPDATED: Set external user ID and wait for subscription
  setExternalUserId: async (userId: string): Promise<boolean> => {
    try {
      console.log('🔐 Logging in to OneSignal with user ID:', userId);

      // Login to OneSignal
      await OneSignal.login(userId);

      // ✅ Wait for push subscription to be ready using listener
      return new Promise(resolve => {
        let attempts = 0;
        const maxAttempts = 10;

        const checkSubscription = () => {
          attempts++;

          // Get subscription ID
          const pushId = OneSignal.User.pushSubscription.id;
          const token = OneSignal.User.pushSubscription.token;
          const optedIn = OneSignal.User.pushSubscription.optedIn;

          console.log(`🔍 Check ${attempts}/${maxAttempts}:`, {
            pushId: pushId || 'null',
            hasToken: !!token,
            optedIn,
          });

          if (pushId && token) {
            console.log('✅ OneSignal subscription ready!');
            console.log('  External ID:', userId);
            console.log('  Push ID:', pushId);
            console.log('  Has Token:', !!token);
            resolve(true);
          } else if (attempts >= maxAttempts) {
            console.warn(
              '⚠️ Push subscription not available after 10 attempts',
            );
            resolve(false);
          } else {
            // Try again in 1 second
            setTimeout(checkSubscription, 1000);
          }
        };

        // Start checking
        checkSubscription();
      });
    } catch (error) {
      console.error('❌ Failed to set OneSignal External User ID:', error);
      return false;
    }
  },

  requestLocationPermission: async () => {
    try {
      const hasPermission = await OneSignal.Notifications.getPermissionAsync();
      console.log('🔔 Current notification permission:', hasPermission);

      if (!hasPermission) {
        return await OneSignalService.requestPermission();
      }

      return hasPermission;
    } catch (error) {
      console.error('❌ Error checking permission:', error);
      return false;
    }
  },

  // Send notification to specific user
  sendAmbulanceAlert: async (
    userId: string,
    driverName: string,
    distanceKm: number,
  ) => {
    console.log(
      `🚨 Sending OneSignal notification to user: ${userId}, distance: ${distanceKm}km`,
    );

    try {
      const response = await fetch('https://api.onesignal.com/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Authorization: `Key ${ONESIGNAL_REST_API_KEY}`,
        },
        body: JSON.stringify({
          app_id: ONESIGNAL_APP_ID,
          target_channel: 'push',
          include_external_user_ids: [userId],

          name: `Ambulance Alert for ${userId}`,
          headings: {
            en: '🚑 Ambulance Alert!',
          },
          contents: {
            en: `${driverName} is ${distanceKm}km away. Please give way!`,
          },

          priority: 10,
          android_priority: 10,
          android_visibility: 1,
          ios_sound: 'default.caf',
          android_sound: 'default',

          data: {
            type: 'ambulance_alert',
            driverName,
            distance: distanceKm,
          },
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ OneSignal API error:', response.status, errorText);
        return null;
      }

      const result = await response.json();

      if (result.errors) {
        console.warn('⚠️ OneSignal errors:', result.errors);
      }

      if (result.id) {
        console.log('✅ Notification sent successfully!');
        console.log('  Notification ID:', result.id);
        console.log('  Recipients:', result.recipients || 0);
      }

      return result;
    } catch (error: any) {
      console.error('❌ Failed to send notification:', error);
      return null;
    }
  },
};
