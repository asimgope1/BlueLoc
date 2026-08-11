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

const CategoryOptionsScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();

  const title = route?.params?.title || 'TMB101 & TMB102';
  const showOTA = route?.params?.showOTA ?? false;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#000865" />

      {/* Header Bar matching Screenshots 2 & 3 */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityLabel="Go back">
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>{title}</Text>
        <View style={{width: 30}} />
      </View>

      <View style={styles.content}>
        <TouchableOpacity
          style={styles.button}
          onPress={() =>
            navigation.navigate('BLEScanner', {
              title: 'Search Bluetooth Device',
              deviceGroup: showOTA ? 'TMA' : 'TMB',
              flow: 'write',
              showOTA: showOTA,
            })
          }>
          <Text style={styles.buttonText}>Write Configuration</Text>
        </TouchableOpacity>

        {showOTA && (
          <TouchableOpacity
            style={styles.button}
            onPress={() =>
              navigation.navigate('BLEScanner', {
                title: 'Search Bluetooth Device',
                deviceGroup: 'TMA',
                flow: 'ota',
                showOTA: true,
              })
            }>
            <Text style={styles.buttonText}>Start OTA Update</Text>
          </TouchableOpacity>
        )}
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
    paddingHorizontal: 20,
  },
  button: {
    backgroundColor: '#000865',
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderRadius: 14,
    width: '90%',
    alignItems: 'center',
    marginVertical: 10,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default CategoryOptionsScreen;
