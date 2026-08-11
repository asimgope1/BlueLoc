import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Image,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';

const Home = () => {
  const navigation = useNavigation();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      <View style={styles.iconCircle}>
        <Image
          source={require('./assets/Images/bluetooth.png')}
          style={styles.iconImage}
        />
      </View>

      <Text style={styles.title}>Bluetooth Device</Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() =>
          navigation.navigate('CategoryOptionsScreen', {
            title: 'TMB101 & TMB102',
            showOTA: false,
          })
        }>
        <Text style={styles.buttonText}>TMB101 & TMB102</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.button}
        onPress={() =>
          navigation.navigate('CategoryOptionsScreen', {
            title: 'TMA201 & TMA202',
            showOTA: true,
          })
        }>
        <Text style={styles.buttonText}>TMA201 & TMA202</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  iconCircle: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: '#000865',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconImage: {
    width: 44,
    height: 44,
    tintColor: '#ffffff',
    resizeMode: 'contain',
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 44,
    letterSpacing: 0.5,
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

export default Home;
