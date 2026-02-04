import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, Pressable, Image, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';

export default function App() {
  const refreshIntervalMs = 15000;
  const [permissionStatus, setPermissionStatus] = useState('pending');
  const [location, setLocation] = useState(null);
  const [address, setAddress] = useState(null);
  const [error, setError] = useState('');
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [isCapturing, setIsCapturing] = useState(false);
  const [photoUri, setPhotoUri] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [lastBarcode, setLastBarcode] = useState(null);
  const [lastDetectedAt, setLastDetectedAt] = useState(0);
  const clearTimerRef = useRef(null);
  const cameraRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    let intervalId;

    const fetchLocation = async () => {
      try {
        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!isMounted) return;

        setLocation(current.coords);
        const [place] = await Location.reverseGeocodeAsync({
          latitude: current.coords.latitude,
          longitude: current.coords.longitude,
        });
        if (!isMounted) return;
        setAddress(place ?? null);
      } catch (err) {
        if (!isMounted) return;
        setError('Unable to fetch location.');
      }
    };

    const init = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!isMounted) return;

        setPermissionStatus(status);
        if (status !== 'granted') {
          setError('Location permission denied.');
          return;
        }

        await fetchLocation();
        intervalId = setInterval(fetchLocation, refreshIntervalMs);
      } catch (err) {
        if (!isMounted) return;
        setError('Unable to fetch location.');
      }
    };

    init();

    return () => {
      isMounted = false;
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current) {
        clearTimeout(clearTimerRef.current);
        clearTimerRef.current = null;
      }
    };
  }, []);

  const startCapture = async () => {
    setPhotoUri('');
    setCameraError('');
    setLastBarcode(null);
    setLastDetectedAt(0);
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    const permission = await requestCameraPermission();
    if (!permission?.granted) {
      setCameraError('Camera permission denied.');
      return;
    }
    setIsCapturing(true);
  };

  const handleBarcodeDetected = (event) => {
    if (event?.data) {
      setLastBarcode({
        data: String(event.data),
        type: event.type ?? 'unknown',
      });
      setLastDetectedAt(Date.now());
      if (clearTimerRef.current) {
        clearTimeout(clearTimerRef.current);
      }
      clearTimerRef.current = setTimeout(() => {
        setLastBarcode(null);
        setLastDetectedAt(0);
        clearTimerRef.current = null;
      }, 1500);
    }
  };

  const takePhoto = async () => {
    try {
      if (!cameraRef.current) return;
      const recentlyDetected = Date.now() - lastDetectedAt < 1200;
      if (!lastBarcode?.data || !recentlyDetected) {
        setCameraError('No barcode detected. Please align the barcode in the frame.');
        return;
      }
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
      });
      setPhotoUri(photo?.uri ?? '');
      setIsCapturing(false);
    } catch (err) {
      setCameraError('Unable to capture photo.');
    }
  };

  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <View style={styles.bgAccentOne} />
      <View style={styles.bgAccentTwo} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.kicker}>BAR CAPTURE</Text>
          <Text style={styles.heroBody}>
            Auto-refreshing location with a quick barcode photo capture.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Your Location</Text>
        {error ? (
          <Text style={styles.error}>{error}</Text>
        ) : location ? (
          <View style={styles.locationBlock}>
            <Text style={styles.label}>Latitude</Text>
            <Text style={styles.value}>{location.latitude}</Text>
            <Text style={styles.label}>Longitude</Text>
            <Text style={styles.value}>{location.longitude}</Text>
            {address && (
              <>
                <Text style={styles.label}>City</Text>
                <Text style={styles.value}>{address.city ?? 'N/A'}</Text>
                <Text style={styles.label}>State</Text>
                <Text style={styles.value}>{address.region ?? 'N/A'}</Text>
                <Text style={styles.label}>Country</Text>
                <Text style={styles.value}>{address.country ?? 'N/A'}</Text>
              </>
            )}
          </View>
        ) : null}
        </View>

        {isCapturing ? (
          <View style={styles.scannerCard}>
            <Text style={styles.title}>Capture Bar Code</Text>
            <View style={styles.scannerFrame}>
              <CameraView
                style={StyleSheet.absoluteFillObject}
                ref={cameraRef}
                onBarcodeScanned={handleBarcodeDetected}
                barcodeScannerSettings={{
                  barcodeTypes: ['qr', 'ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'],
                }}
              />
              <View style={styles.scanOverlay}>
                <Text style={styles.scanOverlayText}>
                  {lastBarcode?.data ? 'Barcode detected' : 'Align barcode inside the frame'}
                </Text>
              </View>
            </View>
            {!!cameraError && <Text style={styles.error}>{cameraError}</Text>}
            <Pressable style={styles.captureButton} onPress={takePhoto}>
              <Text style={styles.captureButtonText}>Capture</Text>
            </Pressable>
            <Pressable style={styles.cancelButton} onPress={() => setIsCapturing(false)}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Pressable style={styles.scanButton} onPress={startCapture}>
              <Text style={styles.scanButtonText}>Capture Bar Code</Text>
              <MaterialCommunityIcons
                name="barcode-scan"
                size={22}
                color="#f7f3ee"
                style={styles.scanButtonIcon}
              />
            </Pressable>
            {!!photoUri && (
              <View style={styles.resultCard}>
                <Text style={styles.label}>Captured Image</Text>
                <Image source={{ uri: photoUri }} style={styles.preview} />
              </View>
            )}
            {cameraPermission && !cameraPermission.granted && (
              <Text style={styles.body}>Enable camera permission in settings.</Text>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#0a0b12',
  },
  scroll: {
    paddingHorizontal: 22,
    paddingTop: 46,
    paddingBottom: 48,
  },
  bgAccentOne: {
    position: 'absolute',
    top: -140,
    right: -110,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: '#3b1cff',
    opacity: 0.45,
  },
  bgAccentTwo: {
    position: 'absolute',
    bottom: -160,
    left: -140,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#00ffd1',
    opacity: 0.35,
  },
  header: {
    marginBottom: 22,
  },
  kicker: {
    color: '#00ffd1',
    fontSize: 18,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  heroTitle: {
    fontSize: 28,
    color: '#f7f8ff',
    lineHeight: 34,
    fontFamily: 'serif',
    marginBottom: 8,
  },
  heroBody: {
    color: '#a9b0c3',
    fontSize: 14,
    lineHeight: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#141622',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: '#262a3c',
    marginBottom: 18,
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  title: {
    color: '#f7f8ff',
    fontSize: 20,
    marginBottom: 14,
  },
  scanButton: {
    backgroundColor: '#3b1cff',
    paddingVertical: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    width: '100%',
    maxWidth: 420,
  },
  scanButtonText: {
    color: '#f7f8ff',
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  scanButtonIcon: {
    position: 'absolute',
    right: 18,
  },
  resultCard: {
    width: '100%',
    maxWidth: 420,
    marginTop: 14,
    backgroundColor: '#141622',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#262a3c',
  },
  scannerCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#141622',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#262a3c',
  },
  scannerFrame: {
    marginTop: 12,
    borderRadius: 18,
    overflow: 'hidden',
    height: 220,
    backgroundColor: '#0c0d14',
  },
  scanOverlay: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(10, 12, 20, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 209, 0.35)',
  },
  scanOverlayText: {
    color: '#00ffd1',
    fontSize: 12,
    textAlign: 'center',
  },
  captureButton: {
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#00ffd1',
    alignItems: 'center',
  },
  captureButtonText: {
    color: '#041014',
    fontWeight: '700',
  },
  cancelButton: {
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2b3147',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#c7cede',
    fontWeight: '600',
  },
  body: {
    color: '#a9b0c3',
    fontSize: 14,
  },
  error: {
    color: '#ff6b6b',
    fontSize: 14,
  },
  locationBlock: {
    marginTop: 6,
    gap: 6,
  },
  label: {
    color: '#8a93ad',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  value: {
    color: '#00ffd1',
    fontSize: 16,
  },
  preview: {
    marginTop: 12,
    width: '100%',
    height: 260,
    borderRadius: 16,
    backgroundColor: '#0c0d14',
  },
});
