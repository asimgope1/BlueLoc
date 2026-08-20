import {
  Alert,
  Linking,
  PermissionsAndroid,
  StyleSheet,
  Text,
  View,
  TextInput,
} from 'react-native';
import React, {useState, useEffect} from 'react';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';

const QRSCANNER = ({onScan}) => {
  const {hasPermission, requestPermission} = useCameraPermission();
  const device = useCameraDevice('back');
  const [latestScannedData, setLatestScannedData] = useState(null);
  const [isCameraActive, setIsCameraActive] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (hasPermission) {
        return;
      }
      const granted = await requestPermission();
      if (cancelled) {
        return;
      }
      if (!granted) {
        const legacy = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission Required',
            message: 'App needs access to your Camera so you can scan QR codes.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );
        if (cancelled) {
          return;
        }
        if (legacy !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert(
            'Camera Permission Denied',
            'Camera permission is required to scan QR codes. Open settings to enable it?',
            [
              {text: 'Cancel', style: 'cancel'},
              {text: 'OK', onPress: () => Linking.openSettings()},
            ],
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hasPermission, requestPermission]);

  const [isMounted, setIsMounted] = useState(true);

  useEffect(() => {
    setIsMounted(true);
    return () => {
      setIsMounted(false);
      setIsCameraActive(false);
    };
  }, []);

  const codeScanner = useCodeScanner({
    codeTypes: ['qr', 'ean-13'],
    onCodeScanned: codes => {
      if (!isMounted) return;
      if (codes.length > 0) {
        const scannedData = codes[0].value;
        setLatestScannedData(scannedData);
        setIsCameraActive(false);
        if (onScan) {
          onScan(scannedData);
        }
      }
    },
  });

  if (!isMounted || device == null) {
    return (
      <View style={styles.container}>
        <Text style={styles.noDeviceText}>No Camera Device Found</Text>
      </View>
    );
  }

  if (!hasPermission) {
    return (
      <View style={styles.container}>
        <Text style={styles.noDeviceText}>Camera permission required</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {isMounted && isCameraActive ? (
        <Camera
          style={StyleSheet.absoluteFill}
          codeScanner={codeScanner}
          device={device}
          isActive={isCameraActive}
        />
      ) : null}
      {latestScannedData ? (
        <View style={styles.resultContainer}>
          <TextInput
            placeholder="Scanned Code"
            value={latestScannedData}
            style={styles.input}
            editable={false}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f4f4f4',
  },
  noDeviceText: {
    fontSize: 18,
    color: 'red',
    fontWeight: 'bold',
    textAlign: 'center',
  },
  resultContainer: {
    position: 'absolute',
    bottom: 80,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    width: '90%',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  input: {
    height: 50,
    backgroundColor: '#fff',
    color: '#000',
    paddingLeft: 15,
    fontSize: 16,
    borderRadius: 10,
    width: '100%',
    textAlign: 'center',
    fontWeight: 'bold',
  },
});

export default QRSCANNER;
