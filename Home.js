import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';

import Svg, {Path} from 'react-native-svg';

const BluetoothSvgIcon = ({size = 52, color = '#ffffff'}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6.5 6.5L16.5 16.5L11.5 21.5V2.5L16.5 7.5L6.5 17.5"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const Home = () => {
  const navigation = useNavigation();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000865" />

      {/* Header Bar */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Bluetooth Device</Text>
      </View>

      <View style={styles.content}>
        {/* Bluetooth Icon */}
        <View style={styles.iconCircle}>
          <BluetoothSvgIcon size={52} color="#ffffff" />
        </View>

        <TouchableOpacity
          style={styles.categoryButton}
          onPress={() =>
            navigation.navigate('CategoryOptionsScreen', {
              title: 'TMB101 & TMB102',
              deviceGroup: 'TMB',
              showOTA: false,
            })
          }>
          <Text style={styles.buttonText}>TMB101 & TMB102</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.categoryButton}
          onPress={() =>
            navigation.navigate('CategoryOptionsScreen', {
              title: 'TMA201 & TMA202',
              deviceGroup: 'TMA',
              showOTA: true,
            })
          }>
          <Text style={styles.buttonText}>TMA201 & TMA202</Text>
        </TouchableOpacity>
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
    backgroundColor: '#000865',
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#000865',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 48,
  },
  bluetoothIcon: {
    color: '#ffffff',
    fontSize: 48,
    fontWeight: 'bold',
  },
  categoryButton: {
    backgroundColor: '#000865',
    paddingVertical: 16,
    borderRadius: 12,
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

export default Home;
