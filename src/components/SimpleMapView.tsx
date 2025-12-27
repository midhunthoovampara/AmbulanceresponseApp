// import React, {
//   useRef,
//   useEffect,
//   useState,
//   forwardRef,
//   useImperativeHandle,
//   useMemo,
// } from 'react';
// import {
//   View,
//   StyleSheet,
//   TouchableOpacity,
//   Text,
//   ActivityIndicator,
// } from 'react-native';
// import WebView from 'react-native-webview';
// import { Location, DriverLocation } from '../types';

// interface SimpleMapViewProps {
//   userLocation: Location | null;
//   drivers: DriverLocation[];
//   onMapPress?: (coordinate: { latitude: number; longitude: number }) => void;
//   showCurrentLocationButton?: boolean;
//   destinationLocation?: { latitude: number; longitude: number } | null;
//   isLoading?: boolean;
// }

// const SimpleMapView = forwardRef<WebView, SimpleMapViewProps>(
//   (
//     {
//       userLocation,
//       drivers,
//       onMapPress,
//       showCurrentLocationButton = true,
//       destinationLocation = null,
//       isLoading = false,
//     },
//     ref,
//   ) => {
//     const webViewRef = useRef<WebView>(null);
//     const [webViewReady, setWebViewReady] = useState(false);

//     useImperativeHandle(ref, () => webViewRef.current as WebView);

//     // Only update markers via JavaScript injection - DON'T re-render WebView
//     useEffect(() => {
//   if (webViewRef.current && webViewReady) {
//     const script = `
//       if (typeof updateMarkersAnimated === 'function') {
//         updateMarkersAnimated(
//           ${JSON.stringify(userLocation)},
//           ${JSON.stringify(drivers)},
//           ${JSON.stringify(destinationLocation)}
//         );
//       }
//       true;
//     `;
//     webViewRef.current.injectJavaScript(script);
//   }
// }, [userLocation, drivers, destinationLocation, webViewReady]);

//     const handleLocationPress = () => {
//       if (webViewRef.current && userLocation) {
//         const script = `
//           if (map && currentLocationMarker) {
//             shouldFollowUser = true;
//             map.setView([${userLocation.latitude}, ${userLocation.longitude}], 15, {
//               animate: true,
//               duration: 1
//             });
//             currentLocationMarker.openPopup();
//           }
//           true;
//         `;
//         webViewRef.current.injectJavaScript(script);
//       }
//     };

//     const handleWebViewMessage = (event: any) => {
//       try {
//         const data = JSON.parse(event.nativeEvent.data);
//         if (data.type === 'mapReady') {
//           console.log('Map is ready');
//           setWebViewReady(true);
//         } else if (data.type === 'mapPress' && onMapPress) {
//           onMapPress({ latitude: data.latitude, longitude: data.longitude });
//         }
//       } catch (error) {
//         console.log('Error parsing WebView message:', error);
//       }
//     };

//     // Use useMemo to create HTML only ONCE - never re-create it
//     const html = useMemo(() => {
//       const initialLat = 10.8505; // Default Kannur coordinates
//       const initialLon = 76.2711;

//       return `
// <!DOCTYPE html>
// <html>
// <head>
//   <meta charset="utf-8">
//   <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
//   <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
//   <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
//   <style>
//     * { margin: 0; padding: 0; box-sizing: border-box; }
//     html, body {
//       height: 100vh;
//       width: 100vw;
//       overflow: hidden;
//       position: fixed;
//     }
//     #map {
//       position: absolute;
//       top: 0;
//       left: 0;
//       right: 0;
//       bottom: 0;
//       width: 100%;
//       height: 100%;
//     }

//     .leaflet-container {
//       width: 100% !important;
//       height: 100% !important;
//       font-family: sans-serif;
//     }

//     .current-location-marker {
//       width: 16px;
//       height: 16px;
//       background: #2196F3;
//       border: 3px solid white;
//       border-radius: 50%;
//       box-shadow: 0 0 0 rgba(33, 150, 243, 0.4);
//       animation: radar 1.5s ease-out infinite;
//     }

//     @keyframes radar {
//       0% { box-shadow: 0 0 0 0 rgba(33, 150, 243, 0.7); }
//       100% { box-shadow: 0 0 0 15px rgba(33, 150, 243, 0); }
//     }

