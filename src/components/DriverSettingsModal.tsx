import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import AppHeader from './AppHeader';
import theme from '../styles/theme';
import Geolocation from '@react-native-community/geolocation';
import { storage, StorageKeys } from '../utils/storage';
import { FirebaseService } from '../services/firebase';
import SimpleMapView from './SimpleMapView';
import { Location } from '../types';

const { height } = Dimensions.get('window');

interface DriverSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onSave?: () => void;
}

const DriverSettingsModal: React.FC<DriverSettingsModalProps> = ({
  visible,
  onClose,
  onSave,
}) => {
  const [destination, setDestination] = useState('');
  const [currentLocation, setCurrentLocation] = useState<Location>({
    latitude: 10.8505,
    longitude: 76.2711,
    timestamp: Date.now(),
  });
  const [selectedDestination, setSelectedDestination] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [isMapActive, setIsMapActive] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const scrollViewRef = useRef<any>(null);
  const mapViewRef = useRef<any>(null);

  useEffect(() => {
    if (visible) {
      loadSettings();
      getCurrentLocationOnMount();
    }
  }, [visible]);

  const getCurrentLocationOnMount = () => {
    setIsLoadingLocation(true);
    Geolocation.getCurrentPosition(
      position => {
        console.log('✅ Settings modal: HIGH accuracy success');
        setCurrentLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          timestamp: (position as any).timestamp || Date.now(),
        });
        setIsLoadingLocation(false);
      },
      error => {
        console.log('⚠️ Settings modal: HIGH accuracy failed, trying LOW');
        // Try LOW accuracy fallback
        Geolocation.getCurrentPosition(
          position => {
            console.log('✅ Settings modal: LOW accuracy success');
            setCurrentLocation({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              timestamp: (position as any).timestamp || Date.now(),
            });
            setIsLoadingLocation(false);
          },
          error2 => {
            console.log(
              '❌ Settings modal: Both HIGH and LOW accuracy failed',
              error2,
            );
            setIsLoadingLocation(false);
          },
          {
            enableHighAccuracy: false,
            timeout: 20000,
            maximumAge: 15000,
          },
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 10000,
      },
    );
  };

  const loadSettings = async () => {
    const userId = storage.getString(StorageKeys.USER_ID);

    // Try to load from Firebase first
    if (userId) {
      try {
        const firebaseDestination = await FirebaseService.getDriverDestination(
          userId,
        );

        if (firebaseDestination) {
          setDestination(firebaseDestination.name);
          setSelectedDestination({
            latitude: firebaseDestination.latitude,
            longitude: firebaseDestination.longitude,
          });

          // Also save to local storage for offline access
          storage.set('driver_destination', firebaseDestination.name);
          storage.set(
            'driver_latitude',
            firebaseDestination.latitude.toString(),
          );
          storage.set(
            'driver_longitude',
            firebaseDestination.longitude.toString(),
          );

          console.log('✅ Loaded destination from Firebase');
          return;
        }
      } catch (error) {
        console.log('Error loading from Firebase:', error);
      }
    }

    // Fallback to local storage
    const savedDestination = storage.getString('driver_destination') || '';
    const savedLat = storage.getString('driver_latitude');
    const savedLon = storage.getString('driver_longitude');

    setDestination(savedDestination);

    if (savedLat && savedLon) {
      setSelectedDestination({
        latitude: parseFloat(savedLat),
        longitude: parseFloat(savedLon),
      });
    }
  };

  const searchLocation = async (query: string) => {
    if (query.length < 3) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          query,
        )}&limit=5&countrycodes=in`,
        {
          method: 'GET',
          headers: {
            'User-Agent': 'LifeLineNavigator/1.0',
            Accept: 'application/json',
          },
        },
      );

      if (!response.ok)
        throw new Error(`HTTP error! status: ${response.status}`);
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Response is not JSON');
      }

      const results = await response.json();
      setSearchResults(results);
    } catch (error) {
      console.log('Search error:', error);
      Alert.alert(
        'Search Error',
        'Unable to search locations. Please try again.',
      );
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    if (text.length >= 3) {
      setTimeout(() => searchLocation(text), 500);
    } else {
      setSearchResults([]);
    }
  };

  const moveMapToLocation = (lat: number, lon: number) => {
    if (mapViewRef.current) {
      const script = `
        if (typeof moveToLocation === 'function') {
          moveToLocation(${lat}, ${lon}, 15);
        }
        true;
      `;
      setTimeout(() => {
        mapViewRef.current.injectJavaScript(script);
      }, 300);
    }
  };

  const selectSearchResult = (result: any) => {
    const lat = parseFloat(result.lat);
    const lon = parseFloat(result.lon);

    setSelectedDestination({ latitude: lat, longitude: lon });
    setDestination(result.display_name);
    setSearchQuery('');
    setSearchResults([]);
    moveMapToLocation(lat, lon);
  };

  const handleUseCurrentLocation = () => {
    setSelectedDestination(currentLocation);
    setDestination('Current Location');
    moveMapToLocation(currentLocation.latitude, currentLocation.longitude);
  };

  const handleSave = async () => {
    if (!destination.trim()) {
      Alert.alert('Error', 'Please enter a destination name');
      return;
    }

    if (!selectedDestination) {
      Alert.alert('Error', 'Please select a destination on the map');
      return;
    }

    setIsSaving(true);

    try {
      const userId = storage.getString(StorageKeys.USER_ID);

      // Save to local storage
      storage.set('driver_destination', destination);
      storage.set('driver_latitude', selectedDestination.latitude.toString());
      storage.set('driver_longitude', selectedDestination.longitude.toString());

      // Save to Firebase
      if (userId) {
        await FirebaseService.saveDriverDestination(userId, {
          name: destination,
          latitude: selectedDestination.latitude,
          longitude: selectedDestination.longitude,
        });
        console.log('✅ Destination saved to Firebase');
      }

      Alert.alert('Success', 'Settings saved successfully', [
        {
          text: 'OK',
          onPress: () => {
            if (onSave) onSave();
            onClose();
          },
        },
      ]);
    } catch (error) {
      console.log('Error saving destination:', error);
      Alert.alert('Error', 'Failed to save destination. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
          <AppHeader title="Driver Settings" onClose={onClose} />

        <ScrollView
          ref={scrollViewRef}
          style={styles.content}
          contentContainerStyle={styles.scrollContent}
          scrollEnabled={!isMapActive}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.section}>
            <Text style={styles.label}>📍 Destination Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Medical College Hospital, Kochi"
              value={destination}
              onChangeText={setDestination}
              placeholderTextColor={'#ccc'}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>🔍 Search Location</Text>
            <TextInput
              style={styles.input}
              placeholder="Search for a place..."
              value={searchQuery}
              onChangeText={handleSearchChange}
              placeholderTextColor={'#ccc'}
            />
            {isSearching && (
              <View style={styles.searchingContainer}>
                <ActivityIndicator size="small" color="#2196F3" />
                <Text style={styles.searchingText}>Searching...</Text>
              </View>
            )}
            {searchResults.length > 0 && (
              <View style={styles.searchResults}>
                <ScrollView
                  style={styles.searchResultsScroll}
                  nestedScrollEnabled={true}
                  keyboardShouldPersistTaps="handled"
                >
                  {searchResults.map((result, index) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.searchResultItem}
                      onPress={() => selectSearchResult(result)}
                    >
                      <Text style={styles.searchResultText} numberOfLines={2}>
                        📍 {result.display_name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>🗺️ Tap Map to Select Destination</Text>
            <View
              style={styles.mapContainer}
              onTouchStart={() => setIsMapActive(true)}
              onTouchEnd={() => setTimeout(() => setIsMapActive(false), 100)}
            >
              <SimpleMapView
                ref={mapViewRef}
                userLocation={currentLocation}
                drivers={[]}
                destinationLocation={selectedDestination}
                onMapPress={coord => setSelectedDestination(coord)}
                showCurrentLocationButton={false}
                isLoading={isLoadingLocation}
              />
            </View>

            <TouchableOpacity
              style={styles.locationButton}
              onPress={handleUseCurrentLocation}
            >
              <Text style={styles.locationButtonText}>
                📍 Use Current Location as Destination
              </Text>
            </TouchableOpacity>

            {selectedDestination && (
              <View style={styles.coordDisplay}>
                <Text style={styles.coordText}>
                  📍 Lat: {selectedDestination.latitude.toFixed(6)}
                </Text>
                <Text style={styles.coordText}>
                  📍 Lon: {selectedDestination.longitude.toFixed(6)}
                </Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveButtonText}>💾 Save Settings</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
  title: { fontSize: 24, fontWeight: 'bold', color: theme.colors.primary },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: { fontSize: 20, color: theme.colors.muted },
  content: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 40 },
  section: { marginBottom: 20 },
  label: { fontSize: 16, fontWeight: 'bold', color: '#333', marginBottom: 8 },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.sm,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    color: theme.colors.text,
  },
  searchingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
  },
  searchingText: { marginLeft: 10, color: '#666' },
  searchResults: {
    maxHeight: 200,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ddd',
    marginTop: 5,
  },
  searchResultsScroll: { maxHeight: 200 },
  searchResultItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchResultText: { fontSize: 14, color: '#333' },
  mapContainer: {
    height: height * 0.35,
    borderRadius: theme.radii.md,
    overflow: 'hidden',
    marginBottom: theme.spacing.sm,
    borderWidth: 2,
    borderColor: '#ddd',
  },
  locationButton: {
    backgroundColor: theme.colors.success,
    padding: 12,
    borderRadius: theme.radii.sm,
    alignItems: 'center',
    marginBottom: 10,
  },
  locationButtonText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  coordDisplay: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#E3F2FD',
    padding: 10,
    borderRadius: theme.radii.sm,
  },
  coordText: { fontSize: 12, color: '#1976D2', fontWeight: 'bold' },
  saveButton: {
    backgroundColor: theme.colors.success,
    padding: 15,
    borderRadius: theme.radii.sm,
    alignItems: 'center',
    marginBottom: 30,
  },
  saveButtonDisabled: {
    backgroundColor: '#9E9E9E',
    opacity: 0.6,
  },
  saveButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
});

export default DriverSettingsModal;
