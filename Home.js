import React from 'react';
import {
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';

const Home = () => {
  const navigation = useNavigation();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      <Text style={styles.title}>Welcome to BlueLoc</Text>
      <Text style={styles.subtitle}>Choose an action to get started</Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => navigation.navigate('BLEScanner')}>
        <Text style={styles.buttonText}>Write Configuration</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.otaButton]}
        onPress={() => navigation.navigate('BLEScan')}>
        <Text style={styles.otaButtonText}>Start OTA Update</Text>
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
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000865',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#555555',
    marginBottom: 36,
  },
  button: {
    backgroundColor: '#000865',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 14,
    width: '85%',
    alignItems: 'center',
    marginVertical: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  otaButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#000865',
    elevation: 0,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  otaButtonText: {
    color: '#000865',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default Home;
