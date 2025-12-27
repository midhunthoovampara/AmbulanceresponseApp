import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { storage, StorageKeys } from '../utils/storage'; // ✅ Import StorageKeys
import { SafeAreaView } from 'react-native-safe-area-context';
import { FirebaseService } from '../services/firebase';

const AdminLoginScreen = ({ navigation }: any) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdminLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter email and password');
      return;
    }

    setLoading(true);
    try {
      const userCredential = await FirebaseService.signIn(email, password);
      const user = userCredential.user;

      const isAdminInDatabase = await FirebaseService.checkIfAdmin(email);

      if (isAdminInDatabase) {
        // ✅ Use StorageKeys constants
        storage.set(StorageKeys.IS_ADMIN, true);
        storage.set(StorageKeys.ADMIN_EMAIL, email);
        storage.set(StorageKeys.ADMIN_UID, user.uid);

        console.log('✅ Admin logged in successfully');
        setLoading(false);
        navigation.replace('AdminDashboard');
      } else {
        await FirebaseService.signOut();
        setLoading(false);
        Alert.alert(
          'Access Denied',
          'You do not have admin privileges. Please contact the system administrator.',
        );
      }
    } catch (error: any) {
      console.error('❌ Admin login error:', error);
      setLoading(false);

      if (error.code === 'auth/user-not-found') {
        Alert.alert('Error', 'No account found with this email');
      } else if (error.code === 'auth/wrong-password') {
        Alert.alert('Error', 'Invalid password');
      } else if (error.code === 'auth/invalid-email') {
        Alert.alert('Error', 'Invalid email format');
      } else {
        Alert.alert('Error', error.message || 'Login failed');
      }
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mainContent}>
        <View style={styles.header}>
          <Text style={styles.title}>🔐 Admin Panel</Text>
          <Text style={styles.subtitle}>Life Line Navigator</Text>
        </View>
        <View style={styles.formWrapper}>
          <KeyboardAvoidingView
            style={styles.keyboardView}
            behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
            keyboardVerticalOffset={100}
          >
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.formContainer}>
                <TextInput
                  style={styles.input}
                  placeholder="Admin Email"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!loading}
                  placeholderTextColor={'#ccc'}
                />

                <TextInput
                  style={styles.input}
                  placeholder="Admin Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  editable={!loading}
                  placeholderTextColor={'#ccc'}
                />

                <TouchableOpacity
                  style={styles.button}
                  onPress={handleAdminLogin}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>Login as Admin</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => navigation.goBack()}
                  disabled={loading}
                >
                  <Text style={styles.backText}>Back to Login</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafaff',
  },
  mainContent: {
    flex: 1,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#e90b0bff',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 18,
    textAlign: 'center',
    color: '#e28a8aff',
  },
  formWrapper: {
    flex: 1,
    paddingHorizontal: 20,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: 50,
  },
  formContainer: {
    width: '100%',
  },
  input: {
    backgroundColor: '#ee6363ff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    color: '#000000',
  },
  button: {
    backgroundColor: '#d32f2f',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  backText: {
    textAlign: 'center',
    color: '#d32f2f',
    fontSize: 14,
  },
});

export default AdminLoginScreen;
