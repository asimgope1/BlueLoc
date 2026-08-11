import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import BleManager from 'react-native-ble-manager';

const DeviceConnectedScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();

  const device = route?.params?.device || {};
  const deviceGroup = route?.params?.deviceGroup || 'TMB';
  const flow = route?.params?.flow || 'write';
  const showOTA = route?.params?.showOTA ?? false;
  const services = route?.params?.services || [];
  const characteristics = route?.params?.characteristics || [];

  const handleDisconnect = async () => {
    if (device.id) {
      try {
        await BleManager.disconnect(device.id);
      } catch (err) {
        console.warn('Disconnect error:', err);
      }
    }
    navigation.goBack();
  };

  const handleWriteAction = () => {
    navigation.navigate('WriteConfigurationScreen', {
      device,
      deviceGroup,
      showOTA,
      services,
      characteristics,
    });
  };

  const handleOTAAction = () => {
    navigation.navigate('OTAUpdateScreen', {
      device,
      services,
      characteristics,
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#000865" />

      {/* Header Bar matching wireframe */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleDisconnect}
          style={styles.backButton}
          accessibilityLabel="Go back">
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Device Connected</Text>
        <View style={{width: 30}} />
      </View>

      <View style={styles.content}>
        {/* Checkmark Circle Icon */}
        <View style={styles.checkCircle}>
          <Text style={styles.checkMark}>✓</Text>
        </View>

        <Text style={styles.connectedTitle}>
          Connected to {device.name || device.advertising?.localName || 'Device'}
        </Text>
        <Text style={styles.macAddress}>{device.id || '00:11:22:33:44:55'}</Text>

        <View style={styles.buttonContainer}>
          {flow === 'write' ? (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleWriteAction}>
              <Text style={styles.actionButtonText}>Write</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleOTAAction}>
              <Text style={styles.actionButtonText}>Proceed to OTA Update</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.actionButton, styles.disconnectButton]}
            onPress={handleDisconnect}>
            <Text style={styles.actionButtonText}>Disconnect</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#000865',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  backButton: {
    paddingRight: 12,
    paddingVertical: 4,
  },
  backArrow: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  checkCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#000865',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  checkMark: {
    color: '#ffffff',
    fontSize: 48,
    fontWeight: 'bold',
  },
  connectedTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 6,
    textAlign: 'center',
  },
  macAddress: {
    fontSize: 14,
    color: '#555555',
    marginBottom: 36,
  },
  buttonContainer: {
    width: '90%',
  },
  actionButton: {
    backgroundColor: '#000865',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginVertical: 8,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  disconnectButton: {
    backgroundColor: '#000865',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default DeviceConnectedScreen;
