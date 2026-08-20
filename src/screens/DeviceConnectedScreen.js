import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  BackHandler,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import BleManager from 'react-native-ble-manager';
import Svg, {Path, Circle} from 'react-native-svg';

const CheckCircleIcon = ({size = 64, color = '#10B981'}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" fill="#ECFDF5" />
    <Path
      d="M8 12l2.5 2.5L16 9"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const DeviceConnectedScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();

  const device = route?.params?.device || {};
  const deviceGroup = route?.params?.deviceGroup || 'TMB';
  const flow = route?.params?.flow || 'write';
  const showOTA = route?.params?.showOTA ?? false;
  const services = route?.params?.services || [];
  const characteristics = route?.params?.characteristics || [];

  const deviceName =
    device.name || device.advertising?.localName || `${deviceGroup}_Device`;
  const deviceId = device.id || 'AA:BB:CC:DD:EE:FF';

  const handleDisconnect = async () => {
    if (deviceId) {
      try {
        await BleManager.disconnect(deviceId);
      } catch (e) {
        console.warn('Error disconnecting:', e);
      }
    }
    navigation.goBack();
  };

  React.useEffect(() => {
    const backAction = () => {
      handleDisconnect();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [deviceId]);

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
    <View style={styles.outerContainer}>
      <StatusBar barStyle="light-content" backgroundColor="#000865" />

      {/* Header Bar */}
      <SafeAreaView edges={['top']} style={styles.topSafeArea}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleDisconnect}
            style={styles.backButton}
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityLabel="Go back">
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Device Connected</Text>
          </View>

          <View style={styles.headerRightPlaceholder} />
        </View>
      </SafeAreaView>

      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.contentSafeArea}>
        <View style={styles.content}>
          {/* Success Checkmark Circle */}
          <View style={styles.iconWrapper}>
            <CheckCircleIcon size={76} color="#10B981" />
          </View>

          {/* Connected Device Info Card */}
          <View style={styles.deviceInfoCard}>
            <View style={styles.badgeRow}>
              <View style={styles.connectedBadge}>
                <View style={styles.badgeDot} />
                <Text style={styles.badgeText}>GATT LINK ACTIVE</Text>
              </View>
            </View>

            <Text style={styles.deviceNameText}>{deviceName}</Text>
            <Text style={styles.macAddressText}>MAC: {deviceId}</Text>

            <View style={styles.specsRow}>
              <View style={styles.specBox}>
                <Text style={styles.specBoxLabel}>Services</Text>
                <Text style={styles.specBoxValue}>{services.length || 'Ready'}</Text>
              </View>
              <View style={styles.specBox}>
                <Text style={styles.specBoxLabel}>Mode</Text>
                <Text style={styles.specBoxValue}>{flow === 'ota' ? 'Firmware' : 'Config'}</Text>
              </View>
              <View style={styles.specBox}>
                <Text style={styles.specBoxLabel}>Series</Text>
                <Text style={styles.specBoxValue}>{deviceGroup}</Text>
              </View>
            </View>
          </View>

          {/* Actions Container */}
          <View style={styles.actionsContainer}>
            {flow === 'ota' ? (
              <TouchableOpacity
                style={styles.primaryButton}
                activeOpacity={0.85}
                onPress={handleOTAAction}>
                <Text style={styles.primaryButtonText}>Proceed to OTA Update ›</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.primaryButton}
                activeOpacity={0.85}
                onPress={handleWriteAction}>
                <Text style={styles.primaryButtonText}>Write Configuration ›</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.disconnectButton}
              activeOpacity={0.8}
              onPress={handleDisconnect}>
              <Text style={styles.disconnectButtonText}>Disconnect Device</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topSafeArea: {
    backgroundColor: '#000865',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#000865',
    paddingHorizontal: 16,
    paddingVertical: 14,
    height: 56,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  backArrow: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: '600',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
  },
  headerRightPlaceholder: {
    width: 40,
  },
  contentSafeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  iconWrapper: {
    marginBottom: 20,
  },
  deviceInfoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 22,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000865',
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: 28,
  },
  badgeRow: {
    marginBottom: 10,
  },
  connectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  badgeText: {
    color: '#047857',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  deviceNameText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#000865',
    textAlign: 'center',
    marginBottom: 4,
  },
  macAddressText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
    marginBottom: 18,
  },
  specsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  specBox: {
    alignItems: 'center',
    flex: 1,
  },
  specBoxLabel: {
    fontSize: 11,
    color: '#94A3B8',
    marginBottom: 2,
  },
  specBoxValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  actionsContainer: {
    width: '100%',
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#000865',
    paddingVertical: 16,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#000865',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 0.3,
  },
  disconnectButton: {
    backgroundColor: '#ffffff',
    borderColor: '#EF4444',
    borderWidth: 1.5,
    paddingVertical: 14,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
  },
  disconnectButtonText: {
    color: '#EF4444',
    fontSize: 15,
    fontWeight: 'bold',
  },
});

export default DeviceConnectedScreen;