//     .destination-marker {
//       font-size: 32px;
//       text-shadow: 0 2px 4px rgba(0,0,0,0.3);
//     }

//     .ambulance-marker-container {
//       text-align: center;
//       width: 40px;
//       height: 40px;
//       display: flex;
//       align-items: center;
//       justify-content: center;
//     }
//     .ambulance-marker {
//       font-size: 32px;
//       line-height: 1;
//       animation: pulse 1.5s ease-in-out infinite;
//       filter: drop-shadow(0 2px 3px rgba(0,0,0,0.3));
//     }

//     @keyframes pulse {
//       0%, 100% { transform: scale(1); }
//       50% { transform: scale(1.1); }
//     }

//     .leaflet-popup-content-wrapper {
//       border-radius: 8px;
//     }
//     .leaflet-popup-content {
//       margin: 10px 12px;
//       font-size: 13px;
//     }
//   </style>
// </head>
// <body>
//   <div id="map"></div>
//   <script>
//     let map, currentLocationMarker, destinationMarker;
//     const driverMarkers = {};
//     const ANIMATION_DURATION = 1000; // 1 second
//     const ANIMATION_FPS = 60;
//     let firstUpdate = true;
//     let shouldFollowUser = true;
//     let userInteracted = false;

//     document.addEventListener('DOMContentLoaded', function() {
//       console.log('DOM ready, initializing map...');
//       initMap();
//     });

//     function initMap() {
//       map = L.map('map', {
//         center: [${initialLat}, ${initialLon}],
//         zoom: 13,
//         zoomControl: true,
//         attributionControl: false,
//       });

//       L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
//         maxZoom: 19,
//         minZoom: 3,
//       }).addTo(map);

//       setTimeout(() => {
//         map.invalidateSize();
//       }, 100);

//       map.whenReady(() => {
//         console.log('Map ready');
//         map.invalidateSize();
//         window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapReady' }));
//       });

//       // Track user interaction
//       map.on('dragstart', () => {
//         shouldFollowUser = false;
//         userInteracted = true;
//       });

//       map.on('zoomstart', () => {
//         userInteracted = true;
//       });

//       ${
//         onMapPress
//           ? `
//       map.on('click', (e) => {
//         window.ReactNativeWebView.postMessage(JSON.stringify({
//           type: 'mapPress',
//           latitude: e.latlng.lat,
//           longitude: e.latlng.lng
//         }));
//       });
//       `
//           : ''
//       }
//     }

//     const currentLocationIcon = L.divIcon({
//       className: 'current-location-marker',
//       iconSize: [16, 16],
//       iconAnchor: [8, 8],
//       popupAnchor: [0, -10]
//     });

//     const destinationIcon = L.divIcon({
//       className: 'destination-marker',
//       html: '📍',
//       iconSize: [32, 32],
//       iconAnchor: [16, 32],
//       popupAnchor: [0, -32]
//     });

//     // ✅ ADD THIS ENTIRE FUNCTION
//     function animateMarker(marker, targetLat, targetLng, duration = ANIMATION_DURATION) {
//       if (!marker) return;

//       const startLatLng = marker.getLatLng();
//       const startLat = startLatLng.lat;
//       const startLng = startLatLng.lng;

//       // Calculate distance
//       const distance = Math.sqrt(
//         Math.pow(targetLat - startLat, 2) +
//         Math.pow(targetLng - startLng, 2)
//       );

//       // If distance too small, just jump
//       if (distance < 0.0001) {
//         marker.setLatLng([targetLat, targetLng]);
//         return;
//       }

//       const startTime = Date.now();

//       function step() {
//         const elapsed = Date.now() - startTime;
//         const progress = Math.min(elapsed / duration, 1);

//         // Ease-out function
//         const easeProgress = 1 - Math.pow(1 - progress, 3);

//         const currentLat = startLat + (targetLat - startLat) * easeProgress;
//         const currentLng = startLng + (targetLng - startLng) * easeProgress;

//         marker.setLatLng([currentLat, currentLng]);

//         if (progress < 1) {
//           requestAnimationFrame(step);
//         }
//       }

//       requestAnimationFrame(step);
//     }

//     const ambulanceIcon = L.divIcon({
//       className: 'ambulance-marker-container',
//       html: '<div class="ambulance-marker">🚑</div>',
//       iconSize: [40, 40],
//       iconAnchor: [20, 20],
//       popupAnchor: [0, -20]
//     });

