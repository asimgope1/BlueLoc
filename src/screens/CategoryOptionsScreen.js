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
import Svg, {Path, Rect, Circle} from 'react-native-svg';

const ConfigIcon = ({size = 22, color = '#ffffff'}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 15a3 3 0 100-6 3 3 0 000 6z"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const FirmwareOtaIcon = ({size = 22, color = '#000865'}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M7 10l5-5 5 5"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 5v12"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ChipSvgIcon = ({size = 36, color = '#000865'}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="4" y="4" width="16" height="16" rx="3" stroke={color} strokeWidth="2" />
    <Rect x="8.5" y="8.5" width="7" height="7" rx="1.5" stroke={color} strokeWidth="1.8" />
    <Path d="M1 9h3M1 15h3M20 9h3M20 15h3M9 1v3M15 1v3M9 20v3M15 20v3" stroke={color} strokeWidth="2" strokeLinecap="round" />
  </Svg>
);

const CategoryOptionsScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();

  const title = route?.params?.title || 'TMA201 & TMA202';
  const deviceGroup = route?.params?.deviceGroup || 'TMA';
  const showOTA = route?.params?.showOTA ?? (deviceGroup === 'TMA');

  return (
    <View style={styles.outerContainer}>
      <StatusBar barStyle="light-content" backgroundColor="#000865" />
      
      {/* SafeArea Header with dark blue backdrop */}
      <SafeAreaView edges={['top']} style={styles.topSafeArea}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            hitSlop={{top: 12, bottom: 12, left: 12, right: 12}}
            accessibilityLabel="Go back">
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
          </View>

          {/* Right dummy space to achieve exact centered alignment */}
          <View style={styles.headerRightPlaceholder} />
        </View>
      </SafeAreaView>

      {/* Main Content Area */}
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.contentSafeArea}>
        <View style={styles.content}>

          {/* Device Category Hero Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroHeader}>
              <View style={styles.chipIconContainer}>
                <ChipSvgIcon size={32} color="#000865" />
              </View>
              <View style={styles.heroTextContainer}>
                <Text style={styles.heroSubtitle}>Hardware Series</Text>
                <Text style={styles.heroTitle}>{title}</Text>
              </View>
              <View style={styles.statusBadge}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>Ready</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.specsGrid}>
              <View style={styles.specItem}>
                <Text style={styles.specLabel}>Protocol</Text>
                <Text style={styles.specValue}>BLE 5.0+</Text>
              </View>
              <View style={styles.specItem}>
                <Text style={styles.specLabel}>OTA Support</Text>
                <Text style={styles.specValue}>{showOTA ? 'Available' : 'N/A'}</Text>
              </View>
              <View style={styles.specItem}>
                <Text style={styles.specLabel}>Profile</Text>
                <Text style={styles.specValue}>GATT / UART</Text>
              </View>
            </View>
          </View>

          {/* Action Guide */}
          <View style={styles.sectionHeaderContainer}>
            <Text style={styles.sectionTitle}>Select Action</Text>
            <Text style={styles.sectionSubtitle}>Configure device parameters or update firmware</Text>
          </View>

          {/* Actions Container */}
          <View style={styles.actionsContainer}>
            {/* Primary Action: Write Configuration */}
            <TouchableOpacity
              style={styles.primaryActionButton}
              activeOpacity={0.85}
              onPress={() =>
                navigation.navigate('BLEScanner', {
                  title: 'Search Bluetooth Device',
                  deviceGroup,
                  flow: 'write',
                  showOTA,
                })
              }>
              <View style={styles.buttonIconLeft}>
                <ConfigIcon size={22} color="#ffffff" />
              </View>
              <View style={styles.buttonTextContainer}>
                <Text style={styles.primaryButtonTitle}>Write Configuration</Text>
                <Text style={styles.primaryButtonSubtitle}>Update APN, Broker, & Tracker Settings</Text>
              </View>
              <Text style={styles.buttonChevron}>›</Text>
            </TouchableOpacity>

            {/* Secondary Action: Start OTA Update (High vs Secondary hierarchy) */}
            {showOTA && (
              <TouchableOpacity
                style={styles.secondaryActionButton}
                activeOpacity={0.8}
                onPress={() =>
                  navigation.navigate('BLEScanner', {
                    title: 'Search Bluetooth Device',
                    deviceGroup,
                    flow: 'ota',
                    showOTA,
                  })
                }>
                <View style={styles.buttonIconLeftSecondary}>
                  <FirmwareOtaIcon size={22} color="#000865" />
                </View>
                <View style={styles.buttonTextContainer}>
                  <Text style={styles.secondaryButtonTitle}>Start OTA Update</Text>
                  <Text style={styles.secondaryButtonSubtitle}>Upload new binary firmware wirelessly</Text>
                </View>
                <Text style={styles.buttonChevronSecondary}>›</Text>
              </TouchableOpacity>
            )}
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
    lineHeight: 28,
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 0.3,
  },
  headerRightPlaceholder: {
    width: 40,
  },
  contentSafeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
    justifyContent: 'flex-start',
  },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000865',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 24,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chipIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  heroTextContainer: {
    flex: 1,
  },
  heroSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000865',
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  specsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  specItem: {
    flex: 1,
  },
  specLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
    marginBottom: 2,
  },
  specValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  sectionHeaderContainer: {
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000865',
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  actionsContainer: {
    gap: 14,
  },
  primaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000865',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 18,
    shadowColor: '#000865',
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  buttonIconLeft: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  buttonTextContainer: {
    flex: 1,
  },
  primaryButtonTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 0.2,
  },
  primaryButtonSubtitle: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 12,
    marginTop: 2,
  },
  buttonChevron: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '300',
    marginLeft: 8,
  },
  secondaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderWidth: 1.5,
    borderColor: '#000865',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  buttonIconLeftSecondary: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  secondaryButtonTitle: {
    color: '#000865',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 0.2,
  },
  secondaryButtonSubtitle: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 2,
  },
  buttonChevronSecondary: {
    color: '#000865',
    fontSize: 24,
    fontWeight: '300',
    marginLeft: 8,
  },
});

export default CategoryOptionsScreen;