//   function updateMarkersAnimated(currentLoc, drivers, destLoc) {
//       if (!map) return;

//       // Current location - smooth update
//       if (currentLoc && currentLoc.latitude && currentLoc.longitude) {
//         const latLng = [currentLoc.latitude, currentLoc.longitude];

//         if (currentLocationMarker) {
//           // Smooth marker update
//           animateMarker(currentLocationMarker, currentLoc.latitude, currentLoc.longitude, 800);

//           // Only follow if user hasn't interacted and it's not first update
//           if (shouldFollowUser && !userInteracted) {
//             map.panTo(latLng, { animate: true, duration: 0.5 });
//           }
//         } else {
//           currentLocationMarker = L.marker(latLng, {
//             icon: currentLocationIcon,
//             title: 'Your Location'
//           }).addTo(map);

//           currentLocationMarker.bindPopup('<b>📍 Your Location</b>');

//           // Only center on first update
//           if (firstUpdate) {
//             map.setView(latLng, 15, { animate: false });
//             firstUpdate = false;
//           }
//         }
//       }

//       // Destination marker
//       if (destLoc && destLoc.latitude && destLoc.longitude) {
//         const latLng = [destLoc.latitude, destLoc.longitude];

//         if (destinationMarker) {
//             animateMarker(destinationMarker, destLoc.latitude, destLoc.longitude, 800);
//         } else {
//           destinationMarker = L.marker(latLng, {
//             icon: destinationIcon,
//             title: 'Destination'
//           }).addTo(map);

//           destinationMarker.bindPopup('<b>🎯 Destination</b>');
//         }
//       } else if (destinationMarker) {
//         map.removeLayer(destinationMarker);
//         destinationMarker = null;
//       }

//       // Remove old drivers
//       Object.keys(driverMarkers).forEach(id => {
//         if (!drivers.find(d => d.driverId === id)) {
//           map.removeLayer(driverMarkers[id]);
//           delete driverMarkers[id];
//         }
//       });

//       // Update/add drivers
//       drivers.forEach(driver => {
//         const latLng = [driver.latitude, driver.longitude];
//         const speed = driver.speed ? (driver.speed * 3.6).toFixed(1) : '0';

//         let distance = 0;
//         if (currentLoc) {
//           const R = 6371;
//           const dLat = (driver.latitude - currentLoc.latitude) * Math.PI / 180;
//           const dLon = (driver.longitude - currentLoc.longitude) * Math.PI / 180;
//           const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
//                     Math.cos(currentLoc.latitude * Math.PI / 180) *
//                     Math.cos(driver.latitude * Math.PI / 180) *
//                     Math.sin(dLon/2) * Math.sin(dLon/2);
//           distance = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
//         }

//        const popupContent =
//         '<div style="text-align:center;min-width:200px">' +
//         '<b style="color:#FF3030;font-size:16px">🚑 ' + driver.driverName + '</b><br>' +
//         '<div style="margin:8px 0;padding:6px;background:#f0f0f0;border-radius:4px">' +
//         '<small style="color:#666">🎯 Going to:</small><br>' +
//         '<small style="color:#333;font-weight:600">' + (driver.destination || 'Not set') + '</small>' +
//         '</div>' +
//         '<small style="color:#555">⚡ Speed: ' + speed + ' km/h</small><br>' +
//         '<small style="color:#555">📍 Distance: ' + distance.toFixed(2) + ' km</small>' +
//         '</div>';

//         if (driverMarkers[driver.driverId]) {
//           animateMarker(driverMarkers[driver.driverId], driver.latitude, driver.longitude, 1000);
//           driverMarkers[driver.driverId].setPopupContent(popupContent);
//         } else {
//           driverMarkers[driver.driverId] = L.marker(latLng, {
//             icon: ambulanceIcon,
//             title: driver.driverName
//           }).addTo(map);

//           driverMarkers[driver.driverId].bindPopup(popupContent);
//         }

//         // Auto-open popup for very close ambulances without panning the map
//         if (distance < 0.5 && !userInteracted) {
//           driverMarkers[driver.driverId].openPopup({ autoPan: false });
//         }
//       });
//     }

//     function moveToLocation(lat, lon, zoom) {
//       if (map) {
//         shouldFollowUser = false;
//         userInteracted = true;
//         map.setView([lat, lon], zoom || 15);
//       }
//     }
//   </script>
// </body>
// </html>
//       `;
//     }, [onMapPress]); // Only recreate if onMapPress changes

//     return (
//       <View style={styles.container}>
//         <WebView
//           ref={webViewRef}
//           originWhitelist={['*']}
//           source={{ html }}
//           style={styles.webview}
//           javaScriptEnabled={true}
//           domStorageEnabled={true}
//           onMessage={handleWebViewMessage}
//           scrollEnabled={false}
//           androidHardwareAccelerationDisabled={false}
//           androidLayerType="hardware"
//           onLoadEnd={() => {
//             setTimeout(() => {
//               webViewRef.current?.injectJavaScript(
//                 'if(map) map.invalidateSize(); true;',
//               );
//             }, 300);
//           }}
//         />

//         {isLoading && (
//           <View style={styles.loadingOverlay}>
//             <ActivityIndicator size="large" color="#2196F3" />
//             <Text style={styles.loadingText}>Getting location...</Text>
//           </View>
//         )}

//         {showCurrentLocationButton && userLocation && (
//           <TouchableOpacity
//             style={styles.locationButton}
//             onPress={handleLocationPress}
//           >
//             <Text style={styles.locationButtonText}>📍</Text>
//           </TouchableOpacity>
//         )}
//       </View>
//     );
//   },
// );

// const styles = StyleSheet.create({
//   container: { flex: 1, position: 'relative', backgroundColor: '#f0f0f0' },
//   webview: { flex: 1, backgroundColor: 'transparent' },
//   loadingOverlay: {
//     position: 'absolute',
//     top: 0,
//     left: 0,
//     right: 0,
//     bottom: 0,
//     backgroundColor: 'rgba(255,255,255,0.9)',
//     justifyContent: 'center',
//     alignItems: 'center',
//     zIndex: 9999,
//   },
//   loadingText: {
//     marginTop: 10,
//     fontSize: 16,
//     color: '#666',
//     fontWeight: 'bold',
//   },
//   locationButton: {
//     position: 'absolute',
//     bottom: 100,
//     right: 20,
//     width: 50,
//     height: 50,
//     borderRadius: 25,
//     backgroundColor: '#2196F3',
//     justifyContent: 'center',
//     alignItems: 'center',
//     elevation: 8,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 4 },
//     shadowOpacity: 0.4,
//     shadowRadius: 6,
//   },
//   locationButtonText: { fontSize: 24 },
// });

// export default SimpleMapView;

/////////////////////new map with road distance/////////////////////

import React, {
  useRef,
  useEffect,
  useState,
  forwardRef,
  useImperativeHandle,
  useMemo,
} from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  ActivityIndicator,
} from 'react-native';
import WebView from 'react-native-webview';
import { Location, DriverLocation } from '../types';

interface SimpleMapViewProps {
  userLocation: Location | null;
  drivers: DriverLocation[];
  onMapPress?: (coordinate: { latitude: number; longitude: number }) => void;
  showCurrentLocationButton?: boolean;
  destinationLocation?: { latitude: number; longitude: number } | null;
  isLoading?: boolean;
  roadDistances?: Map<string, { distance: number; duration: number }>;
}

const SimpleMapView = forwardRef<WebView, SimpleMapViewProps>(
  (
    {
      userLocation,
      drivers,
      onMapPress,
      showCurrentLocationButton = true,
      destinationLocation = null,
      isLoading = false,
      roadDistances,
    },
    ref,
  ) => {
    const webViewRef = useRef<WebView>(null);
    const [webViewReady, setWebViewReady] = useState(false);

    useImperativeHandle(ref, () => webViewRef.current as WebView);

    // Only update markers via JavaScript injection - DON'T re-render WebView
    useEffect(() => {
      if (webViewRef.current && webViewReady) {
        // Convert Map to object for JSON serialization
        const roadDistancesObj = roadDistances
          ? Object.fromEntries(roadDistances)
          : {};
        
        const script = `
          if (typeof updateMarkersAnimated === 'function') {
            updateMarkersAnimated(
              ${JSON.stringify(userLocation)}, 
              ${JSON.stringify(drivers)},
              ${JSON.stringify(destinationLocation)},
              ${JSON.stringify(roadDistancesObj)}
            );
          }
          true;
        `;
        webViewRef.current.injectJavaScript(script);
      }
    }, [
      userLocation,
      drivers,
      destinationLocation,
      roadDistances,
      webViewReady,
    ]);

    const handleLocationPress = () => {
      if (webViewRef.current && userLocation) {
        const script = `
          if (map && currentLocationMarker) {
            shouldFollowUser = true;
            map.setView([${userLocation.latitude}, ${userLocation.longitude}], 15, {
              animate: true,
              duration: 1
            });
            currentLocationMarker.openPopup();
          }
          true;
        `;
        webViewRef.current.injectJavaScript(script);
      }
    };

    const handleWebViewMessage = (event: any) => {
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (data.type === 'mapReady') {
          console.log('Map is ready');
          setWebViewReady(true);
        } else if (data.type === 'mapPress' && onMapPress) {
          onMapPress({ latitude: data.latitude, longitude: data.longitude });
        }
      } catch (error) {
        console.log('Error parsing WebView message:', error);
      }
    };

    // Use useMemo to create HTML only ONCE - never re-create it
    const html = useMemo(() => {
      const initialLat = 10.8505; // Default Kannur coordinates
      const initialLon = 76.2711;

      return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { 
      height: 100vh;
      width: 100vw;
      overflow: hidden;
      position: fixed;
    }
    #map { 
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      width: 100%;
      height: 100%;
    }
    
    .leaflet-container {
      width: 100% !important;
      height: 100% !important;
      font-family: sans-serif;
    }
    
    .current-location-marker {
      width: 16px;
      height: 16px;
      background: #2196F3;
      border: 3px solid white;
      border-radius: 50%;
      box-shadow: 0 0 0 rgba(33, 150, 243, 0.4);
      animation: radar 1.5s ease-out infinite;
    }
    
    @keyframes radar {
      0% { box-shadow: 0 0 0 0 rgba(33, 150, 243, 0.7); }
      100% { box-shadow: 0 0 0 15px rgba(33, 150, 243, 0); }
    }
    
    .destination-marker {
      font-size: 32px;
      text-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }
    
    .ambulance-marker-container {
      text-align: center;
      width: 40px;
      height: 40px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .ambulance-marker {
      font-size: 32px;
      line-height: 1;
      animation: pulse 1.5s ease-in-out infinite;
      filter: drop-shadow(0 2px 3px rgba(0,0,0,0.3));
    }
    
    @keyframes pulse {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.1); }
    }
    
    .leaflet-popup-content-wrapper {
      border-radius: 8px;
    }
    .leaflet-popup-content {
      margin: 10px 12px;
      font-size: 13px;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    let map, currentLocationMarker, destinationMarker;
    const driverMarkers = {};
    const ANIMATION_DURATION = 1000; // 1 second
    const ANIMATION_FPS = 60;
    let firstUpdate = true;
    let shouldFollowUser = true;
    let userInteracted = false;
    
    document.addEventListener('DOMContentLoaded', function() {
      console.log('DOM ready, initializing map...');
      initMap();
    });
    
    function initMap() {
      map = L.map('map', {
        center: [${initialLat}, ${initialLon}],
        zoom: 13,
        zoomControl: true,
        attributionControl: false,
      });
      
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        minZoom: 3,
      }).addTo(map);
      
      setTimeout(() => {
        map.invalidateSize();
      }, 100);
      
      map.whenReady(() => {
        console.log('Map ready');
        map.invalidateSize();
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapReady' }));
      });
      
      // Track user interaction
      map.on('dragstart', () => {
        shouldFollowUser = false;
        userInteracted = true;
      });
      
      map.on('zoomstart', () => {
        userInteracted = true;
      });
      
      ${
        onMapPress
          ? `
      map.on('click', (e) => {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'mapPress',
          latitude: e.latlng.lat,
          longitude: e.latlng.lng
        }));
      });
      `
          : ''
      }
    }
    
    const currentLocationIcon = L.divIcon({
      className: 'current-location-marker',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
      popupAnchor: [0, -10]
    });
    
    const destinationIcon = L.divIcon({
      className: 'destination-marker',
      html: '📍',
      iconSize: [32, 32],
      iconAnchor: [16, 32],
      popupAnchor: [0, -32]
    });

    // ✅ ADD THIS ENTIRE FUNCTION
    function animateMarker(marker, targetLat, targetLng, duration = ANIMATION_DURATION) {
      if (!marker) return;

      const startLatLng = marker.getLatLng();
      const startLat = startLatLng.lat;
      const startLng = startLatLng.lng;

      // Calculate distance
      const distance = Math.sqrt(
        Math.pow(targetLat - startLat, 2) + 
        Math.pow(targetLng - startLng, 2)
      );

      // If distance too small, just jump
      if (distance < 0.0001) {
        marker.setLatLng([targetLat, targetLng]);
        return;
      }

      const startTime = Date.now();

      function step() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Ease-out function
        const easeProgress = 1 - Math.pow(1 - progress, 3);

        const currentLat = startLat + (targetLat - startLat) * easeProgress;
        const currentLng = startLng + (targetLng - startLng) * easeProgress;

        marker.setLatLng([currentLat, currentLng]);

        if (progress < 1) {
          requestAnimationFrame(step);
        }
      }

      requestAnimationFrame(step);
    }
    
    const ambulanceIcon = L.divIcon({
      className: 'ambulance-marker-container',
      html: '<div class="ambulance-marker">🚑</div>',
      iconSize: [40, 40],
      iconAnchor: [20, 20],
      popupAnchor: [0, -20]
    });
    
  function updateMarkersAnimated(currentLoc, drivers, destLoc, roadDistancesObj = {}) {
      if (!map) return;
      
      // Current location - smooth update
      if (currentLoc && currentLoc.latitude && currentLoc.longitude) {
        const latLng = [currentLoc.latitude, currentLoc.longitude];
        
        if (currentLocationMarker) {
          animateMarker(currentLocationMarker, currentLoc.latitude, currentLoc.longitude, 800);
          
          if (shouldFollowUser && !userInteracted) {
            map.panTo(latLng, { animate: true, duration: 0.5 });
          }
        } else {
          currentLocationMarker = L.marker(latLng, {
            icon: currentLocationIcon,
            title: 'Your Location'
          }).addTo(map);
          
          currentLocationMarker.bindPopup('<b>📍 Your Location</b>');
          
          if (firstUpdate) {
            map.setView(latLng, 15, { animate: false });
            firstUpdate = false;
          }
        }
      }
      
      // Destination marker
      if (destLoc && destLoc.latitude && destLoc.longitude) {
        const latLng = [destLoc.latitude, destLoc.longitude];
        
        if (destinationMarker) {
            animateMarker(destinationMarker, destLoc.latitude, destLoc.longitude, 800);
        } else {
          destinationMarker = L.marker(latLng, {
            icon: destinationIcon,
            title: 'Destination'
          }).addTo(map);
          
          destinationMarker.bindPopup('<b>🎯 Destination</b>');
        }
      } else if (destinationMarker) {
        map.removeLayer(destinationMarker);
        destinationMarker = null;
      }
      
      // Remove old drivers
      Object.keys(driverMarkers).forEach(id => {
        if (!drivers.find(d => d.driverId === id)) {
          map.removeLayer(driverMarkers[id]);
          delete driverMarkers[id];
        }
      });
      
      // Update/add drivers
      drivers.forEach(driver => {
        const latLng = [driver.latitude, driver.longitude];
        
        // ✅ NEW: Get road distance if available
        const roadData = roadDistancesObj[driver.driverId];
        let distanceText = '';
        let durationText = '';
        
        if (roadData && roadData.distance && roadData.duration) {
          // Use road distance
          const distKm = (roadData.distance / 1000).toFixed(2);
          const distMeters = Math.round(roadData.distance);
          
          distanceText = roadData.distance >= 1000 
            ? distKm + ' km' 
            : distMeters + ' m';
          
          // Format duration
          if (roadData.duration >= 3600) {
            const hours = Math.floor(roadData.duration / 3600);
            const mins = Math.floor((roadData.duration % 3600) / 60);
            durationText = hours + 'h ' + mins + 'm';
          } else if (roadData.duration >= 60) {
            const mins = Math.floor(roadData.duration / 60);
            durationText = mins + ' min';
          } else {
            durationText = Math.round(roadData.duration) + ' sec';
          }
        } else {
          // Fallback to straight-line distance
          let distance = 0;
          if (currentLoc) {
            const R = 6371;
            const dLat = (driver.latitude - currentLoc.latitude) * Math.PI / 180;
            const dLon = (driver.longitude - currentLoc.longitude) * Math.PI / 180;
            const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                      Math.cos(currentLoc.latitude * Math.PI / 180) * 
                      Math.cos(driver.latitude * Math.PI / 180) *
                      Math.sin(dLon/2) * Math.sin(dLon/2);
            distance = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
          }
          distanceText = distance.toFixed(2) + ' km';
        }
        
        // ✅ UPDATED: Enhanced popup with road distance and duration
        const popupContent = 
          '<div style="text-align:center;min-width:220px">' +
          '<b style="color:#FF3030;font-size:16px">🚑 ' + driver.driverName + '</b><br>' +
          '<div style="margin:8px 0;padding:6px;background:#f0f0f0;border-radius:4px">' +
          '<small style="color:#666">🎯 Going to:</small><br>' +
          '<small style="color:#333;font-weight:600">' + (driver.destination || 'Not set') + '</small>' +
          '</div>' +
          (durationText 
            ? '<div style="margin:8px 0;padding:6px;background:#e3f2fd;border-radius:4px">' +
              '<small style="color:#1976d2;font-weight:600">🛣️ ' + distanceText + ' away</small><br>' +
              '<small style="color:#1976d2">⏱️ ' + durationText + ' drive time</small>' +
              '</div>'
            : '<small style="color:#555">📍 Distance: ' + distanceText + '</small><br>'
          ) +
          '</div>';
        
        if (driverMarkers[driver.driverId]) {
          animateMarker(driverMarkers[driver.driverId], driver.latitude, driver.longitude, 1000);
          driverMarkers[driver.driverId].setPopupContent(popupContent);
        } else {
          driverMarkers[driver.driverId] = L.marker(latLng, {
            icon: ambulanceIcon,
            title: driver.driverName
          }).addTo(map);
          
          driverMarkers[driver.driverId].bindPopup(popupContent);
        }
        
        // Auto-open popup for very close ambulances
        if (roadData && roadData.distance < 500) {
          // Less than 500 meters
          driverMarkers[driver.driverId].openPopup({ autoPan: false });
        } else if (!roadData && currentLoc) {
          // Fallback check
          const R = 6371;
          const dLat = (driver.latitude - currentLoc.latitude) * Math.PI / 180;
          const dLon = (driver.longitude - currentLoc.longitude) * Math.PI / 180;
          const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                    Math.cos(currentLoc.latitude * Math.PI / 180) * 
                    Math.cos(driver.latitude * Math.PI / 180) *
                    Math.sin(dLon/2) * Math.sin(dLon/2);
          const distance = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
          
          if (distance < 0.5 && !userInteracted) {
            driverMarkers[driver.driverId].openPopup({ autoPan: false });
          }
        }
      });
    }

    
    function moveToLocation(lat, lon, zoom) {
      if (map) {
        shouldFollowUser = false;
        userInteracted = true;
        map.setView([lat, lon], zoom || 15);
      }
    }
  </script>
</body>
</html>
      `;
    }, [onMapPress]); // Only recreate if onMapPress changes

    return (
      <View style={styles.container}>
        <WebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html }}
          style={styles.webview}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          onMessage={handleWebViewMessage}
          scrollEnabled={false}
          androidLayerType="hardware"
          onLoadEnd={() => {
            setTimeout(() => {
              webViewRef.current?.injectJavaScript(
                'if(map) map.invalidateSize(); true;',
              );
            }, 300);
          }}
        />

        {isLoading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#2196F3" />
            <Text style={styles.loadingText}>Getting location...</Text>
          </View>
        )}

        {showCurrentLocationButton && userLocation && (
          <TouchableOpacity
            style={styles.locationButton}
            onPress={handleLocationPress}
          >
            <Text style={styles.locationButtonText}>📍</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: { flex: 1, position: 'relative', backgroundColor: '#f0f0f0' },
  webview: { flex: 1, backgroundColor: 'transparent' },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
    fontWeight: 'bold',
  },
  locationButton: {
    position: 'absolute',
    bottom: 100,
    right: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },
  locationButtonText: { fontSize: 24 },
});

export default SimpleMapView;
